<template>
  <div class="reimbursement-items-wrap">
    <!-- 屏幕端：标题栏与添加按钮 -->
    <div class="table-header-bar print-none">
      <span class="table-title">报销费用明细</span>
      <el-button v-if="isFormEdit" link type="primary" size="small" @click="$emit('add-item')">
        <el-icon><Plus /></el-icon> 添加明细
      </el-button>
    </div>

    <!-- 隐藏的文件选择框：处理单行凭证上传 -->
    <input
      ref="voucherFileInputRef"
      type="file"
      multiple
      style="display: none"
      @change="onVoucherFileChange"
    />

    <!-- 屏幕端：明细表格 -->
    <el-table
      v-if="items && items.length > 0"
      :data="items"
      stripe
      border
      size="small"
      class="print-none items-table"
    >
      <el-table-column v-if="isFormEdit" label="操作" width="60" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" size="small" @click="$emit('remove-item', $index)">
            删除
          </el-button>
        </template>
      </el-table-column>

      <!-- 报销类型 -->
      <el-table-column prop="expenseType" label="报销类型" min-width="160">
        <template #default="{ row, $index }">
          <el-select
            v-if="isFormEdit"
            v-model="row.expenseType"
            filterable
            clearable
            placeholder="请选择报销类型"
            class="full-width"
            @change="(val) => items[$index] && handleExpenseTypeChange(items[$index], val)"
          >
            <el-option
              v-for="cat in expenseCategories"
              :key="cat.id"
              :label="cat.name"
              :value="cat.id"
            />
          </el-select>
          <el-input v-else :model-value="getCatName(row.expenseType)" readonly />
        </template>
      </el-table-column>

      <!-- 存在发票 -->
      <el-table-column prop="haveInvoice" label="存在发票" width="100" align="center">
        <template #default="{ row }">
          <el-select
            v-if="isFormEdit"
            v-model="row.haveInvoice"
            :disabled="row.invoiceBindings?.length > 0"
            :class="{ 'no-invoice-alert': Number(row.haveInvoice) === 0 }"
            class="full-width"
          >
            <el-option :value="1" label="是" /><el-option :value="0" label="否" />
          </el-select>
          <span v-else :class="{ 'text-red': Number(row.haveInvoice) === 0 }">
            {{ Number(row.haveInvoice) === 1 ? '是' : '否' }}
          </span>
        </template>
      </el-table-column>

      <!-- 报销金额 -->
      <el-table-column prop="amount" label="报销金额" width="120">
        <template #default="{ row }">
          <el-tooltip
            v-if="row.invoiceBindings?.length > 0 && isFormEdit"
            content="需要解除关联发票才能修改报销金额"
            placement="top"
          >
            <el-input :model-value="formatAmount(row.amount)" readonly />
          </el-tooltip>
          <el-input v-else-if="isFormEdit" v-model="row.amount" placeholder="金额" />
          <el-input v-else :model-value="formatAmount(row.amount)" readonly />
        </template>
      </el-table-column>

      <!-- 发票金额 -->
      <el-table-column label="发票金额" width="100" align="right">
        <template #default="{ row }">
          <el-tooltip
            content="自动计算已选择发票金额(不超过报销金额)"
            placement="top"
            :disabled="!isFormEdit"
          >
            <span>{{ row.allocatedAmount ? `${row.allocatedAmount}元` : '/' }}</span>
          </el-tooltip>
        </template>
      </el-table-column>

      <!-- 日期/出差流程 -->
      <el-table-column label="费用日期 / 关联出差" min-width="170">
        <template #default="{ row, $index }">
          <div v-if="isTrip(row.expenseType)">
            <el-select
              v-if="isFormEdit"
              v-model="row.relevanceTripFlow"
              placeholder="请选择出差流程"
              class="full-width"
              clearable
              @change="(val) => items[$index] && handleTripFlowChange(items[$index], val)"
            >
              <el-option
                v-for="trip in canOperateTripFlowList"
                :key="trip.wfInstId"
                :label="trip.wfTitle"
                :value="trip.wfInstId"
              />
            </el-select>
            <el-tooltip v-else :content="row.relevanceTripFlowTitle || '出差流程'" placement="top">
              <span class="trip-link" @click="$emit('show-flow', row.relevanceTripFlow)">
                点击查看关联出差流程
              </span>
            </el-tooltip>
          </div>
          <div v-else>
            <el-date-picker
              v-if="isFormEdit"
              v-model="row.expenseDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="选择日期"
              class="full-width"
            />
            <span v-else>{{ normalizeDateDisplay(row.expenseDate) || '-' }}</span>
          </div>
        </template>
      </el-table-column>

      <!-- 报销说明 -->
      <el-table-column prop="description" label="报销说明" min-width="140">
        <template #default="{ row }">
          <el-input
            v-model="row.description"
            :readonly="!isFormEdit"
            :placeholder="isFormEdit ? '报销事由' : ''"
          />
        </template>
      </el-table-column>

      <!-- 报销凭证 -->
      <el-table-column label="报销凭证" min-width="120">
        <template #default="{ row, $index }">
          <div class="voucher-box">
            <div v-for="(vf, vIdx) in row.voucherFiles" :key="vIdx" class="voucher-item">
              <span class="link-text" @click="$emit('preview-file', vf.fileId)"
                >附件_{{ vIdx + 1 }}</span
              >
              <el-icon v-if="isFormEdit" class="del-btn" @click="row.voucherFiles.splice(vIdx, 1)"
                ><Close
              /></el-icon>
            </div>
            <el-button
              v-if="isFormEdit && items[$index]"
              link
              type="success"
              size="small"
              @click="onTriggerUploadVoucher(items[$index])"
            >
              <el-icon><Plus /></el-icon> 上传凭证
            </el-button>
          </div>
        </template>
      </el-table-column>

      <!-- 关联发票 -->
      <el-table-column label="关联发票" min-width="200">
        <template #default="{ row, $index }">
          <div class="invoice-box">
            <div v-for="(inv, iIdx) in row.invoiceBindings" :key="inv.fileId" class="invoice-item">
              <span class="link-text" @click="$emit('preview-file', inv.fileId)">
                {{ truncateName((inv.consumptionType || '').trim()) }}_¥{{ inv.amountTotal }}
              </span>
              <el-icon
                v-if="isFormEdit && items[$index]"
                class="del-btn"
                @click="onDeleteInvoice(items[$index], inv, iIdx)"
                ><Close
              /></el-icon>
              <template v-else>
                <el-tag
                  :type="inv.status?.type || 'success'"
                  size="small"
                  effect="dark"
                  class="cursor-pointer"
                  @click="$emit('show-detail', inv)"
                  >核验详情</el-tag
                >
                <el-tag
                  v-if="inv.manualVerificationRequired"
                  type="warning"
                  size="small"
                  effect="dark"
                  >需人工核验</el-tag
                >
              </template>
            </div>
            <div v-if="isFormEdit && items[$index]" class="invoice-actions">
              <el-button
                v-if="row.invoiceBindings?.length > 0"
                link
                type="danger"
                size="small"
                @click="onClearRowInvoices(items[$index])"
                >清空本行</el-button
              >
              <el-button
                link
                type="success"
                size="small"
                :disabled="Number(row.haveInvoice) === 0"
                @click="onOpenInvoiceModal(items[$index], $index)"
              >
                <el-icon><Plus /></el-icon> 选择发票
              </el-button>
            </div>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <!-- 打印专用区块：明细卡片展示 -->
    <div class="print-area print-detail-wrap">
      <div class="print-detail-title">报销费用明细</div>
      <div v-for="(item, idx) in items" :key="idx" class="print-detail-row">
        <span>行{{ idx + 1 }}: {{ getCatName(item.expenseType) }}</span>
        <span>金额: ¥{{ item.amount || 0 }}元</span>
        <span>发票: {{ item.allocatedAmount ? `¥${item.allocatedAmount}元` : '无' }}</span>
        <span v-if="item.expenseDate">日期: {{ normalizeDateDisplay(item.expenseDate) }}</span>
        <span v-else
          >出差天数: {{ item.relevanceTripDays ? `${item.relevanceTripDays}天` : '无' }}</span
        >
        <span>说明: {{ item.description || '-' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Plus, Close } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { uploadAttachmentApi } from '@/api/file'
import type { ExpenseCategoryItem, TripFlowItem } from '@/api/flow/reimburse'
import type { ReimbursementItemModel, ReimburseInvoiceBinding } from '../types'
import { normalizeDateDisplay } from '../utils/reimbursePure'
import {
  getCategoryName,
  isTripCategory,
  formatAmount,
  truncateName,
  applyTripFlowSelection,
  applyExpenseTypeChange
} from '../utils/reimburseTableHelpers'

const props = defineProps<{
  items: ReimbursementItemModel[]
  expenseCategories: ExpenseCategoryItem[]
  canOperateTripFlowList: TripFlowItem[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'add-item'): void
  (e: 'remove-item', index: number): void
  (e: 'open-invoice-modal', row: ReimbursementItemModel, index: number): void
  (
    e: 'delete-invoice',
    row: ReimbursementItemModel,
    inv: ReimburseInvoiceBinding,
    idx: number
  ): void
  (e: 'clear-row-invoices', row: ReimbursementItemModel): void
  (e: 'preview-file', fileId: number | string): void
  (e: 'show-detail', inv: ReimburseInvoiceBinding): void
  (e: 'show-flow', wfInstId: string | number | null | undefined): void
}>()

const voucherFileInputRef = ref<HTMLInputElement | null>(null)
const currentUploadRow = ref<ReimbursementItemModel | null>(null)

const getCatName = (id: string | number | null | undefined) =>
  getCategoryName(id, props.expenseCategories)
const isTrip = (id: string | number | null | undefined) =>
  isTripCategory(id, props.expenseCategories)

const onOpenInvoiceModal = (row: ReimbursementItemModel, idx: number) =>
  emit('open-invoice-modal', row, idx)
const onDeleteInvoice = (row: ReimbursementItemModel, inv: ReimburseInvoiceBinding, idx: number) =>
  emit('delete-invoice', row, inv, idx)
const onClearRowInvoices = (row: ReimbursementItemModel) => emit('clear-row-invoices', row)
const onTriggerUploadVoucher = (row: ReimbursementItemModel) => triggerUploadVoucher(row)

const handleExpenseTypeChange = (
  row: ReimbursementItemModel,
  val: string | number | null | undefined
) => applyExpenseTypeChange(row, val, props.expenseCategories)

const handleTripFlowChange = (row: ReimbursementItemModel, val: unknown) =>
  applyTripFlowSelection(row, val, props.canOperateTripFlowList)

const triggerUploadVoucher = (row: ReimbursementItemModel) => {
  currentUploadRow.value = row
  voucherFileInputRef.value?.click()
}

async function onVoucherFileChange(e: Event) {
  const files = (e.target as HTMLInputElement).files
  if (!files?.length || !currentUploadRow.value) return
  for (let i = 0; i < files.length; i++) {
    try {
      const res = await uploadAttachmentApi(files[i])
      if (res[0]) currentUploadRow.value.voucherFiles.push(res[0])
    } catch {
      ElMessage.error('凭证上传失败')
    }
  }
  ;(e.target as HTMLInputElement).value = ''
}
</script>

<style scoped lang="scss">
.reimbursement-items-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.table-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .table-title {
    font-size: var(--font-size-base);
    font-weight: bold;
    color: var(--blue);
  }
}

.full-width,
.items-table {
  width: 100%;
}

.no-invoice-alert :deep(.el-input__wrapper) {
  background-color: var(--red-light-9);
  box-shadow: 0 0 0 1px var(--red) inset;
}

.text-red {
  color: var(--red);
  font-weight: bold;
}

.trip-link,
.link-text {
  color: var(--blue);
  text-decoration: underline;
  cursor: pointer;

  &:hover {
    color: var(--blue-hover);
  }
}

.trip-link {
  font-size: var(--font-size-small);
}

.link-text {
  font-size: var(--font-size-mini);
}

.del-btn {
  cursor: pointer;
  color: var(--muted);
  font-size: var(--font-size-small);

  &:hover {
    color: var(--red);
  }
}

.voucher-box,
.invoice-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.voucher-item,
.invoice-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.invoice-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.cursor-pointer {
  cursor: pointer;
}

.print-area {
  display: none;
}

@media print {
  .print-area {
    display: block !important;
  }
}
</style>
