import { resolveRouteIdFromRow, ATLAS_ROUTES } from '@/atlas/catalog'
import {
  getLastReceipt,
  getOwnerReceipt,
  getRouteReceipt,
  ownerKeyFor,
} from '@/atlas/receipt-store'
import type { ProfileCheckSnapshot, ProfileReceipt } from '@/atlas/types'
import type { EntryRow } from '@/data/types'

export const MODULE = 'patrol'
export const ENTITY = '巡检路线'
export const NAME = '巡检路线'
export const OPERATION_TERM = '确认记录'
export const FIELDS = ["路线名称", "覆盖区段", "巡检频次", "登记编号", "负责人", "生效版本", "附注", "图册路线"]
export const REQUIRED_FIELDS = ["路线名称", "覆盖区段", "巡检频次"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认记录": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

export function validate(values: Record<string, string>): string[] {
  return REQUIRED_FIELDS.filter((field) => !values[field]?.trim())
}

export function actionTarget(action: string): string | undefined {
  return ACTION_RULES[action]
}

/** 该巡检记录关联的图册路线 id；未关联图册的普通路线返回 null。 */
export function linkedRouteId(row: EntryRow): string | null {
  return resolveRouteIdFromRow(row)
}

function routeDisplayName(routeId: string): string {
  return ATLAS_ROUTES[routeId]?.routeName ?? routeId
}

function isUsableReceipt(receipt: ProfileReceipt | null | undefined, routeId: string): receipt is ProfileReceipt {
  return !!receipt && receipt.complete && receipt.routeId === routeId && receipt.segments.length === 3
}

/**
 * 确认记录前的图册核对规则：
 * 1. 记录必须关联到一条图册路线（北岭 / 西沟）；未关联的普通路线维持原流程。
 * 2. 必须拿到该路线完整的三段剖面凭证（从该记录进入时优先用记录级凭证，
 *    否则用最近一次同路线查看凭证）。
 * 3. 最近一次查看来自另一条路线时，即使本路线以前看过，也阻止确认。
 * 4. 已确认并留档的记录重复点确认时，保留确认时快照，不被后续图册查看改写。
 */
export function guardAction(row: EntryRow, action: string): { ok: true } | { ok: false; message: string } {
  if (action !== OPERATION_TERM) {
    return { ok: true }
  }
  const routeId = linkedRouteId(row)
  if (!routeId) {
    return { ok: true }
  }
  if (row.status === '已确认' && row.profileCheck) {
    return { ok: true }
  }

  const ownerReceipt = getOwnerReceipt(ownerKeyFor(MODULE, Number(row.id)))
  if (isUsableReceipt(ownerReceipt, routeId)) {
    return { ok: true }
  }

  const last = getLastReceipt()
  if (last) {
    if (last.routeId !== routeId) {
      return {
        ok: false,
        message: `本次查看来自另一条路线（图册剖面为「${last.routeName}」），与这条巡检记录关联的「${routeDisplayName(routeId)}」不一致，这笔巡检仍应待确认；请从本记录重新查阅对应图册的完整三段剖面后再确认`,
      }
    }
    if (!last.complete || last.segments.length !== 3) {
      return { ok: false, message: '尚未取得完整的三段剖面，这笔巡检仍需保持待确认' }
    }
    return { ok: true }
  }

  if (isUsableReceipt(getRouteReceipt(routeId), routeId)) {
    return { ok: true }
  }

  return {
    ok: false,
    message: `请先从「${row['路线名称'] ?? routeDisplayName(routeId)}」查阅路线图册，点击「查看沿线剖面」完整核对三段（含版本与东谷终点）后再确认记录`,
  }
}

/** 确认成功时把本次核对到的版本 / 东谷终点 / 三段剖面固化为记录快照。 */
export function actionPatch(row: EntryRow, action: string): Partial<EntryRow> | null {
  if (action !== OPERATION_TERM) return null
  const routeId = linkedRouteId(row)
  if (!routeId) return null
  // 已留档的快照永远不被后来打开的新版图册替换。
  if (row.profileCheck) {
    return { profileCheck: row.profileCheck }
  }
  const ownerReceipt = getOwnerReceipt(ownerKeyFor(MODULE, Number(row.id)))
  let receipt: ProfileReceipt | null = null
  if (isUsableReceipt(ownerReceipt, routeId)) {
    receipt = ownerReceipt
  } else {
    const last = getLastReceipt()
    if (isUsableReceipt(last, routeId)) {
      receipt = last
    } else {
      const routeReceipt = getRouteReceipt(routeId)
      if (isUsableReceipt(routeReceipt, routeId)) receipt = routeReceipt
    }
  }
  if (!receipt) return null
  const snapshot: ProfileCheckSnapshot = {
    routeId: receipt.routeId,
    routeName: receipt.routeName,
    versionId: receipt.versionId,
    versionLabel: receipt.versionLabel,
    eastEndpoint: receipt.eastEndpoint,
    segments: receipt.segments.map((segment) => ({ ...segment })),
    viewedAt: receipt.viewedAt,
    confirmedAt: new Date().toISOString(),
  }
  return { profileCheck: snapshot }
}

export function domainSnapshot(rows: EntryRow[]) {
  return {
    module: MODULE,
    entity: ENTITY,
    artifact: `${ENTITY}状态记录`,
    count: rows.length,
    abnormal: rows.filter((row) => row.abnormal).length,
    byStatus: Object.fromEntries(
      STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]),
    ),
  }
}
