<script setup lang="ts">
/**
 * V2 合同台账「合同履约执行信息」表单区（任务卡 T-0034）
 * 旧 ContractTest.vue:255-437：税率及发票性质/合同含税暂估总价款/结算支付开票约定/
 * 数量是否以实际结算为准/签约日期/生效日期/合同期限/终止/解除/终止结算/清欠确认书/执行状态/备注。
 * 任务卡 §6.3 要求展示合同金额、结算金额、已开票、未开票、已付款、未付款计算。
 */
import { computed } from 'vue'
import type { ContractEditForm } from '../types'
import { CONTRACT_STATE_OPTIONS, NUM_TENTATIVE_OPTIONS } from '../types'
import {
  calcSettlementRatio,
  calcUninvoicedAmount,
  calcUnpaidAmount,
  toNumber
} from '../composables/useProjectContractPure'

const props = withDefaults(defineProps<{ modelValue: ContractEditForm; readonly?: boolean }>(), {
  readonly: false
})
const form = props.modelValue

const yesOptions = [
  { label: '请选择', value: '' },
  { label: '√', value: '1' }
]

const analysis = computed(() => ({
  contractPrice: toNumber(form.contractPrice),
  receiveAccount: toNumber(form.receiveAccount),
  receiveInvoice: toNumber(form.receiveInvoice),
  settlementRatio: calcSettlementRatio(form.contractPrice, form.receiveAccount),
  uninvoiced: calcUninvoicedAmount(form.contractPrice, form.receiveInvoice),
  unpaid: calcUnpaidAmount(form.contractPrice, form.receiveAccount)
}))
</script>

<template>
  <el-form label-width="210px" class="execute-form">
    <el-form-item label="税率及发票性质">
      <el-input v-model="form.taxTax" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="合同含税暂估总价款(元)">
      <el-input v-model="form.contractPrice" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="合同价款结算支付开票约定">
      <el-input
        v-model="form.contractAppoint"
        type="textarea"
        :rows="2"
        :readonly="props.readonly"
      />
    </el-form-item>
    <el-form-item label="数量是否以实际结算为准">
      <el-select v-model="form.numTentative" :disabled="props.readonly">
        <el-option
          v-for="item in NUM_TENTATIVE_OPTIONS"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同签约日期">
      <el-date-picker
        v-model="form.contractSingnDate"
        type="date"
        value-format="YYYY-MM-DD"
        :disabled="props.readonly"
      />
    </el-form-item>
    <el-form-item label="合同生效日期">
      <el-date-picker
        v-model="form.contractOperantDate"
        type="date"
        value-format="YYYY-MM-DD"
        :disabled="props.readonly"
      />
    </el-form-item>
    <el-form-item label="合同期限">
      <el-input v-model="form.contractPeriod" :readonly="props.readonly" />
    </el-form-item>
    <el-form-item label="合同已终止">
      <el-select v-model="form.contractEnd" :disabled="props.readonly">
        <el-option
          v-for="item in yesOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同已解除">
      <el-select v-model="form.contractRelieve" :disabled="props.readonly">
        <el-option
          v-for="item in yesOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同终止结算">
      <el-select v-model="form.confirmationLetter" :disabled="props.readonly">
        <el-option
          v-for="item in yesOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="清欠确认书">
      <el-select v-model="form.listingCount" :disabled="props.readonly">
        <el-option
          v-for="item in yesOptions"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同执行状态">
      <el-select v-model="form.contractState" :disabled="props.readonly">
        <el-option
          v-for="item in CONTRACT_STATE_OPTIONS"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="备注">
      <el-input v-model="form.remark" type="textarea" :rows="3" :readonly="props.readonly" />
    </el-form-item>
  </el-form>
  <div class="amount-analysis">
    <span>合同金额：{{ analysis.contractPrice.toFixed(2) }} 元</span>
    <span>结算金额：{{ analysis.receiveAccount.toFixed(2) }} 元</span>
    <span>已开票：{{ analysis.receiveInvoice.toFixed(2) }} 元</span>
    <span>未开票：{{ analysis.uninvoiced.toFixed(2) }} 元</span>
    <span>已付款：{{ analysis.receiveAccount.toFixed(2) }} 元</span>
    <span>未付款：{{ analysis.unpaid.toFixed(2) }} 元</span>
    <span>结算比例：{{ analysis.settlementRatio }}</span>
  </div>
</template>

<style scoped lang="scss">
.execute-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.amount-analysis {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 10px 14px;
  background-color: var(--blue-pale);
  border-radius: var(--radius-card);
  color: var(--text);
  font-size: var(--font-size-small);
}
</style>
