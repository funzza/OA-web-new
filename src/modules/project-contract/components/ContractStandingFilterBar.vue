<script setup lang="ts">
/**
 * V2 合同台账筛选栏（任务卡 T-0034；D28 / T-0109 接入标准 OaSearchBar 可折叠白卡容器）
 * 旧 ContractTest.vue:458-526：项目名称/合同编号/合同名称/签约方/合同履约状态/成本费用归集/合同类别；
 * 合同类别按成本费用归集联动字典（旧 :1415-1429,1806-1824）。
 */
import { computed, watch } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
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
  <OaSearchBar collapsible class="standing-filter" @search="emit('search')" @reset="emit('reset')">
    <el-form-item label="项目名称">
      <el-input
        v-model="form.projectName"
        placeholder="请输入项目名称"
        clearable
        class="filter-input"
      />
    </el-form-item>
    <el-form-item label="合同编号">
      <el-input
        v-model="form.contractNo"
        placeholder="请输入合同编号"
        clearable
        class="filter-input"
      />
    </el-form-item>
    <el-form-item label="合同名称">
      <el-input
        v-model="form.contractName"
        placeholder="请输入合同名称"
        clearable
        class="filter-input"
      />
    </el-form-item>

    <template #advanced>
      <el-form-item label="签约方">
        <el-input
          v-model="form.signatory"
          placeholder="请输入签约方"
          clearable
          class="filter-input"
        />
      </el-form-item>
      <el-form-item label="合同履约状态">
        <el-select
          v-model="form.contractState"
          placeholder="请选择"
          clearable
          class="filter-select"
        >
          <el-option
            v-for="item in CONTRACT_STATE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="成本费用归集">
        <el-select
          v-model="form.contractBigCategory"
          placeholder="请选择"
          clearable
          class="filter-select"
        >
          <el-option
            v-for="item in CONTRACT_BIG_CATEGORY_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同类别">
        <el-select
          v-model="form.contractCategory"
          placeholder="请选择合同类别"
          clearable
          class="filter-select"
        >
          <el-option
            v-for="item in categoryOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </template>
  </OaSearchBar>
</template>

<style scoped lang="scss">
.standing-filter {
  margin-bottom: 0;
}

.filter-input {
  width: 184px;
}

.filter-select {
  width: 170px;
}
</style>
