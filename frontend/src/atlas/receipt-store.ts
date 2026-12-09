import type { ProfileReceipt } from './types'

/**
 * 剖面核对凭证的本地持久化。
 *
 * 与业务记录（pipeline-patrol:entries）分开存储：图册在成功渲染完整三段剖面后
 * 写一张凭证；巡检路线「确认记录」时由领域规则核对凭证与路线是否一致，
 * 确认成功后把版本/东谷终点快照固化到巡检行上。
 *
 * 根目录部署与北站子目录部署同源时共享这份存储；不同源（不同端口/域名）时
 * 各自独立，整条链路在各自站点内闭环。
 */
const RECEIPT_KEY = 'pipeline-patrol:profile-receipts'

type ReceiptStoreShape = {
  /** 按业务记录归属，如 patrol:4 */
  byOwner: Record<string, ProfileReceipt>
  /** 按路线保存最近一次完整查看 */
  byRoute: Record<string, ProfileReceipt>
  /** 最近一次查看（无论路线），用于识别「本次查看来自另一条路线」 */
  lastView: ProfileReceipt | null
}

const EMPTY_STORE: ReceiptStoreShape = { byOwner: {}, byRoute: {}, lastView: null }

function hasStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage
}

function readStore(): ReceiptStoreShape {
  if (!hasStorage()) return { ...EMPTY_STORE, byOwner: {}, byRoute: {} }
  try {
    const raw = window.localStorage.getItem(RECEIPT_KEY)
    if (!raw) return { ...EMPTY_STORE, byOwner: {}, byRoute: {} }
    const parsed = JSON.parse(raw) as Partial<ReceiptStoreShape>
    return {
      byOwner: parsed.byOwner ?? {},
      byRoute: parsed.byRoute ?? {},
      lastView: parsed.lastView ?? null,
    }
  } catch {
    return { ...EMPTY_STORE, byOwner: {}, byRoute: {} }
  }
}

function writeStore(store: ReceiptStoreShape): void {
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(RECEIPT_KEY, JSON.stringify(store))
  } catch {
    // 存储不可用时不阻断图册展示；确认门会因读不到凭证而保持待确认。
  }
}

export function ownerKeyFor(moduleKey: string, recordId: number | string): string {
  return `${moduleKey}:${recordId}`
}

/** 图册成功展示完整剖面后调用：落一张凭证。 */
export function saveProfileReceipt(receipt: ProfileReceipt): void {
  const store = readStore()
  const next: ReceiptStoreShape = {
    byOwner: { ...store.byOwner },
    byRoute: { ...store.byRoute },
    lastView: receipt,
  }
  if (receipt.ownerKey) {
    next.byOwner[receipt.ownerKey] = receipt
  }
  next.byRoute[receipt.routeId] = receipt
  writeStore(next)
}

export function getOwnerReceipt(ownerKey: string): ProfileReceipt | null {
  return readStore().byOwner[ownerKey] ?? null
}

export function getRouteReceipt(routeId: string): ProfileReceipt | null {
  return readStore().byRoute[routeId] ?? null
}

export function getLastReceipt(): ProfileReceipt | null {
  return readStore().lastView
}

/** 仅供测试 / 重置使用。 */
export function clearProfileReceipts(): void {
  writeStore({ ...EMPTY_STORE, byOwner: {}, byRoute: {} })
}

export function profileReceiptStorageKey(): string {
  return RECEIPT_KEY
}
