/** 路线图册的剖面数据类型。剖面由固定的三段组成，版本之间只允许读数不同。 */

export type ProfileSegment = {
  /** 段名，如 北坡 / 山脊 / 东谷 */
  name: string
  /** 该段起点读数（米） */
  start: number
  /** 该段终点读数（米） */
  end: number
}

export type ProfileVersion = {
  /** 路线编号，如 beiling（北岭步道） */
  routeId: string
  /** 路线名称 */
  routeName: string
  /** 版本号，如 v1 / v2；同一版本的三段读数必须整体一致 */
  versionId: string
  /** 面向巡检员的版本说明 */
  versionLabel: string
  /** 发布日期（展示用） */
  releasedAt: string
  /** 是否为当前发布版本 */
  current?: boolean
  /** 东谷终点读数（米），任务中 127 -> 172 的关键读数 */
  eastEndpoint: number
  /** 完整三段剖面 */
  segments: ProfileSegment[]
}

/** 一次成功查看剖面后留下的核对凭证，随巡检记录一起留档。 */
export type ProfileReceipt = {
  /** 凭证归属，如 patrol:4 */
  ownerKey: string
  /** 来源模块与记录 id（从某条巡检记录进入时存在） */
  moduleKey?: string
  recordId?: number
  routeId: string
  routeName: string
  versionId: string
  versionLabel: string
  eastEndpoint: number
  segments: ProfileSegment[]
  /** 是否拿到了完整的三段剖面 */
  complete: boolean
  /** 查看时间 ISO 字符串 */
  viewedAt: string
  /** 查看时所在站点目录 */
  siteBase?: string
}

/** 确认记录时固化到巡检行上的剖面核对快照，之后图册再发版也不能改写。 */
export type ProfileCheckSnapshot = {
  routeId: string
  routeName: string
  versionId: string
  versionLabel: string
  eastEndpoint: number
  segments: ProfileSegment[]
  viewedAt: string
  confirmedAt: string
}
