<template>
  <el-dialog
    :model-value="visible"
    title="选择发票"
    width="640px"
    destroy-on-close
    class="invoice-select-dialog"
    @update:model-value="onDialogVisibleChange"
  >
    <div v-if="hasSelectableInvoice" class="select-all-bar">
      <el-checkbox
        :model-value="selectAllChecked"
        :indeterminate="isIndeterminate"
        @change="(val: unknown) => $emit('select-all', Boolean(val))"
      >
        全选
      </el-checkbox>
    </div>

    <div class="invoice-list-wrap">
      <div v-for="invoice in eligibleInvoices" :key="invoice.fileId" class="invoice-item-row">
        <el-checkbox
          :model-value="isSelectedInvoice(invoice)"
          :disabled="isInvoiceDisabled(invoice)"
          @change="(val: unknown) => onInvoiceCheck(invoice, Boolean(val))"
        >
          <span class="invoice-desc">
            {{ invoice.invoiceName || '增值税发票' }} |
            {{ invoice.consumptionType || '通用消费' }}_金额:{{ invoice.amountTotal }}元
          </span>
        </el-checkbox>

        <div class="invoice-tags">
          <span class="remaining-text">
            剩余额度：{{ formatAmount(getRemaining(invoice)) }}元
          </span>
          <el-tag
            v-if="invoice.manualVerificationRequired"
            type="warning"
            size="small"
            effect="dark"
          >
            需人工核验
          </el-tag>
          <el-tag
            v-if="isInvoiceDisabled(invoice) && !isSelectedInvoice(invoice)"
            type="info"
            size="small"
            effect="plain"
          >
            {{ rowResidue <= 0 ? '当前行已满' : '已被其他行占用' }}
          </el-tag>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer-layout">
        <div class="footer-amounts">
          <span class="amount-tip"
            >可选发票总金额：{{ formatAmount(selectableInvoiceAmountTotal) }}元</span
          >
          <span class="amount-tip selected"
            >已选金额合计：{{ formatAmount(selectedAmountTotal) }}元</span
          >
        </div>
        <div class="footer-btns">
          <el-button @click="$emit('cancel')">取消</el-button>
          <el-button type="primary" @click="$emit('confirm')">确定</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ReimburseInvoiceItem } from '../types'
import { isInvoiceUsable, isInvoiceDisabledInSelection } from '../utils/reimbursePure'

const props = defineProps<{
  visible: boolean
  invoices: ReimburseInvoiceItem[]
  selectedFileIds: Array<number | string>
  selectAllChecked: boolean
  isIndeterminate: boolean
  selectedAmountTotal: number
  selectableInvoiceAmountTotal: number
  tempAllocations: Record<string | number, number>
  rowResidue: number
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'invoice-check', invoice: ReimburseInvoiceItem, checked: boolean): void
  (e: 'select-all', val: boolean): void
  (e: 'confirm'): void
  (e: 'cancel'): void
}>()

const eligibleInvoices = computed(() => props.invoices.filter((inv) => isInvoiceUsable(inv)))

const hasSelectableInvoice = computed(() =>
  eligibleInvoices.value.some((inv) => !isInvoiceDisabled(inv))
)

function isSelectedInvoice(invoice: ReimburseInvoiceItem): boolean {
  return props.selectedFileIds.includes(invoice.fileId)
}

function isInvoiceDisabled(invoice: ReimburseInvoiceItem): boolean {
  return isInvoiceDisabledInSelection(
    invoice,
    props.selectedFileIds,
    props.tempAllocations[invoice.fileId] || 0,
    props.rowResidue
  )
}

function getRemaining(invoice: ReimburseInvoiceItem): number {
  const safeNum = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  return Math.max(0, safeNum(invoice.amountTotal) - safeNum(invoice.allocatedAmount))
}

function onInvoiceCheck(invoice: ReimburseInvoiceItem, checked: boolean) {
  emit('invoice-check', invoice, checked)
}

function onDialogVisibleChange(val: boolean) {
  if (!val) emit('cancel')
}

function formatAmount(val: number | null | undefined): string {
  return (val != null ? val : 0).toFixed(2)
}
</script>

<style scoped lang="scss">
.select-all-bar {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line);
}

.invoice-list-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 380px;
  overflow-y: auto;
  padding-right: 6px;
}

.invoice-item-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px;
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);

  &:hover {
    background-color: var(--table-hover-bg);
  }
}

.invoice-desc {
  font-size: var(--font-size-small);
  color: var(--text);
}

.invoice-tags {
  display: flex;
  align-items: center;
  gap: 6px;

  .remaining-text {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.dialog-footer-layout {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.footer-amounts {
  display: flex;
  gap: 16px;
  font-size: var(--font-size-small);

  .amount-tip {
    color: var(--muted);

    &.selected {
      color: var(--blue);
      font-weight: bold;
    }
  }
}

.footer-btns {
  display: flex;
  gap: 10px;
}
</style>
