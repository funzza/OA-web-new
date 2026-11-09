<script setup lang="ts">
/**
 * 行政寄件核实弹窗（T-0026，行政寄件管理页）
 * 对照旧前端：src/views/adminitstrator/Express.vue:201-210,577-617
 * 旧版 onVerify 打开「确认寄出」弹窗填写费用归属，sendOk 经确认框后调 admin/verify；
 * 新实现保持同一交互：弹窗填费用归属 → 二次确认 → admin/verify {seqId, payer}
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { adminVerifyParcelApi } from '@/api/administrator'
import { buildVerifyPayload } from '../composables/administratorPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待核实的行数据 */
    row?: Record<string, unknown> | null
  }>(),
  {
    row: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const dialogTitle = '确认寄出'

/** 待核实的快递主键 */
const parcelId = ref<number | string>('')

/** 费用归属（打开时回填行原值，对齐旧 Express.vue:579-580） */
const payer = ref('')

/** 提交中（按钮 loading） */
const submitting = ref(false)

watch(
  () => [props.modelValue, props.row],
  () => {
    if (!props.modelValue) return
    const row = props.row
    parcelId.value = row ? ((row.parcelId as number | string) ?? '') : ''
    payer.value = row ? String(row.payer ?? '') : ''
  },
  { immediate: true }
)

/**
 * 提交：二次确认 → admin/verify → 成功后才关窗并刷新
 * 确认文案逐字对齐旧 Express.vue:608
 */
async function handleSubmit() {
  try {
    await ElMessageBox.confirm('您确认这条寄件信息嘛？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    // 用户取消确认
    return
  }
  submitting.value = true
  try {
    await adminVerifyParcelApi(buildVerifyPayload({ seqId: parcelId.value, payer: payer.value }))
    ElMessage.success('确认成功！')
    emit('saved')
    visible.value = false
  } catch {
    // 失败时保持弹窗打开，错误提示由 http 统一拦截器弹出
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="dialogTitle"
    width="520px"
    :confirm-loading="submitting"
    :append-to-body="false"
    @confirm="handleSubmit"
  >
    <el-form label-width="170px">
      <el-form-item label="费用归属(寄付件请填写)：">
        <el-input v-model.trim="payer" placeholder="请输入费用归属" maxlength="50" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
