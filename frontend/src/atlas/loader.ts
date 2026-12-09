import type { ProfileVersion } from './types'

/**
 * 剖面资源加载器：每个路线版本对应一个独立的懒加载 chunk，
 * 点击「查看沿线剖面」时只 import 当次选定版本所需的那一个模块。
 *
 * 发布切换后旧的带哈希 chunk 可能已经不存在，动态 import 会 reject，
 * 由图册控制器捕获并展示恢复入口，绝不让剖面区域保持空白。
 */

type ProfileModule = { default: ProfileVersion }

// 注意：动态 import 的路径必须是字面量，Rollup 才能为每个版本切出独立 chunk。
// 文件名保留 profile 前缀，使产物中的剖面资源 URL 可被「profile」特征识别。
const PROFILE_LOADERS: Record<string, Record<string, () => Promise<ProfileModule>>> = {
  beiling: {
    v1: () => import('./profiles/profile-beiling-v1'),
    v2: () => import('./profiles/profile-beiling-v2'),
  },
  xigou: {
    v1: () => import('./profiles/profile-xigou-v1'),
  },
}

export class ProfileLoadError extends Error {
  constructor(
    message: string,
    readonly routeId: string,
    readonly versionId: string,
    readonly causeError?: unknown,
  ) {
    super(message)
    this.name = 'ProfileLoadError'
  }
}

export function resolveVersionId(routeId: string, requestedVersion?: string | null): string {
  const routeLoaders = PROFILE_LOADERS[routeId]
  if (requestedVersion && routeLoaders[requestedVersion]) {
    return requestedVersion
  }
  // 未指定或指定了不存在的版本时，回落到该路线的当前发布版本。
  const meta = routeId in PROFILE_LOADERS ? routeId : 'beiling'
  const available = Object.keys(PROFILE_LOADERS[meta])
  const current = available.includes('v2') ? 'v2' : available[available.length - 1]
  return current
}

export function isCompleteProfile(profile: ProfileVersion | null | undefined): profile is ProfileVersion {
  if (!profile || !Array.isArray(profile.segments)) return false
  if (profile.segments.length !== 3) return false
  return profile.segments.every(
    (segment) =>
      typeof segment?.name === 'string' &&
      segment.name.trim() !== '' &&
      Number.isFinite(segment.start) &&
      Number.isFinite(segment.end),
  )
}

export async function loadProfile(
  routeId: string,
  requestedVersion?: string | null,
): Promise<ProfileVersion> {
  const routeLoaders = PROFILE_LOADERS[routeId]
  if (!routeLoaders) {
    throw new ProfileLoadError(`图册中没有路线「${routeId}」的剖面资源`, routeId, requestedVersion ?? '')
  }
  const versionId = resolveVersionId(routeId, requestedVersion)
  try {
    const module = await routeLoaders[versionId]()
    const profile = module.default
    if (!isCompleteProfile(profile)) {
      throw new ProfileLoadError('剖面资源不完整：需要完整的三段剖面', routeId, versionId)
    }
    return profile
  } catch (error) {
    if (error instanceof ProfileLoadError) throw error
    throw new ProfileLoadError(
      `版本 ${versionId} 的剖面资源加载失败（可能已随发布切换移除）`,
      routeId,
      versionId,
      error,
    )
  }
}
