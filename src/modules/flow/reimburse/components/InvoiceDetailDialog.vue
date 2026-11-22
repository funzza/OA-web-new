<template>
  <el-dialog
    :model-value="visible"
    title="发票核验详情"
    width="680px"
    destroy-on-close
    class="invoice-detail-dialog"
    @update:model-value="onVisibleChange"
  >
    <div v-if="invoice" class="detail-content">
      <el-alert
        v-if="invoice.manualVerificationRequired"
        title="该发票需要人工核验，请审批人注意核查"
        type="warning"
        :closable="false"
        show-icon
        class="alert-banner"
      />

      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="查验结果">
          <el-tag
            :type="
              invoice.manualVerificationRequired
                ? 'warning'
                : invoice.verificationResult === '核验正确' || invoice.verificationStatus
                  ? 'success'
                  : 'danger'
            "
            size="small"
            effect="dark"
          >
            {{
              invoice.verificationResultMsg ||
              invoice.verificationResult ||
              (invoice.verificationStatus ? '核验正确' : '核验未通过')
            }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="发票类型">{{
          invoice.invoiceName || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="消费类型">{{
          invoice.consumptionType || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="发票号码">{{
          invoice.invoiceNumber || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="购方名称">{{ invoice.buyerName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="购方税号">{{
          invoice.buyerTaxId || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="销售方">{{ invoice.sellerName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="销售方税号">{{
          invoice.sellerTaxId || '-'
        }}</el-descriptions-item>
        <el-descriptions-item label="开票日期">{{
          formatDate(invoice.issueDate)
        }}</el-descriptions-item>
        <el-descriptions-item label="税额">{{
          formatCurrency(invoice.taxAmount)
        }}</el-descriptions-item>
        <el-descriptions-item label="价税合计">{{
          formatCurrency(invoice.amountTotal)
        }}</el-descriptions-item>
      </el-descriptions>
    </div>

    <template #footer>
      <el-button @click="$emit('close')">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import type { ReimburseInvoiceItem } from '../types'

defineProps<{
  visible: boolean
  invoice: ReimburseInvoiceItem | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
}>()

function onVisibleChange(val: boolean) {
  if (!val) emit('close')
}

function formatDate(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return '-'
  const trimmed = typeof val === 'string' ? val.trim() : val
  if (trimmed === '') return '-'
  const d =
    typeof trimmed === 'string' && /^-?\d+$/.test(trimmed)
      ? new Date(Number(trimmed))
      : new Date(trimmed)
  if (Number.isNaN(d.getTime())) return String(val)
  return `${d.getFullYear()}年${String(d.getMonth() + 1).padStart(2, '0')}月${String(d.getDate()).padStart(2, '0')}日`
}

function formatCurrency(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return '-'
  const num = Number(val)
  return Number.isNaN(num) ? String(val) : `¥${num.toFixed(2)}`
}
</script>

<style scoped lang="scss">
.detail-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.alert-banner {
  font-weight: bold;
}
</style>
