<script setup lang="ts">
/**
 * 个人收件确认取出弹窗（T-0026，个人收件页）
 * 对照旧前端：src/views/adminitstrator/MyReceive.vue:143-162,358-384
 * 字段：付费模式、费用归属（到付件请填写，payType==1 时显示）、备注
 * （旧标签为「备注（请填写寄件方地址(项目/分公司/人员姓名等)）」）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { clientSignParcelApi, type ParcelReceiveItem } from '@/api/administrator'
import {
  buildClientSignPayload,
  createMyReceiveSignForm,
  normalizePayType,
  validateClientSignForm
} from '../composables/administratorPure'
import { PAY_TYPE_OPTIONS, type MyReceiveSignFormModel } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待签收的行数据（个人收件待领取行，ParcelReceiveVo 契约） */
    row?: ParcelReceiveItem | null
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

const dialogTitle = '确认取件'

/** 表单模型 */
const form = reactive<MyReceiveSignFormModel>(createMyReceiveSignForm())

/** 提交中（按钮 loading） */
const submitting = ref(false)

/** 「费用归属」显隐：到付件（payType==1）时显示（对齐旧 MyReceive.vue:152） */
const showPayer = computed(() => form.payType === 1 || form.payType === '1')

/** 打开时按行回填 seqId（对齐旧 MyReceive.vue:358-362 的 receiveSubmit） */
watch(
  () => [props.modelValue, props.row],
  () => {
    if (!props.modelValue) return
    // 铁律⑤：先经全量重置工厂清空全部字段，再按行回填，杜绝残留上一记录的付费模式/备注
    Object.assign(form, createMyReceiveSignForm())
    const row = props.row
    if (row) {
      form.seqId = row.parcelId ?? null
      form.expressNumber = row.expressNumber ?? ''
      form.payType = normalizePayType(row.payType)
      form.payer = row.payer ?? ''
      form.remark = row.remark ?? ''
    }
  },
  { immediate: true }
)

/**
 * 提交：付费模式必填校验 → 二次确认 → client/sign → 成功后才关窗并刷新
 * 确认文案逐字对齐旧 MyReceive.vue:375
 */
async function handleSubmit() {
  const check = validateClientSignForm(form)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  try {
    await ElMessageBox.confirm('您确认该件包裹已取出吗？', '提示', {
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
    await clientSignParcelApi(buildClientSignPayload(form))
    ElMessage.success('取出成功')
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
    width="620px"
    :confirm-loading="submitting"
    @confirm="handleSubmit"
  >
    <el-form :model="form" label-width="300px">
      <el-form-item label="付费模式：" required>
        <el-select v-model="form.payType" placeholder="寄付/到付..." class="full-width">
          <el-option
            v-for="item in PAY_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="showPayer" label="费用归属(到付件请填写)：">
        <el-input v-model.trim="form.payer" placeholder="请输入费用归属" maxlength="50" />
      </el-form-item>
      <el-form-item label="备注（请填写寄件方地址(项目/分公司/人员姓名等)）：">
        <el-input v-model.trim="form.remark" placeholder="请输入备注" maxlength="200" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.full-width {
  width: 100%;
}
</style>
