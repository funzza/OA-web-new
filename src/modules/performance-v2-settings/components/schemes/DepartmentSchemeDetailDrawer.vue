<template>
  <el-drawer
    :model-value="visible"
    title="方案详情"
    size="720px"
    append-to-body
    :destroy-on-close="true"
    @update:model-value="handleVisibleChange"
  >
    <div v-loading="loading" class="department-scheme-detail">
      <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon>
        <el-button size="small" @click="loadDetail">重试</el-button>
      </el-alert>

      <template v-else-if="scheme">
        <el-descriptions title="基本信息" :column="2" border size="small">
          <el-descriptions-item label="方案名称">{{ scheme.name }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(scheme.status)" size="small">
              {{ getStatusLabel(scheme.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="当前版本">v{{ scheme.version }}</el-descriptions-item>
          <el-descriptions-item label="根版本">{{
            isPresentValue(scheme.rootVersion) ? scheme.rootVersion : '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="连续月阈值">{{
            isPresentValue(scheme.threshold) ? `${scheme.threshold} 个月` : '-'
          }}</el-descriptions-item>
          <el-descriptions-item label="关联部门"
            >{{ scheme.associatedCount || 0 }} 个</el-descriptions-item
          >
          <el-descriptions-item label="生效周期">
            <span
              v-if="scheme.effectiveFromPeriod && formatPeriodLabel(scheme.effectiveFromPeriod)"
            >
              {{ formatPeriodLabel(scheme.effectiveFromPeriod) }}
            </span>
            <span v-else>-</span>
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
            @change="loadDetail"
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

        <h4 class="section-title">等级配置</h4>
        <el-table :data="scheme.levels || []" border size="small">
          <el-table-column prop="code" label="编码" width="100"></el-table-column>
          <el-table-column prop="name" label="等级名称" width="120"></el-table-column>
          <el-table-column prop="coefficient" label="系数" width="100"></el-table-column>
          <el-table-column prop="category" label="语义类别" width="100">
            <template #default="scope">
              <el-tag :type="getCategoryType(scope.row.category)" size="small">
                {{ getCategoryLabel(scope.row.category) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="description" label="描述"></el-table-column>
          <el-table-column prop="sort" label="排序" width="60"></el-table-column>
        </el-table>

        <div v-if="hasNeutralLevel" class="neutral-note">
          <el-icon><info-filled /></el-icon>
          中性等级会重置连续链，但中性系数不必等于 1。
        </div>

        <template v-if="lifecycleHistory.length > 0">
          <h4 class="section-title">生命周期历史</h4>
          <el-timeline>
            <el-timeline-item
              v-for="(entry, idx) in lifecycleHistory"
              :key="isPresentValue(entry.sequenceNo) ? entry.sequenceNo : idx"
              :type="getLifecycleType(entry.command)"
              :timestamp="formatDateTime(entry.createdAtUtc)"
              placement="top"
            >
              <strong>{{ getLifecycleLabel(entry.command) }}</strong>
              <span v-if="entry.targetVersion"> → v{{ entry.targetVersion }}</span>
              <span v-if="entry.effectiveFromPeriod" class="lifecycle-meta">
                | {{ formatPeriodLabel(entry.effectiveFromPeriod) }}
              </span>
            </el-timeline-item>
          </el-timeline>
        </template>

        <div v-if="canWrite && !isHistoricalVersion" class="detail-actions">
          <el-button v-if="scheme.status === 'DRAFT'" type="primary" size="small" @click="emitEdit">
            编辑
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
      </template>
    </div>
  </el-drawer>
</template>

<script setup lang="ts">
/**
 * 部门考核系数方案详情抽屉（T-0038 G2 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/DepartmentSchemeDetail.vue`（只读
 * 参照基准 commit 76d3468，174 行）与旧 DepartmentSchemes.vue:144-156 的
 * el-drawer 外壳合并改写：旧结构为 view 持抽屉 + destroy-on-close 重建详情
 * 子组件；本组件把外壳并入后改为「打开时重置状态再加载」，行为等价。
 *
 * 行为要点（逐条对照旧文件）：
 * - 详情读取 GET /schemes/department/{schemeId}，携带 periodType/periodKey；
 *   viewVersion 非空时附加 query.version 读取不可变历史版本（旧 :118-133）。
 * - isHistoricalVersion 恒以 viewVersion !== null 判定（旧 :92-99 注释：
 *   GET ?version=N 的响应 version 即 N，与 scheme.version 比较必假阳性）。
 * - 版本选择器数据源：activeVersion + currentDraftVersion +
 *   lifecycleHistory[].targetVersion 去重后倒序（旧 :103-114）。
 * - 操作按钮（canWrite 且非历史版本）：DRAFT → 编辑/启用/删除草稿；
 *   ENABLED → 停用；任意可写态 → 复制为新方案（旧 :67-73）。部门侧无
 *   「编辑新版本」按钮——与个人方案新版的有意差异（旧部门页本无此按钮），
 *   详见核对表差异汇总。
 * - 普通读失败：全局拦截器已提示一次，页面仅保留可重试的通用失败态
 *   （旧 :127-132）。
 */
import { computed, ref, watch } from 'vue'
import { InfoFilled } from '@element-plus/icons-vue'
import { getDepartmentScheme } from '@/api/performance-v2-settings'
import type {
  PeriodRef,
  SchemeDetailQuery,
  SchemeLifecycleEntry,
  SchemeRecord
} from '@/api/performance-v2-settings'
import {
  formatPeriodLabel,
  getStatusLabel,
  getStatusType,
  recordSchemeId
} from '../../composables/useDepartmentSchemes'
import { isPresentValue } from '../../models/valueGuards'

const props = defineProps<{
  /** 抽屉可见性（v-model:visible） */
  visible: boolean
  /** 方案根 id（列表行 schemeId；旧 DepartmentSchemes.vue:293 传入） */
  schemeId: string | number | null
  /** 当前考核周期（periodType + periodKey） */
  period: PeriodRef
  /** 写权限（perf:scheme:save；控制操作按钮组） */
  canWrite: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'edit', schemeId: string | number): void
  (e: 'copy', schemeId: string | number): void
  (e: 'lifecycle', payload: { action: 'enable' | 'disable' | 'delete'; record: SchemeRecord }): void
}>()

const loading = ref(false)
const error = ref<string | null>(null)
const scheme = ref<SchemeRecord | null>(null)
/** null = 当前版本；数字 = 不可变历史版本（旧 data.viewVersion） */
const viewVersion = ref<number | null>(null)

/**
 * 版本选择器绑定模型（Element Plus 适配）：EP 的 el-option 不接受 null
 * 值（dev 类型校验警告且选中态匹配异常），以哨兵 0 承接「当前版本」，
 * 语义与旧 Element UI 的 :value="null" 等价，行为零改动。
 */
const viewVersionModel = computed({
  get: function () {
    return viewVersion.value ?? 0
  },
  set: function (value: number) {
    viewVersion.value = value === 0 ? null : value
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

/** 显式选择的历史版本一律只读（旧 :92-99） */
const isHistoricalVersion = computed(() => viewVersion.value !== null)

/** 等级配置中存在中性类别（旧 :100-102） */
const hasNeutralLevel = computed(() =>
  Boolean(
    scheme.value?.levels?.some(function (level) {
      return level.category === 'NEUTRAL'
    })
  )
)

/** 可查看版本集合：active + draft + 历史轨迹去重倒序（旧 :103-114） */
const availableVersions = computed<number[]>(function () {
  const versions: number[] = []
  if (!scheme.value) return []
  if (scheme.value.activeVersion) versions.push(scheme.value.activeVersion)
  if (scheme.value.currentDraftVersion) versions.push(scheme.value.currentDraftVersion)
  lifecycleHistory.value.forEach(function (entry) {
    if (entry.targetVersion && versions.indexOf(entry.targetVersion) === -1) {
      versions.push(entry.targetVersion)
    }
  })
  return versions.sort(function (a, b) {
    return b - a
  })
})

/** 生命周期历史（SchemeRecord 透传字段，缺失按空数组） */
const lifecycleHistory = computed<SchemeLifecycleEntry[]>(function () {
  return scheme.value?.lifecycleHistory || []
})

/** 单调请求序号，防止上一会话或上一版本的慢响应覆盖当前抽屉 */
let loadSeq = 0

/** 详情读取（旧 :118-133）：periodType/periodKey 必带，历史版本附加 version */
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
  getDepartmentScheme(props.schemeId, params).then(
    function (data) {
      if (seq !== loadSeq) return
      scheme.value = data
      loading.value = false
    },
    function () {
      if (seq !== loadSeq) return
      loading.value = false
      // 普通读：全局拦截器已展示后端 message；页面仅保留通用失败态
      error.value = '部门方案详情加载失败，请重试'
    }
  )
}

function emitEdit(): void {
  if (scheme.value) emit('edit', recordSchemeId(scheme.value))
}

function emitCopy(): void {
  if (scheme.value) emit('copy', recordSchemeId(scheme.value))
}

function emitLifecycle(action: 'enable' | 'disable' | 'delete'): void {
  if (scheme.value) emit('lifecycle', { action, record: scheme.value })
}

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/** 语义类别 → tag 类型（旧 :147-149；NEUTRAL 旧空串 = 默认主题色，即 primary） */
function getCategoryType(category?: string | null): 'success' | 'primary' | 'danger' | 'info' {
  const map: Record<string, 'success' | 'primary' | 'danger' | 'info'> = {
    REWARD: 'success',
    NEUTRAL: 'primary',
    PENALTY: 'danger'
  }
  return map[category || ''] || 'info'
}

/** 语义类别 → 中文（旧 :150-152） */
function getCategoryLabel(category?: string | null): string {
  const map: Record<string, string> = { REWARD: '奖励', NEUTRAL: '中性', PENALTY: '惩罚' }
  return map[category || ''] || category || ''
}

/** 生命周期命令 → timeline 类型（旧 :153-155） */
function getLifecycleType(command?: string | null): 'success' | 'primary' | 'danger' | 'info' {
  const map: Record<string, 'success' | 'primary' | 'danger' | 'info'> = {
    CREATE: 'success',
    UPDATE: 'primary',
    ENABLE: 'success',
    DISABLE: 'danger',
    DELETE: 'danger'
  }
  return map[command || ''] || 'info'
}

/** 生命周期命令 → 中文（旧 :156-158） */
function getLifecycleLabel(command?: string | null): string {
  const map: Record<string, string> = {
    CREATE: '创建',
    UPDATE: '更新',
    ENABLE: '启用',
    DISABLE: '停用',
    DELETE: '删除'
  }
  return map[command || ''] || command || ''
}

/** UTC → 上海时区本地文案（旧 :159-162，解析失败原样返回） */
function formatDateTime(utcString?: string | null): string {
  if (!utcString) return ''
  try {
    return new Date(utcString).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  } catch {
    return utcString
  }
}

// 供单测注入历史版本场景（jsdom 下 Element Plus 下拉交互不可用，
// 同 SchemeLifecycleDialog 的 defineExpose 先例）
defineExpose({ viewVersion, loadDetail })
</script>

<style scoped>
.department-scheme-detail {
  padding: 8px 16px;
}
.version-select {
  width: 120px;
  max-width: 100%;
}

.version-selector {
  margin-top: 16px;
  display: flex;
  align-items: center;
}

.history-tag {
  margin-left: 8px;
}

.section-title {
  margin-top: 16px;
}

.lifecycle-meta {
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.neutral-note {
  margin-top: 12px;
  color: var(--blue);
  font-size: var(--font-size-small, 13px);
  display: flex;
  align-items: center;
  gap: 4px;
}

.detail-actions {
  margin-top: 24px;
  display: flex;
  gap: 8px;
}
</style>
