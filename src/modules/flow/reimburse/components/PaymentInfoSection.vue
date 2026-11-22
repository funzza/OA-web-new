<template>
  <div class="payment-info-section">
    <!-- 打印专用区块：汇总展示 -->
    <div class="print-area print-summary-grid">
      <div class="print-item">
        <span class="label">申请时间：</span><span>{{ form.applyDate || '-' }}</span>
      </div>
      <div class="print-item">
        <span class="label">总金额：</span><span class="font-bold">{{ totalAmountDisplay }}</span>
      </div>
      <div class="print-item">
        <span class="label">费用归属单位：</span><span>{{ taxpayerDisplay }}</span>
      </div>
      <div class="print-item">
        <span class="label">是否对公付款：</span
        ><span>{{ Number(form.isCorporateAccount) === 1 ? '是' : '否' }}</span>
      </div>
      <div class="print-item">
        <span class="label">是否与项目关联：</span
        ><span>{{ Number(form.isProject) === 1 ? '是' : '否' }}</span>
      </div>
      <div class="print-item">
        <span class="label">账号名称/收款人：</span><span>{{ form.accountOwner || '-' }}</span>
      </div>
      <div class="print-item">
        <span class="label">收款账号：</span><span>{{ form.accountNumber || '-' }}</span>
      </div>
      <div class="print-item">
        <span class="label">开户行：</span><span>{{ form.depositBank || '-' }}</span>
      </div>
      <div class="print-item w-full">
        <span class="label">备注说明：</span><span>{{ form.remark || '-' }}</span>
      </div>
      <div v-if="Number(form.isProject) === 1" class="print-item w-full">
        <span class="label">关联项目：</span><span>{{ form.projectName || '-' }}</span>
      </div>
    </div>

    <!-- 屏幕显示：申请日期与费用归属单位 -->
    <el-row :gutter="16" class="print-none form-row">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label required">申请日期</label>
          <el-input :model-value="form.applyDate" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label required">费用归属单位</label>
          <el-select
            v-if="!disableOnSelectTaxpayer && isFormEdit"
            v-model="taxpayerModel"
            placeholder="请选择费用归属单位"
            class="full-width highlight-border"
          >
            <el-option
              v-for="item in taxNumbers"
              :key="item.identificationId"
              :label="item.nameView"
              :value="item.taxNumber"
            />
          </el-select>
          <el-tooltip
            v-else
            content="需要删除已上传的发票才可以修改费用归属单位"
            placement="top"
            :disabled="!isFormEdit"
          >
            <el-input :model-value="taxpayerDisplay" readonly />
          </el-tooltip>
        </div>
      </el-col>
    </el-row>

    <!-- 屏幕显示：总金额、对公付款、与项目关联 -->
    <el-row :gutter="16" class="print-none form-row">
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">总金额</label>
          <el-input :model-value="totalAmountDisplay" readonly class="font-bold" />
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">是否对公付款</label>
          <el-select
            v-if="isFormEdit"
            v-model="isCorporateAccountModel"
            placeholder="请选择"
            class="full-width"
          >
            <el-option :value="1" label="是" />
            <el-option :value="0" label="否" />
          </el-select>
          <el-input v-else :model-value="boolDisplay(form.isCorporateAccount)" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">是否与项目关联</label>
          <el-select
            v-if="isFormEdit"
            v-model="isProjectModel"
            placeholder="请选择"
            class="full-width"
            @change="handleProjectChange"
          >
            <el-option :value="1" label="是" />
            <el-option :value="0" label="否" />
          </el-select>
          <el-input v-else :model-value="boolDisplay(form.isProject)" readonly />
        </div>
      </el-col>
    </el-row>

    <!-- 关联项目行 -->
    <el-row
      v-if="form.isProject !== '' && form.isProject !== null && Number(form.isProject) === 1"
      :gutter="16"
      class="print-none form-row"
    >
      <el-col :span="24">
        <div class="field-group">
          <label class="field-label required">关联项目</label>
          <div v-if="isFormEdit" class="sel-project-box">
            <el-input
              :model-value="form.projectName"
              placeholder="点击选择项目"
              readonly
              class="clickable-input project-picker-input"
              @click="$emit('select-project')"
            >
              <template #suffix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
            <el-button
              type="primary"
              plain
              class="btn-select-project"
              @click="$emit('select-project')"
            >
              <el-icon><Search /></el-icon>
              <span>选择项目</span>
            </el-button>
          </div>
          <div v-else class="readonly-project-value" :class="{ 'is-empty': !form.projectName }">
            {{ form.projectName || '—' }}
          </div>
        </div>
      </el-col>
    </el-row>

    <!-- 更正账号提示 -->
    <div v-if="canUpdateAccount" class="account-error-alert print-none">
      收款账户信息有误，请修订！
    </div>

    <!-- 收款账户三字段 -->
    <el-row
      v-if="isFormEdit || isCashier || canUpdateAccount || isSubmitPaperDocuments"
      :gutter="16"
      class="print-none form-row"
    >
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">账号名称/收款人</label>
          <el-autocomplete
            v-if="isFormEdit || canUpdateAccount"
            v-model="accountOwnerModel"
            :fetch-suggestions="fetchAccountOwner"
            placeholder="请输入账号所有人"
            value-key="accountOwner"
            class="full-width"
            @select="handleSelectBank"
          />
          <el-input v-else :model-value="form.accountOwner || '-'" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">收款账号</label>
          <el-autocomplete
            v-if="isFormEdit || canUpdateAccount"
            v-model="accountNumberModel"
            :fetch-suggestions="fetchAccountNumber"
            placeholder="请输入收款账号"
            value-key="accountNumber"
            class="full-width"
            @select="handleSelectBank"
          />
          <el-input v-else :model-value="form.accountNumber || '-'" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="8">
        <div class="field-group">
          <label class="field-label required">开户行</label>
          <el-autocomplete
            v-if="isFormEdit || canUpdateAccount"
            v-model="depositBankModel"
            :fetch-suggestions="fetchDepositBank"
            placeholder="请完整填写开户行"
            value-key="depositBank"
            class="full-width"
            @select="handleSelectBank"
          />
          <el-input v-else :model-value="form.depositBank || '-'" readonly />
        </div>
      </el-col>
    </el-row>

    <!-- 屏幕显示：备注说明 -->
    <el-row :gutter="16" class="print-none form-row">
      <el-col :span="24">
        <div class="field-group">
          <label class="field-label">备注说明</label>
          <el-input
            v-model="remarkModel"
            :readonly="!isFormEdit"
            :placeholder="isFormEdit ? '请输入备注说明（如有代报销或冲抵事项请在此说明）' : ''"
          />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Search } from '@element-plus/icons-vue'
import type { TaxpayerSelectItem, BankAccountItem } from '@/api/flow/reimburse'
import type { ReimburseFormModel } from '../types'
import { filterBankAccounts, formatBoolDisplay } from '../utils/reimburseTableHelpers'

const props = defineProps<{
  form: ReimburseFormModel
  taxNumbers: TaxpayerSelectItem[]
  bankAccounts: BankAccountItem[]
  isFormEdit: boolean
  canUpdateAccount: boolean
  isCashier: boolean
  isSubmitPaperDocuments: boolean
  disableOnSelectTaxpayer: boolean
  totalAmount: number | string
}>()

const emit = defineEmits<{
  <K extends keyof ReimburseFormModel>(
    e: 'update-field',
    field: K,
    value: ReimburseFormModel[K]
  ): void
  (e: 'select-project'): void
  (e: 'change-is-project'): void
  (e: 'select-bank-account', item: BankAccountItem): void
}>()

function createFieldProxy<K extends keyof ReimburseFormModel>(field: K) {
  return computed({
    get: () => props.form[field],
    set: (val) => emit('update-field', field, val)
  })
}

const taxpayerModel = createFieldProxy('taxpayer')
const isCorporateAccountModel = createFieldProxy('isCorporateAccount')
const isProjectModel = createFieldProxy('isProject')
const accountOwnerModel = createFieldProxy('accountOwner')
const accountNumberModel = createFieldProxy('accountNumber')
const depositBankModel = createFieldProxy('depositBank')
const remarkModel = createFieldProxy('remark')

const taxpayerDisplay = computed(() => {
  const match = props.taxNumbers.find((t) => t.taxNumber === props.form.taxpayer)
  return match ? match.nameView : props.form.taxpayer || '未选择'
})

const totalAmountDisplay = computed(() => {
  const num = Number(props.totalAmount) || 0
  return `${num.toFixed(2)}元`
})

const boolDisplay = formatBoolDisplay

function handleProjectChange() {
  emit('update-field', 'projectId', '')
  emit('update-field', 'projectName', '')
  emit('change-is-project')
}

function queryBankSearch(
  query: string,
  cb: (res: BankAccountItem[]) => void,
  type: 'accountOwner' | 'accountNumber' | 'depositBank'
) {
  cb(filterBankAccounts(props.bankAccounts, props.form.isCorporateAccount, query, type))
}

const fetchAccountOwner = (q: string, cb: (res: BankAccountItem[]) => void) =>
  queryBankSearch(q, cb, 'accountOwner')
const fetchAccountNumber = (q: string, cb: (res: BankAccountItem[]) => void) =>
  queryBankSearch(q, cb, 'accountNumber')
const fetchDepositBank = (q: string, cb: (res: BankAccountItem[]) => void) =>
  queryBankSearch(q, cb, 'depositBank')

function handleSelectBank(item: BankAccountItem) {
  emit('select-bank-account', item)
}
</script>

<style scoped lang="scss">
.payment-info-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row {
  margin-bottom: 4px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.required::before {
      content: '* ';
      color: var(--red);
    }
  }
}

.full-width {
  width: 100%;
}

.font-bold {
  font-weight: bold;
}

.sel-project-box {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-picker-input {
  flex: 1;
  min-width: 0;
}

.clickable-input :deep(.el-input__inner) {
  cursor: pointer;
}

.readonly-project-value {
  min-height: 38px;
  display: flex;
  align-items: center;
  padding: 7px 12px;
  border-radius: var(--radius-input);
  background: var(--surface-2);
  font-size: var(--font-size-small);
  line-height: 1.6;
  color: var(--readonly-text);
  word-break: break-word;

  &.is-empty {
    color: var(--muted);
  }
}

.account-error-alert {
  padding: 8px 12px;
  background-color: var(--red-light-9);
  color: var(--red);
  border: 1px solid var(--red-light-5);
  border-radius: var(--radius-card);
  font-weight: bold;
  font-size: var(--font-size-small);
}

.print-area {
  display: none;
}

.print-summary-grid {
  display: none;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 8px 0;
  font-size: var(--font-size-small);

  .print-item {
    display: flex;
    min-width: 220px;

    &.w-full {
      width: 100%;
    }

    .label {
      color: var(--muted);
      min-width: 100px;
    }
  }
}

@media print {
  .print-area {
    display: block !important;
  }

  .print-summary-grid {
    display: flex !important;
  }
}

.highlight-border :deep(.el-input__wrapper) {
  box-shadow: 0 0 0 1px var(--green) inset;
}
</style>
