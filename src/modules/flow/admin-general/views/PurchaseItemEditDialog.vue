<template>
  <!--
    采购明细新增/修改弹窗（任务卡 T-0050）
    对照旧前端 PurchaseApply.vue:151-177,329-357（弹窗字段与校验规则）
  -->
  <el-dialog
    :model-value="visible"
    :title="isEdit ? '修改采购物品' : '新增采购物品'"
    width="520px"
    destroy-on-close
    class="purchase-item-dialog"
    @update:model-value="(val: boolean) => !val && closeDialog()"
  >
    <el-form label-width="90px" class="item-form">
      <el-form-item label="拟采购物品：" required>
        <el-input v-model="form.purchaseName" maxlength="30" placeholder="拟采购物品" />
      </el-form-item>
      <el-form-item label="单价：">
        <el-input v-model="form.price" maxlength="30" placeholder="单价" />
      </el-form-item>
      <el-form-item label="数量：" required>
        <el-input-number
          :model-value="toNumberOrNull(form.num)"
          class="full-width"
          controls-position="right"
          placeholder="数量"
          @update:model-value="writeNumValue"
        />
      </el-form-item>
      <el-form-item label="金额：" required>
        <el-input-number
          :model-value="toNumberOrNull(form.account)"
          class="full-width"
          controls-position="right"
          placeholder="金额"
          @update:model-value="writeAccountValue"
        />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="closeDialog">取消</el-button>
      <el-button type="primary" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 采购明细新增/修改弹窗（任务卡 T-0050）
 * 对照旧前端 PurchaseApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - :151-177 弹窗字段（purchaseName/price 文本域，num/account 数字域）
 * - :329-357 校验规则：purchaseName required|max_length(30)、price max_length(30)、
 *   num/account required|is_positive（规则与模板 maxLength=50 不一致，按旧规则 30 实现，已登记）
 * - :507-517 确定时校验不过 preventDefault 并 warning（新实现由父级统一校验并保持弹窗打开）
 * 本组件只负责承载输入与上报，校验收敛在 toolPurchasePure.validatePurchaseItemAddForm。
 */
import { computed, reactive, watch } from 'vue'
import type { PurchaseItem } from '@/api/flow/admin-general'
import type { PurchaseItemAddForm } from '../composables/toolPurchasePure'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 编辑态传入待修改行，null 为新增态（旧 onEdit :553-560 回填） */
    row?: PurchaseItem | null
  }>(),
  {
    row: null
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', values: PurchaseItemAddForm): void
  (e: 'cancel'): void
}>()

const isEdit = computed(() => props.row !== null && props.row !== undefined)

const form = reactive<PurchaseItemAddForm>({
  purchaseName: '',
  price: '',
  num: '',
  account: ''
})

/**
 * el-input-number 仅接受 Number | Null（element-plus input-number.d.ts:35）：
 * 表单态保持字符串（复刻旧输入框提交口径），展示时转数字、清空回写空串
 */
function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

function writeNumValue(val: number | null | undefined) {
  form.num = val === null || val === undefined ? '' : String(val)
}

function writeAccountValue(val: number | null | undefined) {
  form.account = val === null || val === undefined ? '' : String(val)
}

function fillForm(row: PurchaseItem | null) {
  if (row) {
    form.purchaseName = row.purchaseName ?? ''
    form.price = row.price === undefined || row.price === null ? '' : String(row.price)
    form.num = row.num ?? ''
    form.account = row.account ?? ''
  } else {
    form.purchaseName = ''
    form.price = ''
    form.num = ''
    form.account = ''
  }
}

function handleConfirm() {
  emit('confirm', { ...form })
}

function closeDialog() {
  emit('update:visible', false)
  emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (val) fillForm(props.row ?? null)
  },
  // immediate：兼容以可见态直接挂载时回填编辑行
  { immediate: true }
)
</script>

<style scoped lang="scss">
.item-form {
  .full-width {
    width: 100%;
  }
}
</style>
