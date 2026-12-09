/**
 * 图册路线与版本目录（只含元数据，不含剖面读数）。
 *
 * 剖面读数放在 profiles/* 下的独立懒加载模块里：打开图册页时不会下载
 * 任何剖面资源，只有点击「查看沿线剖面」才按选定版本动态导入对应 chunk。
 */

export type VersionMeta = {
  versionId: string
  /** 下拉框 / 徽标里的简短版本名（不含读数，避免打开图册就暴露剖面数据） */
  label: string
  current?: boolean
}

export type RouteMeta = {
  routeId: string
  routeName: string
  /** 巡检记录里用哪个字段值关联本路线（patrol.图册路线） */
  linkKey: string
  versions: VersionMeta[]
  currentVersionId: string
}

export const ATLAS_ROUTES: Record<string, RouteMeta> = {
  beiling: {
    routeId: 'beiling',
    routeName: '北岭步道',
    linkKey: 'beiling',
    versions: [
      { versionId: 'v1', label: 'V1（旧版读数）' },
      { versionId: 'v2', label: 'V2（当前发布）', current: true },
    ],
    currentVersionId: 'v2',
  },
  xigou: {
    routeId: 'xigou',
    routeName: '西沟步道',
    linkKey: 'xigou',
    versions: [{ versionId: 'v1', label: 'V1（当前发布）', current: true }],
    currentVersionId: 'v1',
  },
}

export const DEFAULT_ROUTE_ID = 'beiling'

export function getRouteMeta(routeId: string | null | undefined): RouteMeta {
  const id = routeId && ATLAS_ROUTES[routeId] ? routeId : DEFAULT_ROUTE_ID
  return ATLAS_ROUTES[id]
}

/** 把巡检行上的路线名称 / 图册路线字段解析成图册路线 id。 */
export function resolveRouteIdFromRow(row: Record<string, unknown>): string | null {
  const explicit = String(row['图册路线'] ?? '').trim()
  if (explicit && ATLAS_ROUTES[explicit]) return explicit
  const name = String(row['路线名称'] ?? '')
  if (name.includes('北岭')) return 'beiling'
  if (name.includes('西沟')) return 'xigou'
  return null
}
