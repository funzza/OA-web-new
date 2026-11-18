<template>
  <el-drawer
    :model-value="visible"
    title="方案详情"
    size="720px"
    append-to-body
    :destroy-on-close="true"
    @update:model-value="handleVisibleChange"
  >
    <div v-loading="loading" class="personal-scheme-detail">
      <!-- 详情读取失败（可重试；普通读失败态，旧 :4-6/:423-428） -->
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
        <el-button size="small" @click="loadDetail">重试</el-button>
      </el-alert>

      <template v-else-if="scheme">
        <!-- 基本信息（旧 :11-33） -->
        <el-descriptions title="基本信息" :column="2" border size="small">
          <el-descriptions-item label="方案名称">{{ scheme.name }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="schemeStatusType(scheme.status)" size="small">
              {{ schemeStatusLabel(scheme.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="当前版本">v{{ scheme.version }}</el-descriptions-item>
          <el-descriptions-item label="启用版本">
            <span v-if="scheme.activeVersion">v{{ scheme.activeVersion }}</span>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="草稿版本">
            <span v-if="scheme.currentDraftVersion">v{{ scheme.currentDraftVersion }}</span>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="生效周期">
            <span
              v-if="scheme.effectiveFromPeriod && formatPeriodLabel(scheme.effectiveFromPeriod)"
              >{{ formatPeriodLabel(scheme.effectiveFromPeriod) }}</span
            >
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="关联人数">
            <span>{{ scheme.associatedCount || 0 }} 人</span>
            <div class="count-period-hint">
              按所选考核周期
              {{ formatPeriodLabel(period) }} 当期生效统计；未来才生效的配置可能不计入
            </div>
          </el-descriptions-item>
        </el-descriptions>

        <!-- 历史版本选择器（旧 :35-43；LI-134：readOnlyVersion prop 恒 null，
             移除后与 !null 等效恒显，行为保持） -->
        <div class="version-selector">
          <span>查看版本：</span>
          <el-select
            v-model="viewVersionModel"
            class="version-select"
            size="small"
            @change="handleVersionChange"
          >
            <el-option label="当前版本" :value="0"></el-option>
            <el-option
              v-for="v in availableVersions"
              :key="v"
              :label="'v' + v"
              :value="v"
            ></el-option>
          </el-select>
          <el-tag v-if="isHistoricalVersion" type="info" size="small" class="history-tag">
            历史版本（只读）
          </el-tag>
        </div>

        <!-- 分数区间配置（旧 :45-56） -->
        <h4 class="section-title">分数区间配置</h4>
        <el-table :data="scheme.items || []" border size="small">
          <el-table-column label="分数区间" width="120">
            <template #default="{ row }">{{ row.minInclusive }}-{{ row.maxInclusive }}</template>
          </el-table-column>
          <el-table-column prop="grade" label="等级" width="100"></el-table-column>
          <el-table-column prop="coefficient" label="系数" width="100"></el-table-column>
          <el-table-column prop="description" label="说明"></el-table-column>
          <el-table-column prop="sort" label="排序" width="60"></el-table-column>
        </el-table>
        <p class="interval-legend">{{ PERSONAL_SCHEME_INTERVAL_LEGEND }}</p>

        <!-- 关联员工（成员投影 + 逐人转移，旧 :58-125 → MemberPanel） -->
        <PersonalSchemeMemberPanel
          :scheme-id="props.schemeId"
          :scheme-name="scheme.name"
          :period="period"
          :is-historical-version="isHistoricalVersion"
          @refresh="emitRefresh"
        />

        <!-- 生命周期历史（旧 :127-143） -->
        <template v-if="lifecycleHistory.length > 0">
          <h4 class="section-title">生命周期历史</h4>
          <el-timeline>
            <el-timeline-item
              v-for="(entry, index) in lifecycleHistory"
              :key="isPresentValue(entry.sequenceNo) ? entry.sequenceNo : index"
              :type="lifecycleTagType(entry.command)"
              :timestamp="formatDateTime(entry.createdAtUtc)"
              placement="top"
            >
              <strong>{{ lifecycleCommandLabel(entry.command) }}</strong>
              <span v-if="entry.targetVersion"> → v{{ entry.targetVersion }}</span>
              <span v-if="entry.effectiveFromPeriod" class="lifecycle-meta">
                | {{ formatPeriodLabel(entry.effectiveFromPeriod) }}
              </span>
            </el-timeline-item>
          </el-timeline>
        </template>

        <!-- 操作按钮（旧 :145-153） -->
        <div v-if="canWrite && !isHistoricalVersion" class="detail-actions">
          <el-button v-if="scheme.status === 'DRAFT'" type="primary" size="small" @click="emitEdit">
            编辑
          </el-button>
          <el-button
            v-if="scheme.status === 'DISABLED'"
            type="primary"
            size="small"
            @click="emitEdit"
          >
            编辑新版本
          </el-button>
          <el-button size="small" @click="emitCopy">复制为新方案</el-button>
          <el-button
            v-if="scheme.status === 'DRAFT'"
            type="primary"
            plain
            size="small"
            @click="emitLifecycle('enable')"
          >
            启用
          </el-button>
          <el-button
            v-if="scheme.status === 'ENABLED'"
            type="danger"
            plain
            size="small"
            @click="emitLifecycle('disable')"
          >
            停用
          </el-button>
          <el-button
            v-if="scheme.status === 'DRAFT'"
            type="danger"
            size="small"
            @click="emitLifecycle('delete')"
          >
            删除草稿
          </el-button>
        </div>

        <!-- 已停用方案的引导提示（旧 :154-163） -->
        <el-alert
          v-if="canWrite && scheme.status === 'DISABLED'"
          title="已停用方案"
          type="info"
          :closable="false"
          show-icon
          class="disabled-hint"
        >
          <p>
            该方案当前已停用。如需重新启用，请先「编辑新版本」保存新的草稿，再对草稿执行「启用」。
          </p>
        </el-alert>
      </template>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
/**
 * 个人考核系数方案详情抽屉（T-0038 G1 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemeDetail.vue`（只读
 * 参照基准 commit 76d3468，633 行）与旧 PersonalSchemes.vue:155-173 的
 * el-drawer 外壳合并改写：旧结构为 view 持抽屉 + destroy-on-close 重建详情
 * 子组件；本组件把外壳并入后改为「打开时重置状态再加载」，行为等价。
 * 关联员工与转移拆入 PersonalSchemeMemberPanel.vue。
 *
 * 行为要点（逐条对照旧文件）：
 * - 详情读取 GET /schemes/personal/{schemeId}，携带 periodType/periodKey；
 *   viewVersion 非空时附加 query.version 读取不可变历史版本（旧 :414-429）。
 * - isHistoricalVersion 恒以 viewVersion !== null 判定（旧 :365-371 注释：
 *   GET ?version=N 的响应 version 即 N，与 scheme.version 比较必假阳性）。
 * - 版本选择器数据源：activeVersion + currentDraftVersion +
 *   lifecycleHistory[].targetVersion 去重后倒序（旧 :372-383）。
 * - 操作按钮（canWrite 且非历史版本）：DRAFT → 编辑/启用/删除草稿；
 *   DISABLED → 编辑新版本；ENABLED → 停用；任意可写态 → 复制为新方案
 *   （旧 :146-152）。生命周期命令原样上抛由列表页统一弹窗提交。
 * - 普通读失败：全局拦截器已提示一次，页面仅保留可重试的通用失败态
 *   （旧 :423-428）。
 */
import { computed, ref, watch } from 'vue'
import { getPersonalScheme } from '@/api/performance-v2-settings'
import type {
  PeriodRef,
  SchemeDetailQuery,
  SchemeLifecycleEntry,
  SchemeRecord
} from '@/api/performance-v2-settings'
import {
  collectAvailableVersions,
  formatPeriodLabel,
  lifecycleCommandLabel,
  lifecycleTagType,
  schemeStatusLabel,
  schemeStatusType
} from '../../composables/usePersonalSchemes'
import type { SchemeLifecycleAction } from '../../composables/usePersonalSchemes'
import { PERSONAL_SCHEME_INTERVAL_LEGEND } from '../../models/scheme-editor-layout'
import { isPresentValue, pickNonEmptyId } from '../../models/valueGuards'
import PersonalSchemeMemberPanel from './PersonalSchemeMemberPanel.vue'

const props = defineProps<{
  /** 抽屉可见性（v-model:visible） */
  visible: boolean
  /** 方案根 id（列表行 schemeId；旧 PersonalSchemes.vue:163 传入） */
  schemeId: string | number | null
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
  /** 写权限（perf:scheme:save + 选中周期可写；控制操作按钮组） */
  canWrite: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  /** 成员变化后的列表人数刷新（旧 detail $emit('refresh') → loadSchemes） */
  (e: 'refresh'): void
  (e: 'edit', schemeId: string | number): void
  (e: 'copy', schemeId: string | number): void
  (e: 'lifecycle', payload: { action: SchemeLifecycleAction; record: SchemeRecord }): void
}>()

const loading = ref(false)
const error = ref<string | null>(null)
const scheme = ref<SchemeRecord | null>(null)
/** null = 当前版本；数字 = 不可变历史版本（旧 data.viewVersion） */
const viewVersion = ref<number | null>(null)
/**
 * 版本选择器绑定模型（Element Plus 适配）：EP 的 el-option 不接受 null 值，
 * 以哨兵 0 承接「当前版本」，与旧 Element UI :value="null" 等价。
 */
const viewVersionModel = computed({
  get: function () {
    return viewVersion.value ?? 0
  },
  set: function (value: number | null) {
    viewVersion.value = !value ? null : value
  }
})

/** 打开抽屉时重置状态并加载（等价旧 destroy-on-close 重建子组件的 created） */
watch(
  () => props.visible,
  function (visible) {
    if (visible) {
      viewVersion.value = null
      scheme.value = null
      error.value = null
      loadDetail()
    }
  }
)

/** 显式选择的历史版本一律只读（旧 :365-371） */
const isHistoricalVersion = computed(() => viewVersion.value !== null)

/** 可查看版本集合（旧 :372-383） */
const availableVersions = computed<number[]>(() => collectAvailableVersions(scheme.value))

/** 生命周期历史（SchemeRecord 透传字段，缺失按空数组） */
const lifecycleHistory = computed<SchemeLifecycleEntry[]>(function () {
  return scheme.value?.lifecycleHistory || []
})

/** 单调请求序号，防止上一会话或上一版本的慢响应覆盖当前抽屉 */
let loadSeq = 0

/** 详情读取（旧 :414-429）：periodType/periodKey 必带，历史版本附加 version */
function loadDetail(): void {
  if (!isPresentValue(props.schemeId)) return
  const seq = ++loadSeq
  loading.value = true
  error.value = null
  const params: SchemeDetailQuery = {
    periodType: props.period.periodType,
    periodKey: props.period.periodKey
  }
  if (viewVersion.value !== null) params.version = viewVersion.value
  getPersonalScheme(props.schemeId, params).then(
    function (data) {
      if (seq !== loadSeq) return
      scheme.value = data
      loading.value = false
    },
    function () {
      if (seq !== loadSeq) return
      loading.value = false
      // 普通读：全局拦截器已展示后端 message；页面仅保留通用失败态（旧 :423-428）
      error.value = '方案详情加载失败，请重试'
    }
  )
}

/** 版本切换即重读（旧 :589 handleVersionChange） */
function handleVersionChange(): void {
  loadDetail()
}

/** 行/详情的根 id（后端 PerformanceV2SchemeResource.java:19 schemeId） */
function recordSchemeId(record: SchemeRecord): string | number {
  return pickNonEmptyId(record.schemeId, record.id) ?? ''
}

function emitEdit(): void {
  if (scheme.value) emit('edit', recordSchemeId(scheme.value))
}

function emitCopy(): void {
  if (scheme.value) emit('copy', recordSchemeId(scheme.value))
}

function emitLifecycle(action: SchemeLifecycleAction): void {
  if (scheme.value) emit('lifecycle', { action, record: scheme.value })
}

function emitRefresh(): void {
  emit('refresh')
}

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/** UTC → 上海时区本地文案（旧 :608-611，解析失败原样返回） */
function formatDateTime(utcString?: string | null): string {
  if (!utcString) return ''
  try {
    return new Date(utcString).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  } catch {
    return utcString
  }
}
</script>

<style scoped>
.personal-scheme-detail {
  padding: 8px 16px;
}

.version-selector {
  margin-top: 16px;
  display: flex;
  align-items: center;
}

.version-select {
  width: 120px;
}

.history-tag {
  margin-left: 8px;
}

.section-title {
  margin-top: 16px;
}

.count-period-hint {
  color: var(--muted);
  font-size: var(--font-size-mini);
  margin-top: 4px;
}

.interval-legend {
  margin: 8px 0 0;
  color: var(--perf-muted-title);
  font-size: var(--font-size-mini);
  line-height: 1.6;
}

.lifecycle-meta {
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.detail-actions {
  margin-top: 24px;
  display: flex;
  gap: 8px;
}

.disabled-hint {
  margin-top: 16px;
}

.disabled-hint p {
  margin: 4px 0;
}
</style>
