import type { ProfileVersion } from '../types'

// 西沟路线剖面：用于区分「本次查看的是另一条路线」的核对场景。
// 同样是独立懒加载 chunk。
const profile: ProfileVersion = {
  routeId: 'xigou',
  routeName: '西沟步道',
  versionId: 'v1',
  versionLabel: '西沟剖面 V1（当前发布）',
  releasedAt: '2026-09-10',
  current: true,
  eastEndpoint: 96,
  segments: [
    { name: '西沟口', start: 0, end: 84 },
    { name: '沟底', start: 84, end: 150 },
    { name: '西口', start: 150, end: 96 },
  ],
}

export default profile
