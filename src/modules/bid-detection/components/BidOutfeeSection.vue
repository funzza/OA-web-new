<script setup lang="ts">
/**
 * 投标费用支出明细表单区（任务卡 T-0030）
 * 对照旧前端 src/views/bid/Detail.vue:160-196 与 src/views/bid/Edit.vue:160-196
 * - 字段：其他费用 ohterFee、费用收入 costIncome、合作方单位 partnerUnit、合作方联系人 partnerRela
 * - 旧 outfee 四条 required 规则为死校验（validateForm 仅遍历顶层 + formatField 对子字段名
 *   查找失败），本区仅做展示与录入，不额外加严（候选旧问题已上报）
 */
import { computed } from 'vue'
import type { BidOutfeeModel } from '../types'

const props = defineProps<{
  outfee: BidOutfeeModel
  readonly: boolean
}>()

const emit = defineEmits<{
  (e: 'update-field', field: keyof BidOutfeeModel, value: unknown): void
}>()

function createFieldProxy(field: keyof BidOutfeeModel) {
  return computed({
    get: () => props.outfee[field],
    set: (val) => emit('update-field', field, val)
  })
}

const ohterFeeModel = createFieldProxy('ohterFee')
const costIncomeModel = createFieldProxy('costIncome')
const partnerUnitModel = createFieldProxy('partnerUnit')
const partnerRelaModel = createFieldProxy('partnerRela')
</script>

<template>
  <div class="bid-outfee-section">
    <p class="section-title">费用支出明细</p>
    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">其他费用：</label>
          <el-input v-model="ohterFeeModel" :readonly="props.readonly" placeholder="" />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">费用收入：</label>
          <el-input v-model="costIncomeModel" :readonly="props.readonly" placeholder="" />
        </div>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">合作方单位：</label>
          <el-input
            v-model="partnerUnitModel"
            :readonly="props.readonly"
            placeholder=""
            maxlength="30"
          />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">合作方联系人：</label>
          <el-input
            v-model="partnerRelaModel"
            :readonly="props.readonly"
            placeholder=""
            maxlength="30"
          />
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.bid-outfee-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-title {
  margin: 0;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--blue);
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.important {
      font-weight: 600;
    }
  }
}
</style>
