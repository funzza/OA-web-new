<template>
  <div>
    <!-- ① 跨周期类型不符（旧 :42-63）：阻止提交，正文含固定引导与两个动作 -->
    <el-alert
      v-if="mismatch"
      data-test="period-type-mismatch-alert"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert period-mismatch-alert"
    >
      <template #title>
        <span>{{ mismatchTitle }}</span>
      </template>
      <div class="mismatch-body">
        <p class="mismatch-desc">
          为防止误将{{ servedTypeName }}配置覆盖或提交为{{
            targetTypeName
          }}目标配置，页面未将该跨类型内容预填到本期表单，并已阻止提交。员工已有配置保持安全不变。您可重新读取数据，或返回列表重新选择考核周期。
        </p>
        <div class="mismatch-actions">
          <el-button size="small" type="primary" @click="emit('reload')">重新读取</el-button>
          <el-button size="small" @click="emit('back')">返回选期</el-button>
        </div>
      </div>
    </el-alert>

    <!-- ② 配置不完整（旧 :65-76）：仅在非跨类型时显示 -->
    <el-alert
      v-if="!mismatch && missingText"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <template #title>
        <span>配置不完整：{{ missingText }}</span>
      </template>
    </el-alert>

    <!-- ③ 只读原因（旧 :78-86） -->
    <el-alert
      v-if="readOnly"
      :title="readOnlyReason"
      type="info"
      :closable="false"
      show-icon
      class="page-alert"
    />

    <!-- ④ 版本过期（旧 :88-98） -->
    <el-alert
      v-if="stale"
      title="数据已被他人更新，请刷新后重新操作"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="emit('reload')">刷新数据</el-button>
    </el-alert>

    <!-- ⑤ 保存结果未知（旧 :100-110） -->
    <el-alert
      v-if="unknown"
      title="上次保存结果未知，请勿重复提交。如确认未保存成功，可刷新后重试。"
      type="warning"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="emit('reload')">刷新数据</el-button>
    </el-alert>

    <!-- ⑥ 保存错误（旧 :112-121）：可关闭 -->
    <el-alert
      v-if="saveError"
      :title="saveError"
      type="error"
      closable
      show-icon
      class="page-alert"
      @close="emit('close-save-error')"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——六告警堆栈（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :42-121 的六个 el-alert 原样承接（只读参照 76d3468 基准）：
 * ①跨周期类型不符（阻止提交 + 重新读取/返回选期）②配置不完整（缺失项
 * 中文清单）③只读原因（info）④版本过期（error + 刷新数据）⑤保存结果
 * 未知（warning + 刷新数据）⑥保存错误（error 可关闭）。
 * 展示顺序与显隐条件与旧模板逐条一致；动作一律上抛事件由视图编排。
 * 跨类型 title/正文与缺失项文案由本组件依据原始聚合与周期计算（周期类型
 * 标签统一走模型 cycleTypeLabel，未知回落'-'——核对表差异 §3.4）。
 */
import { computed } from 'vue'
import { cycleTypeLabel, formatMissingRequirements } from '../../../models/employee-config-display'
import type { MissingRequirementItem } from '../../../models/employee-config-display'
import type { EditorRoutePeriod } from '../../../composables/useEmployeeConfigDetail'

/** 告警所需的详情聚合宽松视图（仅消费展示字段，其余字段透传不读） */
interface AlertConfigView {
  cycleType?: unknown
  version?: unknown
  missingRequirements?: unknown
}

const props = defineProps<{
  /** 跨周期类型不符（旧 periodTypeMismatch） */
  mismatch: boolean
  /** 详情聚合（旧 config；可为 null） */
  config: AlertConfigView | null
  /** 路由周期目标（旧 period） */
  period: EditorRoutePeriod | null
  /** ③是否只读展示（旧 isReadOnly） */
  readOnly: boolean
  /** ③只读原因文案 */
  readOnlyReason: string
  /** ④版本过期（旧 staleVersion） */
  stale: boolean
  /** ⑤保存结果未知（旧 unknownResult） */
  unknown: boolean
  /** ⑥保存错误文案（空/null 不显示） */
  saveError: string | null
}>()

const emit = defineEmits<{
  /** 重新读取 / 刷新数据（旧 reloadDetail） */
  (e: 'reload'): void
  /** 返回选期（旧 goBack） */
  (e: 'back'): void
  /** ⑥关闭（旧 saveError = null） */
  (e: 'close-save-error'): void
}>()

/** 周期类型中文名（统一走模型 cycleTypeLabel，未知回落'-'；核对表 §3.4） */
function cycleTypeNameOf(type: unknown): string {
  return cycleTypeLabel({ cycleType: type as string | null | undefined }) || '-'
}

const servedTypeName = computed(() => cycleTypeNameOf(props.config && props.config.cycleType))
const targetTypeName = computed(() => cycleTypeNameOf(props.period && props.period.periodType))

/** ①的 title（旧 :52：读到类型+版本与目标周期标签） */
const mismatchTitle = computed(() => {
  const period = props.period
  return (
    '读到的配置周期（' +
    servedTypeName.value +
    '，版本 ' +
    (props.config && props.config.version != null ? String(props.config.version) : '') +
    '）与当前目标（' +
    (cycleTypeLabel({ cycleType: period && (period.periodType as string | null) }) || '-') +
    ' ' +
    ((period && period.periodKey) || '') +
    '）不符'
  )
})

/** ②的缺失项文案（旧 :73-75 formatMissingRequirements；空串不显示该告警） */
const missingText = computed(() =>
  formatMissingRequirements(
    props.config ? (props.config.missingRequirements as MissingRequirementItem[] | null) : null
  )
)
</script>

<style scoped>
.page-alert {
  margin-bottom: 16px;
}

.period-mismatch-alert {
  margin-bottom: 16px;
}

.mismatch-desc {
  margin: 6px 0 10px;
  line-height: 1.5;
  color: var(--perf-muted-title);
}

.mismatch-actions {
  display: flex;
  gap: 8px;
}
</style>
