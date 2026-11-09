<script setup lang="ts">
/**
 * 发票核验详情弹窗（T-0024，发票查验页）
 * 对照旧前端：src/views/financialManagement/InvoiceVerification.vue:132-156
 * LI-091 落实：
 * - 查验结果标签失败态使用合法 type="danger"（旧 :140 传非法 'error'）；
 * - 开票日期/税额/价税合计改用纯函数格式化（旧 :151-153 过滤器多传参导致格式化失灵）；
 * - 日期格式对齐旧"正确参照" InvoiceDetailModal.vue:57-69（yyyy年MM月dd日）
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { InvoiceVerificationItem } from '@/api/financial'
import {
  formatInvoiceAmount,
  formatInvoiceDate,
  isInvoiceVerified
} from '../composables/financialPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    detail?: InvoiceVerificationItem | null
  }>(),
  {
    detail: null
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 查验结果标签类型：核验正确 success，其余 danger（合法值，LI-091） */
const resultTagType = computed(() => (isInvoiceVerified(props.detail) ? 'success' : 'danger'))
</script>

<template>
  <OaDialog
    v-model="visible"
    title="发票核验详情"
    width="680px"
    :show-confirm="false"
    cancel-text="关闭"
    :append-to-body="false"
  >
    <div v-if="detail" class="invoice-detail-content">
      <el-descriptions :column="2" border>
        <el-descriptions-item label="查验结果">
          <el-tag :type="resultTagType" effect="dark">
            {{ detail.verificationResult }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="发票类型">{{ detail.invoiceName }}</el-descriptions-item>
        <el-descriptions-item label="消费类型">{{ detail.consumptionType }}</el-descriptions-item>
        <el-descriptions-item label="发票号码">{{ detail.invoiceNumber }}</el-descriptions-item>
        <el-descriptions-item label="购方名称">{{ detail.buyerName }}</el-descriptions-item>
        <el-descriptions-item label="购方税号">{{ detail.buyerTaxId }}</el-descriptions-item>
        <el-descriptions-item label="销售方">{{ detail.sellerName }}</el-descriptions-item>
        <el-descriptions-item label="销售方税号">{{ detail.sellerTaxId }}</el-descriptions-item>
        <el-descriptions-item label="开票日期">{{
          formatInvoiceDate(detail.issueDate)
        }}</el-descriptions-item>
        <el-descriptions-item label="税额">{{
          formatInvoiceAmount(detail.taxAmount)
        }}</el-descriptions-item>
        <el-descriptions-item label="价税合计">{{
          formatInvoiceAmount(detail.amountTotal)
        }}</el-descriptions-item>
      </el-descriptions>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.invoice-detail-content {
  :deep(.el-descriptions__label) {
    width: 110px;
    font-weight: 500;
  }
}
</style>
