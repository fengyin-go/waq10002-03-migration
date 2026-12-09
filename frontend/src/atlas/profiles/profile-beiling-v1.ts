import type { ProfileVersion } from '../types'

// 旧版图册读数（发布切换前的线上版本）：东谷终点为 127 米。
// 这是独立的懒加载 chunk，只有巡检员点击「查看沿线剖面」时才会下载。
const profile: ProfileVersion = {
  routeId: 'beiling',
  routeName: '北岭步道',
  versionId: 'v1',
  versionLabel: '北岭剖面 V1（旧版读数）',
  releasedAt: '2026-08-18',
  eastEndpoint: 127,
  segments: [
    { name: '北坡', start: 116, end: 238 },
    { name: '山脊', start: 238, end: 351 },
    { name: '东谷', start: 351, end: 127 },
  ],
}

export default profile
