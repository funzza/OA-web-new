<script setup lang="ts">
/**
 * V2 合同台账筛选栏（任务卡 T-0034）
 * 旧 ContractTest.vue:458-526：项目名称/合同编号/合同名称/签约方/合同履约状态/成本费用归集/合同类别；
 * 合同类别按成本费用归集联动字典（旧 :1415-1429,1806-1824）。
 */
import { computed, watch } from 'vue'
import type { ContractQueryForm } from '../types'
import { CONTRACT_BIG_CATEGORY_OPTIONS, CONTRACT_STATE_OPTIONS } from '../types'
import {
  resolveContractCategoryOptions,
  type ContractCategoryDicts
} from '../composables/useProjectContractPure'

const props = defineProps<{
  modelValue: ContractQueryForm
  categoryDicts: ContractCategoryDicts
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: ContractQueryForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
const categoryOptions = computed(() =>
  resolveContractCategoryOptions(form.contractBigCategory, props.categoryDicts)
)

watch(
  () => form.contractBigCategory,
  () => {
    form.contractCategory = ''
  }
)
</script>

<template>
  <div class="oa-search-bar card standing-filter">
    <el-form inline>
      <el-form-item label="项目名称">
        <el-input
          v-model="form.projectName"
          placeholder="项目名称"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="合同编号">
        <el-input
          v-model="form.contractNo"
          placeholder="合同编号"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="合同名称">
        <el-input
          v-model="form.contractName"
          placeholder="合同名称"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="签约方">
        <el-input
          v-model="form.signatory"
          placeholder="签约方"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="合同履约状态">
        <el-select v-model="form.contractState" placeholder="请选择" clearable>
          <el-option
            v-for="item in CONTRACT_STATE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="成本费用归集">
        <el-select v-model="form.contractBigCategory" placeholder="请选择" clearable>
          <el-option
            v-for="item in CONTRACT_BIG_CATEGORY_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同类别">
        <el-select v-model="form.contractCategory" placeholder="请选择合同类别" clearable>
          <el-option
            v-for="item in categoryOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="emit('search')">查询</el-button>
        <el-button @click="emit('reset')">重置</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.standing-filter {
  padding: 16px 20px;
}

.standing-filter :deep(.el-form-item) {
  margin-bottom: 8px;
}

.standing-filter :deep(.el-select) {
  width: 160px;
}
</style>
