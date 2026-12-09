import { describe, it, expect, beforeEach } from 'vitest'
import {
  saveProfileReceipt,
  clearProfileReceipts,
  ownerKeyFor,
  profileReceiptStorageKey,
} from '@/atlas/receipt-store'
import { guardAction, actionPatch } from '@/domain/patrol'
import { loadProfile, isCompleteProfile } from '@/atlas/loader'
import type { ProfileReceipt } from '@/atlas/types'
import type { EntryRow } from '@/data/types'

// node 环境没有 localStorage，这里装一个内存实现，模拟浏览器持久化。
function installMemoryStorage(): Storage {
  const map = new Map<string, string>()
  const storage: Storage = {
    get length() {
      return map.size
    },
    clear() {
      map.clear()
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null
    },
    removeItem(key: string) {
      map.delete(key)
    },
    setItem(key: string, value: string) {
      map.set(key, String(value))
    },
  }
  ;(globalThis as unknown as { window: unknown }).window = { localStorage: storage }
  return storage
}

function makePatrolRow(overrides: Partial<EntryRow> = {}): EntryRow {
  return {
    id: 4,
    status: '待确认',
    pending: true,
    abnormal: false,
    路线名称: '北岭步道巡检',
    图册路线: 'beiling',
    ...overrides,
  }
}

function receipt(overrides: Partial<ProfileReceipt> = {}): ProfileReceipt {
  return {
    ownerKey: ownerKeyFor('patrol', 4),
    moduleKey: 'patrol',
    recordId: 4,
    routeId: 'beiling',
    routeName: '北岭步道',
    versionId: 'v2',
    versionLabel: '北岭剖面 V2（当前发布）',
    eastEndpoint: 172,
    segments: [
      { name: '北坡', start: 116, end: 238 },
      { name: '山脊', start: 238, end: 351 },
      { name: '东谷', start: 351, end: 172 },
    ],
    complete: true,
    viewedAt: '2026-12-09T08:00:00.000Z',
    ...overrides,
  }
}

describe('路线图册版本数据', () => {
  it('V1 东谷终点为 127，V2 更新为 172，均为完整三段', async () => {
    const v1 = await loadProfile('beiling', 'v1')
    const v2 = await loadProfile('beiling', 'v2')
    expect(isCompleteProfile(v1)).toBe(true)
    expect(isCompleteProfile(v2)).toBe(true)
    expect(v1.segments).toHaveLength(3)
    expect(v1.eastEndpoint).toBe(127)
    expect(v1.segments[2]).toMatchObject({ name: '东谷', start: 351, end: 127 })
    expect(v2.eastEndpoint).toBe(172)
    expect(v2.segments[2]).toMatchObject({ name: '东谷', start: 351, end: 172 })
    expect(v2.current).toBe(true)
  })

  it('未指定版本时回落到当前发布版本 V2', async () => {
    const current = await loadProfile('beiling')
    expect(current.versionId).toBe('v2')
    expect(current.eastEndpoint).toBe(172)
  })

  it('西沟是另一条完整路线', async () => {
    const xigou = await loadProfile('xigou', 'v1')
    expect(xigou.routeId).toBe('xigou')
    expect(xigou.segments.map((s) => s.name)).toEqual(['西沟口', '沟底', '西口'])
  })
})

describe('巡检路线确认的剖面核对规则', () => {
  beforeEach(() => {
    installMemoryStorage()
    clearProfileReceipts()
  })

  it('没有查看剖面时阻止确认并保持待确认', () => {
    const verdict = guardAction(makePatrolRow(), '确认记录')
    expect(verdict.ok).toBe(false)
    if (!verdict.ok) expect(verdict.message).toContain('查看沿线剖面')
  })

  it('同路线完整三段凭证可以确认，并固化 V2/172 快照', () => {
    saveProfileReceipt(receipt())
    const row = makePatrolRow()
    expect(guardAction(row, '确认记录').ok).toBe(true)
    const patch = actionPatch(row, '确认记录')
    expect(patch?.profileCheck).toBeDefined()
    expect(patch?.profileCheck?.versionId).toBe('v2')
    expect(patch?.profileCheck?.eastEndpoint).toBe(172)
    expect(patch?.profileCheck?.segments).toHaveLength(3)
  })

  it('旧版 V1/127 凭证确认时固化 127，且之后不被新凭证改写', () => {
    saveProfileReceipt(receipt({ versionId: 'v1', versionLabel: '北岭剖面 V1（旧版读数）', eastEndpoint: 127 }))
    const row = makePatrolRow()
    const patch = actionPatch(row, '确认记录')
    const frozen = { ...row, ...patch, status: '已确认' } as EntryRow
    expect(frozen.profileCheck?.eastEndpoint).toBe(127)

    // 后来打开新版图册，最近凭证变成 V2/172。
    saveProfileReceipt(receipt())
    // 对已确认且已有快照的记录再取补丁，仍返回原快照。
    const again = actionPatch(frozen, '确认记录')
    expect(again?.profileCheck?.eastEndpoint).toBe(127)
    expect(guardAction(frozen, '确认记录').ok).toBe(true)
  })

  it('最近一次查看来自另一条路线时阻止北岭记录确认', () => {
    saveProfileReceipt(
      receipt({
        ownerKey: ownerKeyFor('patrol', 5),
        recordId: 5,
        routeId: 'xigou',
        routeName: '西沟步道',
        eastEndpoint: 96,
        segments: [
          { name: '西沟口', start: 0, end: 84 },
          { name: '沟底', start: 84, end: 150 },
          { name: '西口', start: 150, end: 96 },
        ],
      }),
    )
    const verdict = guardAction(makePatrolRow(), '确认记录')
    expect(verdict.ok).toBe(false)
    if (!verdict.ok) {
      expect(verdict.message).toContain('另一条路线')
      expect(verdict.message).toContain('西沟步道')
    }
  })

  it('不完整剖面凭证不能通过确认', () => {
    saveProfileReceipt(receipt({ complete: false, segments: receipt().segments.slice(0, 2) }))
    const verdict = guardAction(makePatrolRow(), '确认记录')
    expect(verdict.ok).toBe(false)
  })

  it('未关联图册的普通巡检路线维持原有确认流程', () => {
    const row = makePatrolRow({ 路线名称: '普通管线巡检', 图册路线: '' })
    expect(guardAction(row, '确认记录').ok).toBe(true)
    expect(actionPatch(row, '确认记录')).toBeNull()
  })

  it('凭证存储键与业务数据键相互独立', () => {
    expect(profileReceiptStorageKey()).toBe('pipeline-patrol:profile-receipts')
  })
})
