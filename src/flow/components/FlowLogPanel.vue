<script setup lang="ts">
/**
 * 流程审批日志面板（T-0104 / T-0112 升级：共享日志源复用 + Tooltip 防遮挡 + 内联耗时）
 * - 在 FlowShell 内挂载时优先消费上层 useFlowLogs 单次共享首页数据（pageSize=50），根绝重复请求；
 *   用户主动翻页或切换每页条数时仍按需分页拉取；
 * - 脱离 FlowShell 独立挂载时保持原有自主 loadData()（默认 pageSize=10）100% 兼容；
 * - 移除重复原生 :title，耗时直接内联展示，接收时间以 bottom-start + show-after=350 轻提示呈现。
 */

import { computed, inject, onMounted, ref, watch } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { ensureArray } from '@/core/utils/safeArray'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'
import { FLOW_LOGS_CONTEXT_KEY, type FlowLogsContext } from '../composables/useFlowLogs'
import {
  buildFlowLogSummary,
  classifyLogNodeVariant,
  formatLogReceiveTooltip,
  formatLogUseTime,
  getAvatarInitial,
  isValidProcInstId,
  normalizeLogSuggest,
  normalizeProcInstId,
  resolveLogStatusText,
  sortLogsChronologically,
  type TimelineNodeVariant
} from '../utils/flowLogPure'

type LogViewMode = 'timeline' | 'table'

const props = withDefaults(
  defineProps<{
    procInstId?: number | string | null
    /** 可选显式传入上层共享日志源；不传时自动尝试 inject FlowShell 注入的共享源 */
    sharedLogs?: FlowLogsContext | null
  }>(),
  {
    procInstId: undefined,
    sharedLogs: undefined
  }
)

const injectedLogs = inject(FLOW_LOGS_CONTEXT_KEY, null)

const activeSharedLogs = computed<FlowLogsContext | null>(() => {
  const source = props.sharedLogs ?? injectedLogs
  if (!source) return null
  return normalizeProcInstId(props.procInstId) === source.procInstKey.value ? source : null
})

const localLoading = ref(false)
const localList = ref<FlowTaskLogItem[]>([])
const localTotal = ref(0)
const pageNo = ref(1)
const pageSize = ref(activeSharedLogs.value ? activeSharedLogs.value.sharedPageSize : 10)
const usingCustomPagination = ref(false)
const viewMode = ref<LogViewMode>('timeline')
/** 缓存第 1 页首条流程日志，确保翻至第 2+ 页时流转概要发起人与总耗时起点不跳变 */
const firstPageAnchorLog = ref<FlowTaskLogItem | null>(null)

const isUsingSharedSource = computed(
  () => activeSharedLogs.value !== null && !usingCustomPagination.value
)

const loading = computed(() =>
  isUsingSharedSource.value ? activeSharedLogs.value!.loading.value : localLoading.value
)

const list = computed<FlowTaskLogItem[]>(() =>
  isUsingSharedSource.value ? activeSharedLogs.value!.list.value : localList.value
)

const total = computed<number>(() =>
  isUsingSharedSource.value ? activeSharedLogs.value!.total.value : localTotal.value
)

interface TimelineViewItem {
  key: string
  raw: FlowTaskLogItem
  variant: TimelineNodeVariant
  actName: string
  statusText: string
  userName: string
  avatarInitial: string
  dealTime: string
  useTimeText: string
  receiveTooltip: string
  suggestText: string | null
}

const sortedLogs = computed<FlowTaskLogItem[]>(() =>
  isUsingSharedSource.value
    ? activeSharedLogs.value!.sortedLogs.value
    : sortLogsChronologically(localList.value)
)

const timelineItems = computed<TimelineViewItem[]>(() =>
  sortedLogs.value.map((item, idx) => {
    const variant = classifyLogNodeVariant(item)
    const dealTime =
      String(item.dealTime ?? '').trim() || String(item.createTime ?? '').trim() || '—'
    return {
      key: String(item.id ?? item.taskId ?? `log-${idx}`),
      raw: item,
      variant,
      actName: String(item.actName ?? '').trim() || '审批节点',
      statusText: resolveLogStatusText(item, variant),
      userName: String(item.dealUserName ?? '').trim() || '系统',
      avatarInitial: getAvatarInitial(item.dealUserName),
      dealTime,
      useTimeText: formatLogUseTime(item),
      receiveTooltip: formatLogReceiveTooltip(item),
      suggestText: normalizeLogSuggest(item.suggest)
    }
  })
)

const summary = computed(() => {
  const anchor =
    pageNo.value > 1
      ? (firstPageAnchorLog.value ?? activeSharedLogs.value?.firstPageAnchorLog.value ?? null)
      : null
  return buildFlowLogSummary(sortedLogs.value, anchor)
})

const showPagination = computed(() => total.value > pageSize.value)

async function fetchStandalone(): Promise<void> {
  const pid = props.procInstId
  if (!isValidProcInstId(pid)) {
    localList.value = []
    localTotal.value = 0
    firstPageAnchorLog.value = null
    return
  }

  localLoading.value = true
  try {
    const res = await pageProcTaskLogApi({
      procInstId: pid!,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    const rows = ensureArray<FlowTaskLogItem>(res?.list)
    localList.value = rows
    localTotal.value = res?.total ?? 0
    if (pageNo.value === 1) {
      firstPageAnchorLog.value = sortLogsChronologically(rows)[0] ?? null
    }
  } catch {
    localList.value = []
    localTotal.value = 0
  } finally {
    localLoading.value = false
  }
}

async function loadData(): Promise<void> {
  if (isUsingSharedSource.value) {
    await activeSharedLogs.value!.refresh()
    return
  }
  await fetchStandalone()
}

function syncPaginationModeAndLoad(): void {
  const shared = activeSharedLogs.value
  if (shared && pageNo.value === 1 && pageSize.value === shared.sharedPageSize) {
    usingCustomPagination.value = false
    return
  }
  if (shared && !firstPageAnchorLog.value) {
    firstPageAnchorLog.value = shared.firstPageAnchorLog.value
  }
  usingCustomPagination.value = true
  void fetchStandalone()
}

function handlePageChange(nextPage: number): void {
  pageNo.value = nextPage
  syncPaginationModeAndLoad()
}

function handleSizeChange(nextSize: number): void {
  pageSize.value = nextSize
  pageNo.value = 1
  syncPaginationModeAndLoad()
}

watch(
  () => props.procInstId,
  () => {
    pageNo.value = 1
    usingCustomPagination.value = false
    firstPageAnchorLog.value = null
    if (activeSharedLogs.value) {
      pageSize.value = activeSharedLogs.value.sharedPageSize
      return
    }
    void fetchStandalone()
  }
)

onMounted(() => {
  if (activeSharedLogs.value) {
    pageSize.value = activeSharedLogs.value.sharedPageSize
    return
  }
  void fetchStandalone()
})

defineExpose({
  loadData,
  list,
  total,
  viewMode
})
</script>

<template>
  <div v-loading="loading" class="flow-log-panel">
    <div class="log-toolbar">
      <span class="log-count-hint">
        <template v-if="total > 0">共 {{ total }} 条流转记录</template>
        <template v-else>审批记录</template>
      </span>
      <div class="log-view-switch" role="group" aria-label="日志视图切换">
        <button
          type="button"
          class="switch-btn"
          :class="{ active: viewMode === 'timeline' }"
          :aria-pressed="viewMode === 'timeline'"
          @click="viewMode = 'timeline'"
        >
          时间轴
        </button>
        <button
          type="button"
          class="switch-btn"
          :class="{ active: viewMode === 'table' }"
          :aria-pressed="viewMode === 'table'"
          @click="viewMode = 'table'"
        >
          表格
        </button>
      </div>
    </div>

    <!-- 默认：现代竖向审批时间轴 + 侧边流转概要 -->
    <template v-if="viewMode === 'timeline'">
      <div v-if="timelineItems.length === 0" class="log-empty">
        <span>暂无流程日志</span>
      </div>

      <div v-else class="log-timeline-layout">
        <ol class="approval-timeline" aria-label="审批时间轴">
          <li
            v-for="(item, index) in timelineItems"
            :key="item.key"
            class="timeline-item"
            :class="`is-${item.variant}`"
          >
            <div class="timeline-rail" aria-hidden="true">
              <span class="timeline-node" :class="`is-${item.variant}`">
                <svg
                  v-if="item.variant === 'completed'"
                  class="node-check"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                >
                  <path d="M3.5 8.5l3 3 6-6.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
              <span v-if="index < timelineItems.length - 1" class="timeline-connector" />
            </div>

            <div class="timeline-body">
              <div class="timeline-row-top">
                <strong class="node-title">{{ item.actName }}</strong>
                <span class="node-status-tag" :class="`is-${item.variant}`">
                  {{ item.statusText }}
                </span>
              </div>

              <el-tooltip
                :content="item.receiveTooltip"
                :disabled="!item.receiveTooltip"
                placement="bottom-start"
                :show-after="350"
              >
                <div class="timeline-row-meta">
                  <span class="operator-avatar" aria-hidden="true">{{ item.avatarInitial }}</span>
                  <span class="operator-name">{{ item.userName }}</span>
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <time class="deal-time oa-num">{{ item.dealTime }}</time>
                  <template v-if="item.useTimeText">
                    <span class="meta-dot" aria-hidden="true">·</span>
                    <span class="deal-duration oa-num">耗时 {{ item.useTimeText }}</span>
                  </template>
                </div>
              </el-tooltip>

              <div v-if="item.suggestText" class="timeline-suggest">
                {{ item.suggestText }}
              </div>
            </div>
          </li>
        </ol>

        <aside class="log-summary-card" aria-label="流转概要">
          <h3 class="summary-title">流转概要</h3>
          <dl class="summary-list">
            <div class="summary-row">
              <dt>发起人</dt>
              <dd>{{ summary.initiator }}</dd>
            </div>
            <div class="summary-row">
              <dt>发起时间</dt>
              <dd class="oa-num">{{ summary.startTime }}</dd>
            </div>
            <div class="summary-row">
              <dt>当前状态</dt>
              <dd>{{ summary.currentStatus }}</dd>
            </div>
            <div class="summary-row">
              <dt>总耗时</dt>
              <dd class="oa-num">{{ summary.totalDuration }}</dd>
            </div>
          </dl>
        </aside>
      </div>

      <div v-if="showPagination" class="log-pagination">
        <el-pagination
          :current-page="pageNo"
          :page-size="pageSize"
          :total="total"
          :page-sizes="[10, 20, 50]"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="handlePageChange"
          @size-change="handleSizeChange"
        />
      </div>
    </template>

    <!-- 表格模式（复杂排障全字段保留） -->
    <OaTable
      v-else
      v-model:page-no="pageNo"
      v-model:page-size="pageSize"
      :list="list"
      :total="total"
      :loading="loading"
      :show-pagination="showPagination"
      empty-text="暂无流程日志"
      @pagination-change="syncPaginationModeAndLoad"
    >
      <el-table-column prop="actName" label="活动节点" min-width="140" />
      <el-table-column prop="dealUserName" label="操作人" min-width="110" />
      <el-table-column prop="actionName" label="操作状态" min-width="100" />
      <el-table-column prop="createTime" label="接收时间" min-width="160" />
      <el-table-column prop="dealTime" label="操作时间" min-width="160" />
      <el-table-column prop="useTime" label="操作耗时" min-width="120" />
      <el-table-column prop="suggest" label="操作建议" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.suggest || '无' }}
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss" src="./flow-log-panel.scss"></style>
