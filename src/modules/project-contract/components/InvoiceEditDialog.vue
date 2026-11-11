<script setup lang="ts">
/**
 * 开票信息新增/修改弹窗（任务卡 T-0034）
 * 旧 InvoiceDetail.vue:15-133,417-466,723-763：
 * - 货物名称（必填）/发票代码（必填）/发票种类（必填）/开票金额/开票时间/开票单位（必填）/备注
 * - 保存时 invoiceDate 转时间戳、conbookId 取路由参数
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { addInvoiceApi, modInvoiceApi, type ConbookInvoiceItem } from '@/api/project/contract'
import type { DictOptionItem } from '../composables/useProjectContractPure'
import { buildInvoiceSavePayload } from '../composables/contractPayloadPure'
import { createInvoiceEditForm } from '../composables/contractQueryPure'
import { formatDateYmd, validateInvoiceForm } from '../composables/useProjectContractPure'
import type { InvoiceEditForm } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    row?: ConbookInvoiceItem | null
    conbookId?: string | number
    invoiceCateOptions: DictOptionItem[]
  }>(),
  { row: null, conbookId: '' }
)
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value)
})
const title = computed(() => (props.row?.invoiceId ? '修改开票信息' : '开票信息'))
const form = reactive<InvoiceEditForm>(createInvoiceEditForm())
const saving = ref(false)

function fillForm(row: ConbookInvoiceItem) {
  Object.assign(form, createInvoiceEditForm(), {
    invoiceId: String(row.invoiceId ?? ''),
    goodsDesc: String(row.goodsDesc ?? ''),
    invoiceCode: String(row.invoiceCode ?? ''),
    invoiceCate: String(row.invoiceCate ?? ''),
    invoiceAmount: String(row.invoiceAmount ?? ''),
    invoiceDate: formatDateYmd(row.invoiceDate),
    invoiceUnit: String(row.invoiceUnit ?? ''),
    remark: String(row.remark ?? '')
  })
}

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return
    if (props.row?.invoiceId) fillForm(props.row)
    else Object.assign(form, createInvoiceEditForm())
  }
)

async function onSave() {
  const result = validateInvoiceForm(form)
  if (!result.valid) {
    ElMessage.warning(result.message)
    return
  }
  saving.value = true
  try {
    const payload = buildInvoiceSavePayload(form, props.conbookId)
    if (payload.invoiceId) {
      await modInvoiceApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addInvoiceApi(payload)
      ElMessage.success('保存成功！')
    }
    visible.value = false
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="720px"
    :confirm-loading="saving"
    @confirm="onSave"
  >
    <el-form label-width="120px">
      <el-form-item label="货物名称" required>
        <el-input v-model="form.goodsDesc" />
      </el-form-item>
      <el-form-item label="发票代码" required>
        <el-input v-model="form.invoiceCode" />
      </el-form-item>
      <el-form-item label="发票种类" required>
        <el-select v-model="form.invoiceCate" placeholder="请选择">
          <el-option
            v-for="item in props.invoiceCateOptions"
            :key="String(item.keyValue ?? '')"
            :label="String(item.valueName ?? '')"
            :value="String(item.keyValue ?? '')"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="开票金额(元)">
        <el-input v-model="form.invoiceAmount" type="number" />
      </el-form-item>
      <el-form-item label="开票时间">
        <el-date-picker
          v-model="form.invoiceDate"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
        />
      </el-form-item>
      <el-form-item label="开票单位" required>
        <el-input v-model="form.invoiceUnit" />
      </el-form-item>
      <el-form-item label="备注">
        <el-input v-model="form.remark" type="textarea" :rows="3" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
