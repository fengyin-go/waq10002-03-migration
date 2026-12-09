import '@/atlas/atlas.css'
import { getRouteMeta, ATLAS_ROUTES } from '@/atlas/catalog'
import { loadProfile, ProfileLoadError } from '@/atlas/loader'
import { ownerKeyFor, saveProfileReceipt } from '@/atlas/receipt-store'
import { listRows } from '@/data/local-store'
import type { ProfileVersion } from '@/atlas/types'

/**
 * 路线图册（desk.html）控制器：
 * - 打开图册时只加载图册外壳与版本目录元数据，不下载任何剖面读数资源；
 * - 点击「查看沿线剖面」才按当前选定版本动态加载对应三段剖面 chunk；
 * - 成功后渲染版本徽标、完整三段与东谷终点，并写剖面核对凭证；
 * - 加载失败（如发布切换后旧 chunk 已移除）展示错误与恢复入口，不留空白。
 */

const params = new URLSearchParams(window.location.search)

function param(name: string): string {
  return (params.get(name) ?? '').trim()
}

/** desk.html 始终部署在站点目录根部，其所在目录就是当前站点 base。 */
const SITE_BASE = new URL('./', window.location.href).pathname

const routeId = param('route') || 'beiling'
const routeMeta = getRouteMeta(routeId)
const resolvedRouteId = routeMeta.routeId
const recordIdRaw = param('recordId')
const recordId = recordIdRaw ? Number(recordIdRaw) : NaN
const moduleKey = param('module') || 'patrol'
const pinnedVersion = param('version')
const backTarget = param('back') || 'home'

const openButton = document.querySelector<HTMLButtonElement>('#open')
const profileSection = document.querySelector<HTMLElement>('#profile')
const backLink = document.querySelector<HTMLAnchorElement>('#back-home')
const versionSelect = document.querySelector<HTMLSelectElement>('#version-select')
const contextBox = document.querySelector<HTMLElement>('#atlas-context')
const statusLine = document.querySelector<HTMLElement>('#atlas-status')

function setStatus(text: string): void {
  if (statusLine) statusLine.textContent = text
}

/** 返回链接：从巡检记录进入时回到该模块列表（巡检路线），否则回站点工作台首页。 */
function backHref(): string {
  if (backTarget && backTarget !== 'home' && /^[a-z]+$/.test(backTarget)) {
    return `${SITE_BASE}${backTarget}`
  }
  return SITE_BASE
}

if (backLink) {
  backLink.setAttribute('href', backHref())
  backLink.dataset.testid = 'back-workbench'
}

// 版本下拉：选项只含版本元数据，不含读数，避免打开图册即暴露剖面内容。
if (versionSelect) {
  for (const version of routeMeta.versions) {
    const option = document.createElement('option')
    option.value = version.versionId
    option.textContent = version.label
    option.dataset.current = version.current ? 'true' : 'false'
    versionSelect.append(option)
  }
  const selectable = routeMeta.versions.some((v) => v.versionId === pinnedVersion)
  versionSelect.value = selectable ? pinnedVersion : routeMeta.currentVersionId
  versionSelect.dataset.testid = 'version-select'
}

// 上下文信息（路线、关联巡检记录、站点目录）。
if (contextBox) {
  const siteChip = document.createElement('span')
  siteChip.className = 'atlas-chip'
  siteChip.dataset.testid = 'site-base'
  siteChip.textContent = `当前站点目录：${SITE_BASE}`
  contextBox.append(siteChip)

  const routeChip = document.createElement('span')
  routeChip.className = 'atlas-chip'
  routeChip.dataset.testid = 'atlas-route'
  routeChip.textContent = `路线：${routeMeta.routeName}（${routeMeta.routeId}）`
  contextBox.append(routeChip)

  if (Number.isFinite(recordId) && recordId > 0) {
    const row = listRows(moduleKey).find((item) => Number(item.id) === recordId)
    const recordChip = document.createElement('span')
    recordChip.className = 'atlas-chip'
    recordChip.dataset.testid = 'atlas-record-context'
    recordChip.textContent = row
      ? `关联巡检记录：${String(row['路线名称'] ?? row['登记编号'] ?? `#${recordId}`)}（${String(row['登记编号'] ?? `#${recordId}`)}）`
      : `关联巡检记录：#${recordId}`
    contextBox.append(recordChip)
  }
}

document.title = `${routeMeta.routeName} · 现场路线图册`

function renderHint(): void {
  if (!profileSection) return
  profileSection.replaceChildren()
  const hint = document.createElement('p')
  hint.className = 'atlas-status'
  hint.dataset.testid = 'profile-hint'
  hint.textContent = '尚未加载剖面资源：点击「查看沿线剖面」后，才会按当前版本加载完整三段剖面。'
  profileSection.append(hint)
}

function buildProfileView(profile: ProfileVersion): HTMLElement {
  const card = document.createElement('article')
  card.className = 'profile-card'
  card.dataset.testid = 'profile-card'
  card.dataset.routeId = profile.routeId
  card.dataset.versionId = profile.versionId

  const bar = document.createElement('div')
  bar.className = 'profile-version-bar'

  const badge = document.createElement('span')
  badge.className = `profile-version-badge${profile.current ? ' is-current' : ''}`
  badge.dataset.testid = 'profile-version'
  badge.dataset.versionId = profile.versionId
  badge.textContent = `剖面版本：${profile.versionLabel}`
  bar.append(badge)

  const meta = document.createElement('span')
  meta.className = 'profile-meta-line'
  meta.textContent = `版本号 ${profile.versionId} · 发布于 ${profile.releasedAt} · 共 ${profile.segments.length} 段`
  bar.append(meta)
  card.append(bar)

  const list = document.createElement('ol')
  list.className = 'profile-list'
  list.dataset.testid = 'profile-segments'

  profile.segments.forEach((segment, index) => {
    const row = document.createElement('li')
    const isEast = segment.name === '东谷' || index === profile.segments.length - 1
    row.className = `profile-row${isEast ? ' is-east' : ''}`
    row.dataset.testid = `segment-${segment.name}`
    row.dataset.segment = segment.name

    // 与原图册一致的整行读数文本：「北坡：116 至 238 米」，保持连续可检索。
    const line = document.createElement('span')
    line.className = 'segment-line'
    line.dataset.testid = `segment-line-${segment.name}`
    line.textContent = `${segment.name}：${segment.start} 至 ${segment.end} 米`
    row.append(line)

    if (isEast) {
      const endpoint = document.createElement('strong')
      endpoint.className = 'east-endpoint'
      endpoint.dataset.testid = 'east-endpoint'
      endpoint.dataset.endpoint = String(profile.eastEndpoint)
      endpoint.textContent = `东谷终点：${profile.eastEndpoint} 米`
      row.append(endpoint)
    }

    list.append(row)
  })
  card.append(list)

  const note = document.createElement('p')
  note.className = 'profile-complete-note'
  note.dataset.testid = 'profile-complete-note'
  note.textContent = '已取得完整的三段剖面；本次查看的版本与东谷终点将随关联巡检记录一起留档，后续图册发版不会替换已确认记录中的读数。'
  card.append(note)

  if (Number.isFinite(recordId) && recordId > 0 && moduleKey === 'patrol') {
    const actions = document.createElement('div')
    actions.className = 'profile-actions'
    const cta = document.createElement('a')
    cta.className = 'atlas-btn primary'
    cta.dataset.testid = 'back-to-patrol'
    cta.href = `${SITE_BASE}patrol`
    cta.textContent = '返回巡检路线，确认记录'
    actions.append(cta)
    card.append(actions)
  }

  return card
}

function buildErrorView(error: unknown, wantedVersion: string): HTMLElement {
  const box = document.createElement('div')
  box.className = 'profile-error'
  box.dataset.testid = 'profile-error'

  const title = document.createElement('h2')
  title.textContent = '剖面暂时无法加载'
  box.append(title)

  const message = document.createElement('p')
  message.dataset.testid = 'profile-error-message'
  const detail = error instanceof ProfileLoadError ? error.message : error instanceof Error ? error.message : String(error)
  message.textContent = `可能是图册刚完成发布切换、该版本的剖面资源已更换。${detail} 你仍可在当前站点继续查看：`
  box.append(message)

  const actions = document.createElement('div')
  actions.className = 'recovery-actions'

  const retry = document.createElement('button')
  retry.type = 'button'
  retry.className = 'atlas-btn'
  retry.dataset.testid = 'retry-version'
  retry.textContent = `重试加载 ${wantedVersion}`
  retry.addEventListener('click', () => {
    void loadAndRender(wantedVersion)
  })
  actions.append(retry)

  const currentVersionId = routeMeta.currentVersionId
  const recoverCurrent = document.createElement('button')
  recoverCurrent.type = 'button'
  recoverCurrent.className = 'atlas-btn primary'
  recoverCurrent.dataset.testid = 'recover-current'
  recoverCurrent.textContent = `查看当前发布版本（${currentVersionId}）`
  recoverCurrent.addEventListener('click', () => {
    if (versionSelect) versionSelect.value = currentVersionId
    void loadAndRender(currentVersionId)
  })
  actions.append(recoverCurrent)

  const reopen = document.createElement('a')
  reopen.className = 'atlas-btn'
  reopen.dataset.testid = 'atlas-reopen'
  const reopenParams = new URLSearchParams()
  reopenParams.set('route', resolvedRouteId)
  if (Number.isFinite(recordId) && recordId > 0) {
    reopenParams.set('recordId', String(recordId))
    reopenParams.set('module', moduleKey)
  }
  if (backTarget && backTarget !== 'home') reopenParams.set('back', backTarget)
  reopen.href = `${SITE_BASE}desk.html?${reopenParams.toString()}`
  reopen.textContent = '重新打开本站图册'
  actions.append(reopen)

  const back = document.createElement('a')
  back.className = 'atlas-btn'
  back.dataset.testid = 'error-back-workbench'
  back.href = backHref()
  back.textContent = '返回工作台'
  actions.append(back)

  box.append(actions)
  return box
}

let loading = false

async function loadAndRender(requestedVersion?: string): Promise<void> {
  if (!profileSection || !openButton) return
  if (loading) return
  loading = true
  openButton.disabled = true
  const wantedVersion = requestedVersion ?? versionSelect?.value ?? routeMeta.currentVersionId
  setStatus(`正在加载「${routeMeta.routeName}」${wantedVersion} 的三段剖面资源…`)
  try {
    const profile = await loadProfile(resolvedRouteId, wantedVersion)
    profileSection.replaceChildren(buildProfileView(profile))
    saveProfileReceipt({
      ownerKey: Number.isFinite(recordId) && recordId > 0 ? ownerKeyFor(moduleKey, recordId) : '',
      moduleKey: Number.isFinite(recordId) && recordId > 0 ? moduleKey : undefined,
      recordId: Number.isFinite(recordId) && recordId > 0 ? recordId : undefined,
      routeId: profile.routeId,
      routeName: profile.routeName,
      versionId: profile.versionId,
      versionLabel: profile.versionLabel,
      eastEndpoint: profile.eastEndpoint,
      segments: profile.segments.map((segment) => ({ ...segment })),
      complete: true,
      viewedAt: new Date().toISOString(),
      siteBase: SITE_BASE,
    })
    setStatus(`已加载完整三段剖面：${profile.versionLabel}，东谷终点 ${profile.eastEndpoint} 米。`)
  } catch (error) {
    profileSection.replaceChildren(buildErrorView(error, wantedVersion))
    setStatus('剖面加载失败，可使用页面上的恢复入口在当前站点继续查看。')
  } finally {
    loading = false
    openButton.disabled = false
  }
}

openButton?.addEventListener('click', () => {
  void loadAndRender()
})

// 切换版本后不自动加载（仍需点击查看剖面，保证「按需加载」）；仅更新状态提示。
versionSelect?.addEventListener('change', () => {
  setStatus(`已选择版本 ${versionSelect.value}，点击「查看沿线剖面」加载该版本的三段剖面。`)
})

renderHint()
setStatus('图册已打开，剖面资源尚未加载。')

// 暴露给自动化核对 / 调试使用的只读钩子（不参与业务判断）。
declare global {
  interface Window {
    __atlas?: {
      siteBase: string
      routeId: string
      context: { recordId: number | null; moduleKey: string; pinnedVersion: string; backTarget: string }
      routes: typeof ATLAS_ROUTES
    }
  }
}
window.__atlas = {
  siteBase: SITE_BASE,
  routeId: resolvedRouteId,
  context: {
    recordId: Number.isFinite(recordId) ? recordId : null,
    moduleKey,
    pinnedVersion,
    backTarget,
  },
  routes: ATLAS_ROUTES,
}
