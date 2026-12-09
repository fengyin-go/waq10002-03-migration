<template>
  <section v-if="meta" class="page" :data-module="meta.key">
    <header class="page-head">
      <div>
        <h2>{{ meta.name }}</h2>
        <p class="page-desc">{{ meta.desc }}</p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create" type="button" @click="openCreate">
          登记{{ meta.entity }}
        </button>
        <button class="btn" data-testid="export" type="button" @click="exportRows">
          导出{{ meta.name }}清单
        </button>
      </div>
    </header>

    <div class="stat-row">
      <article v-for="item in stats" :key="item.label" class="stat-card">
        <span class="stat-label">{{ item.label }}</span>
        <strong class="stat-value">{{ item.value }}</strong>
      </article>
    </div>

    <p class="status-legend">
      <span v-for="item in statusSummary" :key="item.status" class="legend-item">
        {{ item.status }}：{{ item.count }}
      </span>
    </p>

    <form class="filter-bar" @submit.prevent="reload">
      <label v-for="field in filterFields" :key="field" class="filter-item">
        <span>{{ field }}</span>
        <input v-model="filters[field]" :data-testid="`filter-${field}`" :placeholder="`按${field}检索`" />
      </label>
      <button class="btn" data-testid="query" type="submit">查询</button>
      <button class="btn ghost" data-testid="reset" type="button" @click="resetFilters">重置条件</button>
    </form>

    <div class="table-scroll"><table class="data-table">
      <thead>
        <tr>
          <th v-for="column in meta.fields" :key="column">{{ column }}</th>
          <th v-if="meta.atlasEnabled">剖面核对</th>
          <th>当前状态</th>
          <th>可执行动作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="String(row.id)" :data-testid="`row-${row.id}`" :data-status="String(row.status)">
          <td v-for="column in meta.fields" :key="column">{{ row[column] ?? '—' }}</td>
          <td v-if="meta.atlasEnabled" class="profile-check-cell" :data-testid="`row-check-${row.id}`">
            <template v-if="row.profileCheck">
              <span class="check-badge" :data-testid="`row-check-version-${row.id}`">{{ row.profileCheck.versionId }}</span>
              <div :data-testid="`row-check-east-${row.id}`">东谷终点 {{ row.profileCheck.eastEndpoint }} 米</div>
              <div class="page-desc">{{ row.profileCheck.versionLabel }}</div>
            </template>
            <span v-else class="check-empty">确认记录后在此留档版本与东谷终点</span>
          </td>
          <td>{{ row.status }}</td>
          <td class="row-actions">
            <button
              v-for="action in meta.actions"
              :key="action"
              class="link"
              type="button"
              :data-testid="`action-${row.id}-${action}`"
              @click="runAction(action, row)"
            >
              {{ action }}
            </button>
            <a
              v-if="atlasRoute(row)"
              class="link row-atlas-link"
              :href="atlasHref(row)"
              :data-testid="`atlas-link-${row.id}`"
            >
              查阅路线图册
            </a>
            <button
              class="link"
              type="button"
              :data-testid="`detail-${row.id}`"
              @click="openDetail(row)"
            >
              查看核对
            </button>
          </td>
        </tr>
        <tr v-if="!rows.length">
          <td :colspan="meta.fields.length + 2 + (meta.atlasEnabled ? 1 : 0)" class="empty-state">
            暂无{{ meta.name }}数据，可先登记{{ meta.entity }}
          </td>
        </tr>
      </tbody>
    </table></div>

    <div v-if="showCreate" class="modal-backdrop" data-testid="create-modal">
      <form class="modal" @submit.prevent="submitCreate">
        <h3>登记{{ meta.entity }}</h3>
        <label v-for="field in meta.fields" :key="field" class="create-field">
          <span>{{ field }}</span>
          <input v-model="createValues[field]" :data-testid="`create-${field}`" :required="meta.fields.slice(0, 3).includes(field)" />
        </label>
        <div class="page-actions">
          <button class="btn" type="button" @click="showCreate = false">取消</button>
          <button class="btn primary" data-testid="submit-create" type="submit" :disabled="creating">
            {{ creating ? '提交中…' : '确认登记' }}
          </button>
        </div>
      </form>
    </div>

    <div v-if="detailRow" class="modal-backdrop" data-testid="detail-modal" @click.self="closeDetail">
      <div class="modal" role="dialog" aria-modal="true" aria-label="记录核对详情">
        <h3>记录核对：{{ detailRow[meta.fields[0]] ?? `#${detailRow.id}` }}</h3>
        <dl class="detail-kv">
          <template v-for="field in meta.fields" :key="field">
            <dt>{{ field }}</dt>
            <dd :data-testid="`detail-field-${field}`">{{ detailRow[field] ?? '—' }}</dd>
          </template>
          <dt>当前状态</dt>
          <dd data-testid="detail-status">{{ detailRow.status }}</dd>
        </dl>

        <section v-if="detailSnapshot" class="detail-section" data-testid="profile-check">
          <h4>剖面核对快照（确认时留档，后续图册发版不改写）</h4>
          <p data-testid="check-route">路线：{{ detailSnapshot.routeName }}（{{ detailSnapshot.routeId }}）</p>
          <p data-testid="check-version">版本：{{ detailSnapshot.versionLabel }}（版本号 {{ detailSnapshot.versionId }}）</p>
          <p data-testid="check-east">东谷终点：{{ detailSnapshot.eastEndpoint }} 米</p>
          <ol class="snapshot-segments" data-testid="check-segments">
            <li v-for="segment in detailSnapshot.segments" :key="segment.name" :data-testid="`check-segment-${segment.name}`">
              {{ segment.name }}：{{ segment.start }} 至 {{ segment.end }} 米
            </li>
          </ol>
          <p class="page-desc">查看时间：{{ formatTime(detailSnapshot.viewedAt) }}；确认留档时间：{{ formatTime(detailSnapshot.confirmedAt) }}</p>
        </section>

        <div class="detail-modal-actions">
          <button class="btn primary" data-testid="detail-close" type="button" @click="closeDetail">关闭</button>
        </div>
      </div>
    </div>

    <footer class="page-foot">
      <span>共 {{ total }} 条{{ meta.name }}记录</span>
      <span v-if="errorMessage" class="error-text" data-testid="action-error">{{ errorMessage }}</span>
    </footer>
  </section>

  <section v-else class="page" data-testid="unknown-module">
    <header class="page-head">
      <div>
        <h2>未找到该业务模块</h2>
        <p class="page-desc">当前站点目录下没有名为「{{ moduleKey }}」的模块，请回到运营概览重新进入。</p>
      </div>
    </header>
    <RouterLink class="btn primary" to="/" data-testid="unknown-module-home">返回运营概览</RouterLink>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  createEntry,
  downloadEntries,
  listEntries,
  runAction as applyAction,
} from '@/api/local-service'
import { MODULE_BY_KEY } from '@/data/modules'
import type { EntryRow } from '@/data/types'
import { atlasUrl } from '@/runtime/base'
import { resolveRouteIdFromRow } from '@/atlas/catalog'
import type { ProfileCheckSnapshot } from '@/atlas/types'

const props = defineProps<{ moduleKey: string }>()
const meta = computed(() => MODULE_BY_KEY.get(props.moduleKey) ?? null)
const rows = ref<EntryRow[]>([])
const total = ref(0)
const errorMessage = ref('')
const filters = ref<Record<string, string>>({})
const filterFields = computed(() => meta.value?.fields.slice(0, 3) ?? [])
const showCreate = ref(false)
const creating = ref(false)
const createValues = ref<Record<string, string>>({})
const detailRow = ref<EntryRow | null>(null)
const detailSnapshot = computed<ProfileCheckSnapshot | null>(() => detailRow.value?.profileCheck ?? null)

const stats = computed(() => {
  const current = meta.value
  if (!current) return []
  return [
    { label: current.metrics[0], value: total.value },
    { label: current.metrics[1], value: rows.value.filter((row) => row.status === current.statuses[1]).length },
    {
      label: current.metrics[2],
      value: rows.value.filter((row) => row.status === (current.statuses.includes('已确认') ? '已确认' : current.statuses[current.statuses.length - 1])).length,
    },
  ]
})
const statusSummary = computed(() =>
  (meta.value?.statuses ?? []).map((status) => ({
    status,
    count: rows.value.filter((row) => String(row.status) === status).length,
  })),
)

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function atlasRoute(row: EntryRow): string | null {
  if (!meta.value?.atlasEnabled) return null
  return resolveRouteIdFromRow(row)
}

function atlasHref(row: EntryRow): string {
  const routeId = resolveRouteIdFromRow(row) ?? 'beiling'
  // 已确认记录从图册入口重开时，默认带上确认时固化的版本，保证同一版本读数。
  return atlasUrl({
    route: routeId,
    recordId: row.id,
    module: props.moduleKey,
    version: row.profileCheck?.versionId,
    back: props.moduleKey,
  })
}

function openDetail(row: EntryRow) {
  detailRow.value = row
}

function closeDetail() {
  detailRow.value = null
}

function resetFilters() {
  filters.value = {}
  void reload()
}

async function exportRows() {
  if (!meta.value) return
  errorMessage.value = ''
  try {
    await downloadEntries(meta.value.key, filters.value)
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '导出失败'
  }
}

function openCreate() {
  if (!meta.value) return
  createValues.value = Object.fromEntries(meta.value.fields.map((field) => [field, '']))
  errorMessage.value = ''
  showCreate.value = true
}

async function submitCreate() {
  if (!meta.value) return
  creating.value = true
  errorMessage.value = ''
  try {
    const result = await createEntry(meta.value.key, createValues.value)
    if (!result.ok) throw new Error(result.message)
    showCreate.value = false
    await reload()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '登记失败'
  } finally {
    creating.value = false
  }
}

async function runAction(action: string, row: EntryRow) {
  if (!meta.value) return
  errorMessage.value = ''
  try {
    const result = await applyAction(meta.value.key, Number(row.id), action)
    if (!result.ok) throw new Error(result.message)
    await reload()
    // 详情弹窗若正打开同一条记录，刷新为落盘后的最新行（含剖面快照）。
    if (detailRow.value && Number(detailRow.value.id) === Number(row.id)) {
      const refreshed = rows.value.find((item) => Number(item.id) === Number(row.id))
      if (refreshed) detailRow.value = refreshed
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '操作失败'
  }
}

let requestNumber = 0
async function reload() {
  const currentMeta = meta.value
  if (!currentMeta) return
  const current = ++requestNumber
  errorMessage.value = ''
  try {
    const payload = await listEntries(currentMeta.key, filters.value)
    if (current !== requestNumber) return
    rows.value = payload.items
    total.value = payload.total
  } catch (error) {
    if (current === requestNumber) errorMessage.value = error instanceof Error ? error.message : '业务列表读取失败'
  }
}

onMounted(reload)
</script>
