<script setup lang="ts">
/**
 * 发票付款台账明细行弹窗（任务卡 T-0033）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/InvoicePay.vue:317-391（弹窗结构）、:685-758（明细模型）、
 *   :1183-1348（onAddInvoiceForm/onEditGoods/onEditOk：字典反查名称、月份格式化）
 * 旧明细弹窗无任何校验规则（addInvoiceForm 各字段均无 rules），新仓保持一致；
 * 税率/税额/价税合计旧版均为手工录入、无联动公式（核对表第九节 A5）。
 */
import { computed, reactive, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import type { InvoiceDetailRow } from '@/api/project/ledgerTypes'
import { createInvoiceItemForm, type InvoiceItemFormModel } from '../../types'
import { LEDGER_DICT_KEY } from '../../constants'

const props = defineProps<{
  modelValue: boolean
  /** 编辑行索引（为空表示新增，旧 editRow） */
  editIndex?: number | null
  /** 编辑行数据 */
  item?: InvoiceDetailRow | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: InvoiceDetailRow): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive<InvoiceItemFormModel>(createInvoiceItemForm())

/** 打开时重置或回填（旧 onAddInvoiceForm/onEditGoods） */
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    Object.assign(form, createInvoiceItemForm())
    const row = props.item
    if (row && props.editIndex != null) {
      form.invoiceType = row.invoiceType == null ? '' : String(row.invoiceType)
      form.invoiceTypeName = row.invoiceTypeName ?? ''
      form.invoiceNo = row.invoiceNo ?? ''
      form.currInvoiceAccount = row.currInvoiceAccount == null ? '' : String(row.currInvoiceAccount)
      form.currTaxExclusive = row.currTaxExclusive == null ? '' : String(row.currTaxExclusive)
      form.taxes = row.taxes == null ? '' : String(row.taxes)
      form.makInoiveMon = row.makInoiveMon ?? ''
      form.monPayMoney = row.monPayMoney == null ? '' : String(row.monPayMoney)
      form.currPayMon = row.currPayMon ?? ''
      form.bank = row.bank ?? ''
      form.finalAccount = row.finalAccount == null ? '' : String(row.finalAccount)
      form.specification = row.specification == null ? '' : String(row.specification)
      form.specificationName = row.specificationName ?? ''
      form.unit = row.unit ?? ''
      form.num = row.num == null ? '' : String(row.num)
    }
  }
)

/** 字典反查名称回显（旧 onEditOk：invoiceType/specification 反查 valueName） */
function onInvoiceTypeChange(value: string | number | null, item?: { valueName?: string }) {
  form.invoiceType = value == null ? '' : String(value)
  form.invoiceTypeName = item?.valueName ?? ''
}

function onSpecificationChange(value: string | number | null, item?: { valueName?: string }) {
  form.specification = value == null ? '' : String(value)
  form.specificationName = item?.valueName ?? ''
}

function onConfirm() {
  emit('ok', { ...form })
  visible.value = false
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="新增发票信息"
    width="620px"
    @confirm="onConfirm"
    @cancel="visible = false"
  >
    <el-form label-width="130px" class="invoice-item-form">
      <el-form-item label="发票种类：">
        <OaDictSelect
          v-model="form.invoiceType"
          source="custom"
          :key-code="LEDGER_DICT_KEY.invoiceCate"
          placeholder="请选择发票种类"
          class="form-input"
          @change="onInvoiceTypeChange"
        />
      </el-form-item>
      <el-form-item label="发票号码：">
        <el-input v-model="form.invoiceNo" placeholder="" />
      </el-form-item>
      <el-form-item label="本次发票金额：">
        <el-input v-model="form.currInvoiceAccount" placeholder="" />
      </el-form-item>
      <el-form-item label="本次不含税金额：">
        <el-input v-model="form.currTaxExclusive" placeholder="" />
      </el-form-item>
      <el-form-item label="本次税金：">
        <el-input v-model="form.taxes" placeholder="" />
      </el-form-item>
      <el-form-item label="开票月份：">
        <el-date-picker
          v-model="form.makInoiveMon"
          type="month"
          value-format="YYYY-MM"
          placeholder="请输入开票月份"
          class="form-input"
        />
      </el-form-item>
      <el-form-item label="本次付款金额：">
        <el-input v-model="form.monPayMoney" placeholder="" />
      </el-form-item>
      <el-form-item label="付款月份：">
        <el-date-picker
          v-model="form.currPayMon"
          type="month"
          value-format="YYYY-MM"
          placeholder="请输入付款月份"
          class="form-input"
        />
      </el-form-item>
      <el-form-item label="发票内容：">
        <OaDictSelect
          v-model="form.specification"
          source="custom"
          :key-code="LEDGER_DICT_KEY.metericalType"
          placeholder="请选择发票内容"
          class="form-input"
          @change="onSpecificationChange"
        />
      </el-form-item>
      <el-form-item label="数量：">
        <el-input v-model="form.num" placeholder="" />
      </el-form-item>
      <el-form-item label="单位：">
        <el-input v-model="form.unit" placeholder="" />
      </el-form-item>
      <el-form-item label="付款银行：">
        <el-input v-model="form.bank" placeholder="" />
      </el-form-item>
      <el-form-item label="结算单金额：">
        <el-input v-model="form.finalAccount" placeholder="" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.form-input {
  width: 100%;
}
</style>
