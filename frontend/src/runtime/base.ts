/**
 * 站点目录（部署 base）解析。
 *
 * 同一份生产包可能部署在：
 *   - 域名根目录：https://host/                -> base = '/'
 *   - 北站目录：  https://host/depots/north/inspection/ -> base = '/depots/north/inspection/'
 *
 * 构建产物里入口 chunk 位于 `<站点目录>/assets/app-[hash].js`，
 * 因此可以从 import.meta.url 反推出站点目录；dev server 下固定为 '/'。
 */
export function resolveSiteBase(): string {
  if (import.meta.env.DEV) {
    return '/'
  }
  try {
    const url = new URL(import.meta.url)
    const match = url.pathname.match(/^(.*\/)assets\/[^/]*$/)
    if (match) {
      return match[1]
    }
    // 兜底：当前模块所在目录的上一级（assets 的上级即站点根）。
    return new URL('../', url).pathname
  } catch {
    return '/'
  }
}

/** 去掉末尾斜杠的站点目录，用于拼接路由。 */
export function siteBasePrefix(): string {
  const base = resolveSiteBase()
  return base.endsWith('/') ? base.slice(0, -1) : base
}

export type AtlasContext = {
  route?: string
  recordId?: number | string
  module?: string
  version?: string
  back?: string
}

/** 生成当前站点目录内的路线图册地址（始终是相对当前站点的绝对路径）。 */
export function atlasUrl(context: AtlasContext = {}): string {
  const params = new URLSearchParams()
  if (context.route) params.set('route', context.route)
  if (context.recordId !== undefined && context.recordId !== '') {
    params.set('recordId', String(context.recordId))
  }
  if (context.module) params.set('module', context.module)
  if (context.version) params.set('version', context.version)
  if (context.back) params.set('back', context.back)
  const query = params.toString()
  return `${resolveSiteBase()}desk.html${query ? `?${query}` : ''}`
}
