<script setup lang="ts">
/**
 * 证件费用登记编辑弹窗（T-0028，/licencemanage/expense）
 * 对照旧前端：src/views/licenceManage/Expense.vue:49-71（弹窗结构）、:191-214（onEdit/onEditOk）
 * 保存链路：POST /licence/cost/saveCost（年金额必填、折价比例可空默认可不填）
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 编辑的类别行 */
    cateInfo?: Record<string, unknown> | null
  }>(),
  { cateInfo: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved', payload: Record<string, unknown>): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 年金额（旧 currentPrice，空串时禁用确定） */
const currentPrice = ref<number | string>('')
/** 折价比例（旧 currentDiscount，placeholder 提示默认可不填） */
const currentDiscount = ref<number | string>('')

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      currentPrice.value = ''
      currentDiscount.value = ''
    }
  },
  { immediate: true }
)

/** 确定（旧 onEditOk：年金额必填 → saveCost） */
function handleConfirm() {
  if (currentPrice.value === '') {
    ElMessage.warning({ message: '请正确输入金额 ！', duration: 1500 })
    return
  }
  emit('saved', {
    ...(props.cateInfo ?? {}),
    price: currentPrice.value,
    discount: currentDiscount.value
  })
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="编辑费用信息"
    width="640px"
    :append-to-body="false"
    @confirm="handleConfirm"
  >
    <div class="dialog-subtitle">{{ cateInfo?.cateName }}</div>
    <el-form label-width="100px">
      <el-form-item label="年金额：">
        <el-input v-model="currentPrice" placeholder="请输入年金额" />
      </el-form-item>
      <el-form-item label="折价比例：">
        <el-input v-model="currentDiscount" placeholder="默认为0.9，可不填" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.dialog-subtitle {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
