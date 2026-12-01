<script setup lang="ts">
/**
 * 流程审批日志面板（T-0104 / D28 升级：竖向审批时间轴 + 流转概要 + 表格轻切换）
 * - 默认按时间正序展示竖向审批时间轴；
 * - 意见为空、全空白或字面 "无" 时整块隐藏灰底意见气泡；
 * - 总记录数 <= pageSize 时自动隐藏分页栏；
 * - 保留「时间轴 / 表格」轻切换按钮，确保复杂排障零信息损失。
 */

import { computed, onMounted, ref, watch } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { ensureArray } from '@/core/utils/safeArray'
import { pageProcTaskLogApi, type FlowTaskLogItem } from '@/api/flow/inst'
import {
  buildFlowLogSummary,
  classifyLogNodeVariant,
  formatLogTooltip,
  getAvatarInitial,
  normalizeLogSuggest,
  sortLogsChronologically,
  type TimelineNodeVariant
} from '../utils/flowLogPure'

type LogViewMode = 'timeline' | 'table'

const props = withDefaults(
  defineProps<{
    procInstId?: number | string | null
  }>(),
  {
    procInstId: undefined
  }
)

const loading = ref(false)
const list = ref<FlowTaskLogItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const viewMode = ref<LogViewMode>('timeline')
/** 缓存第 1 页首条流程日志，确保翻至第 2+ 页时流转概要发起人与总耗时起点不跳变 */
const firstPageAnchorLog = ref<FlowTaskLogItem | null>(null)

interface TimelineViewItem {
  key: string
  raw: FlowTaskLogItem
  variant: TimelineNodeVariant
  actName: string
  statusText: string
  userName: string
  avatarInitial: string
  dealTime: string
  tooltipText: string
  suggestText: string | null
}

const sortedLogs = computed<FlowTaskLogItem[]>(() => sortLogsChronologically(list.value))

const timelineItems = computed<TimelineViewItem[]>(() =>
  sortedLogs.value.map((item, idx) => {
    const variant = classifyLogNodeVariant(item)
    const actionName = String(item.actionName ?? '').trim()
    const statusText =
      actionName ||
      (variant === 'pending'
        ? '待办理'
        : variant === 'returned'
          ? '已退回'
          : variant === 'recalled'
            ? '已撤回'
            : '已完成')
    const dealTime =
      String(item.dealTime ?? '').trim() || String(item.createTime ?? '').trim() || '—'
    return {
      key: String(item.id ?? item.taskId ?? `log-${idx}`),
      raw: item,
      variant,
      actName: String(item.actName ?? '').trim() || '审批节点',
      statusText,
      userName: String(item.dealUserName ?? '').trim() || '系统',
      avatarInitial: getAvatarInitial(item.dealUserName),
      dealTime,
      tooltipText: formatLogTooltip(item),
      suggestText: normalizeLogSuggest(item.suggest)
    }
  })
)

const summary = computed(() =>
  buildFlowLogSummary(sortedLogs.value, pageNo.value > 1 ? firstPageAnchorLog.value : null)
)
const showPagination = computed(() => total.value > pageSize.value)

async function loadData(): Promise<void> {
  const pid = props.procInstId
  if (pid === undefined || pid === null || String(pid).trim() === '' || Number(pid) <= 0) {
    list.value = []
    total.value = 0
    firstPageAnchorLog.value = null
    return
  }

  loading.value = true
  try {
    const res = await pageProcTaskLogApi({
      procInstId: pid,
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    const rows = ensureArray<FlowTaskLogItem>(res?.list)
    list.value = rows
    total.value = res?.total ?? 0
    if (pageNo.value === 1) {
      firstPageAnchorLog.value = sortLogsChronologically(rows)[0] ?? null
    }
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handlePageChange(nextPage: number): void {
  pageNo.value = nextPage
  loadData()
}

function handleSizeChange(nextSize: number): void {
  pageSize.value = nextSize
  pageNo.value = 1
  loadData()
}

watch(
  () => props.procInstId,
  () => {
    pageNo.value = 1
    firstPageAnchorLog.value = null
    loadData()
  }
)

onMounted(() => {
  loadData()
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
                :content="item.tooltipText"
                :disabled="!item.tooltipText"
                placement="top-start"
              >
                <div class="timeline-row-meta" :title="item.tooltipText || undefined">
                  <span class="operator-avatar" aria-hidden="true">{{ item.avatarInitial }}</span>
                  <span class="operator-name">{{ item.userName }}</span>
                  <span class="meta-dot" aria-hidden="true">·</span>
                  <time class="deal-time oa-num">{{ item.dealTime }}</time>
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
      @pagination-change="loadData"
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
