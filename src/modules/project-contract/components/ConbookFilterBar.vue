<script setup lang="ts">
/**
 * V1 合同台账筛选栏（任务卡 T-0034；D28 / T-0109 接入标准 OaSearchBar 卡片容器）
 * 旧 Contract.vue:252-293：合同台账ID / 合同名称 / 签约人 + 查询/重置。
 */
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import type { ConbookQueryForm } from '../types'

const props = defineProps<{ modelValue: ConbookQueryForm }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: ConbookQueryForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
</script>

<template>
  <OaSearchBar class="conbook-filter" @search="emit('search')" @reset="emit('reset')">
    <el-form-item label="合同台账ID">
      <el-input
        v-model="form.conbookId"
        placeholder="请输入合同台账ID"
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
    <el-form-item label="签约人">
      <el-input
        v-model="form.contractor"
        placeholder="请输入签约人"
        clearable
        class="filter-input"
      />
    </el-form-item>
  </OaSearchBar>
</template>

<style scoped lang="scss">
.conbook-filter {
  margin-bottom: 0;
}

.filter-input {
  width: 190px;
}
</style>
