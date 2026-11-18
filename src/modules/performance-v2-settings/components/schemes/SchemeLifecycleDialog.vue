<template>
  <el-dialog
    :model-value="visible"
    :title="dialogTitle"
    width="480px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="handleVisibleChange"
    @closed="resetForm"
  >
    <p class="lifecycle-message">{{ dialogMessage }}</p>
    <p v-if="periodLabel" class="lifecycle-period">考核周期：{{ periodLabel }}</p>
    <div v-if="needReason" class="lifecycle-field">
      <el-input
        v-model="reason"
        type="textarea"
        placeholder="请输入操作原因（必填）"
        :rows="3"
      ></el-input>
    </div>
    <div v-if="needConfirm" class="lifecycle-field">
      <el-checkbox v-model="confirmed">我确认要启用此方案</el-checkbox>
    </div>
    <template #footer>
      <el-button @click="handleVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleConfirmClick">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 方案生命周期确认弹窗（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/schemes/PersonalSchemes.vue` :184-207 的
 * 生命周期确认弹窗模板与 :431-478 的弹窗态（lifecycleModal）拆出（只读
 * 参照 76d3468 基准），供个人/部门方案页共用（旧两页各持一份同构 modal
 * 状态与模板）。文案逐字承接旧实现：
 * - 启用：勾选确认（needConfirm），无需原因；
 * - 停用/删除：原因必填（needReason）。
 *
 * 交互（旧 confirmLifecycle :479-491 的前端段）：原因必填为空提示
 * "请输入操作原因"；启用未勾选提示"请勾选确认"；校验通过才 emit
 * confirm（reason 已 trim）并进入提交中（确定按钮 loading），提交终态由
 * useSchemeLifecycle 经模板 ref 调 endSubmit 复位（成功/分流关闭弹窗时
 * loading 随关闭复位，普通错误保持弹窗以便同幂等键重试）。
 *
 * 差异说明：periodLabel 为任务卡指定的展示 prop，非空时弹窗内显示一行
 * 周期辅助信息（不改变任何提交行为；旧弹窗无此行，见核对表差异汇总）。
 */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { SchemeLifecycleAction } from '../../composables/useSchemeLifecycle'

const props = defineProps<{
  /** 弹窗可见性（v-model:visible） */
  visible: boolean
  /** 生命周期动作：enable=勾选确认；disable/delete=原因必填 */
  action: SchemeLifecycleAction | null
  /** 方案名（嵌入确认文案） */
  schemeName: string
  /** 周期展示文案（非空时显示周期辅助行） */
  periodLabel?: string
}>()

const emit = defineEmits<{
  /** visible 同步（v-model:visible；取消按钮与右上角关闭同走此事件） */
  (e: 'update:visible', value: boolean): void
  /** 校验通过后的确认事件（reason 已 trim，confirmed 为勾选状态） */
  (e: 'confirm', payload: { reason: string; confirmed: boolean }): void
}>()

/** 操作原因（仅停用/删除时渲染） */
const reason = ref('')
/** 启用勾选确认（仅启用时渲染） */
const confirmed = ref(false)
/** 提交中（emit confirm 后置位；endSubmit/关闭复位） */
const submitting = ref(false)

const needReason = computed(() => props.action === 'disable' || props.action === 'delete')
const needConfirm = computed(() => props.action === 'enable')

const dialogTitle = computed(() => {
  if (props.action === 'enable') return '启用方案'
  if (props.action === 'disable') return '停用方案'
  if (props.action === 'delete') return '删除方案'
  return ''
})

const dialogMessage = computed(() => {
  const name = props.schemeName
  if (props.action === 'enable') {
    return '确定要启用方案「' + name + '」吗？启用后将在生效周期开始使用。'
  }
  if (props.action === 'disable') {
    return '确定要停用方案「' + name + '」吗？停用后关联员工将不再使用此方案。'
  }
  if (props.action === 'delete') {
    return (
      '确定要删除方案「' +
      name +
      '」的草稿吗？此操作不可恢复。' +
      '只有还没关联员工、也还没被考核期使用的草稿可以删除。'
    )
  }
  return ''
})

function handleVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

/** 弹窗关闭动画结束后的表单复位 */
function resetForm(): void {
  reason.value = ''
  confirmed.value = false
  submitting.value = false
}

/** 确定按钮：前端校验通过后 emit confirm 并进入提交中（旧 :484-492） */
function handleConfirmClick(): void {
  if (needReason.value && !reason.value.trim()) {
    ElMessage.warning('请输入操作原因')
    return
  }
  if (needConfirm.value && !confirmed.value) {
    ElMessage.warning('请勾选确认')
    return
  }
  submitting.value = true
  emit('confirm', { reason: reason.value.trim(), confirmed: confirmed.value })
}

/** 提交终态复位（供 useSchemeLifecycle 经模板 ref 调用） */
function endSubmit(): void {
  submitting.value = false
}

defineExpose({ endSubmit })
</script>

<style scoped>
.lifecycle-message {
  margin: 0;
}

.lifecycle-period {
  margin: 8px 0 0 0;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.lifecycle-field {
  margin-top: 12px;
}
</style>
