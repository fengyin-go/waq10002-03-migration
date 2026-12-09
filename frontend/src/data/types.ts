/** 工作台的记录、分页结果与操作回执。 */

import type { ProfileCheckSnapshot } from '@/atlas/types'

export type EntryRow = {
  id: number
  status: string
  pending: boolean
  abnormal: boolean
  /** 巡检路线确认时固化的剖面版本与东谷终点快照（确认后不再被新版图册改写） */
  profileCheck?: ProfileCheckSnapshot
  [field: string]: string | number | boolean | ProfileCheckSnapshot | undefined
}

export type ModuleMeta = {
  key: string
  name: string
  entity: string
  desc: string
  fields: string[]
  statuses: string[]
  actions: string[]
  actionTargets: Record<string, string>
  hold?: { action: string; source: string; match_field: string; source_status: string; message: string } | null
  metrics: string[]
  /** 该模块的记录是否可关联路线图册（目前仅巡检路线） */
  atlasEnabled?: boolean
}

export type PageResult = {
  items: EntryRow[]
  total: number
  page: number
  size: number
}

export type ActionResult = {
  ok: boolean
  message: string
}

export type OverviewResult = {
  cards: { label: string; value: number }[]
  modules: { name: string; created: number; pending: number; abnormal: number }[]
}
