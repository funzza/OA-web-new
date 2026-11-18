<template>
  <el-card class="form-section" shadow="never">
    <template #header><strong>生效与版本</strong></template>
    <!-- 生效与版本四字段（旧 :419-428） -->
    <el-descriptions :column="2" size="small" border>
      <el-descriptions-item label="当前版本">{{ versionText }}</el-descriptions-item>
      <el-descriptions-item label="配置状态">
        <el-tag :type="readinessView.type" size="small">{{ readinessView.label }}</el-tag>
      </el-descriptions-item>
      <el-descriptions-item label="下一生效周期">{{
        nextEffectivePeriod || '-'
      }}</el-descriptions-item>
      <el-descriptions-item label="已冻结周期">{{ snapshotPeriod || '无' }}</el-descriptions-item>
    </el-descriptions>
  </el-card>
</template>

<script setup lang="ts">
/**
 * 员工考核配置编辑器——生效与版本卡（T-0038 G5 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :417-429 的"生效与版本"卡片等价改写（只读参照 76d3468 基准）：当前
 * 版本 / 配置状态（parseReadiness）/ 下一生效周期（'-' 兜底）/ 已冻结
 * 周期（'无' 兜底）。就绪状态解析复用模型层 parseReadiness；聚合中未被
 * 类型收窄的字段在本组件做宽松读取。
 */
import { computed } from 'vue'
import { parseReadiness } from '../../../models/employee-config-display'
import { isPresentValue } from '../../../models/valueGuards'

/** 版本卡所需的详情聚合强类型视图 */
interface VersionConfigView {
  version?: number | null
  readiness?: string | null
  nextEffectivePeriod?: string | null
  snapshotPeriod?: string | null
}

const props = defineProps<{
  /** 员工配置聚合详情（旧 config；可为 null） */
  config: VersionConfigView | null
}>()

/** 聚合字符串字段读取（null/空串一律视为未提供） */
function readString(value: string | null | undefined): string | null {
  return value != null && value !== '' ? value : null
}

const versionText = computed(() =>
  isPresentValue(props.config?.version) ? String(props.config.version) : ''
)
const readinessView = computed(() => parseReadiness(props.config ? props.config.readiness : null))
const nextEffectivePeriod = computed(() =>
  props.config ? readString(props.config.nextEffectivePeriod) : null
)
const snapshotPeriod = computed(() =>
  props.config ? readString(props.config.snapshotPeriod) : null
)
</script>

<style scoped>
.form-section {
  margin-bottom: 20px;
}
</style>
