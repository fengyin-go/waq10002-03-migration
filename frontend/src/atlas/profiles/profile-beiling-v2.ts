import type { ProfileVersion } from '../types'

// 当前发布版本：东谷终点由 127 米更新为 172 米，前两段读数保持不变。
// 与 v1 一样是独立的懒加载 chunk，点击查看剖面时只加载本次选定版本。
const profile: ProfileVersion = {
  routeId: 'beiling',
  routeName: '北岭步道',
  versionId: 'v2',
  versionLabel: '北岭剖面 V2（当前发布）',
  releasedAt: '2026-12-01',
  current: true,
  eastEndpoint: 172,
  segments: [
    { name: '北坡', start: 116, end: 238 },
    { name: '山脊', start: 238, end: 351 },
    { name: '东谷', start: 351, end: 172 },
  ],
}

export default profile
