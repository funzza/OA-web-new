<script setup lang="ts">
/**
 * 项目总台账筛选栏（T-0032）
 * 对照旧 Detail.vue:885-944。
 */
import { CONTRACT_BIG_CATEGORY_OPTIONS, CONTRACT_CATEGORY_OPTIONS } from '../../constants'
import type { ProjectLedgerFilter } from '../../composables/useProjectDetail'

const model = defineModel<ProjectLedgerFilter>({ required: true })
const emit = defineEmits<{ (e: 'search'): void; (e: 'reset'): void }>()
</script>

<template>
  <div class="ledger-filter">
    <el-form-item label="起始日期：">
      <el-date-picker
        v-model="model.startTime"
        type="date"
        value-format="YYYY-MM-DD"
        placeholder="请选择开始时间"
      />
    </el-form-item>
    <el-form-item label="截至日期：">
      <el-date-picker
        v-model="model.endTime"
        type="date"
        value-format="YYYY-MM-DD"
        placeholder="请选择结束时间"
      />
    </el-form-item>
    <el-form-item label="合同名称：">
      <el-input v-model="model.contractName" placeholder="请输入合同名称" clearable />
    </el-form-item>
    <el-form-item label="合同大类：">
      <el-select v-model="model.contractBigCategory" placeholder="请选择">
        <el-option
          v-for="item in CONTRACT_BIG_CATEGORY_OPTIONS"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="合同类别：">
      <el-select v-model="model.contractCategory" placeholder="请选择">
        <el-option
          v-for="item in CONTRACT_CATEGORY_OPTIONS"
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
  </div>
</template>

<style scoped lang="scss">
.ledger-filter {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin-bottom: 12px;
}

.ledger-filter :deep(.el-form-item) {
  margin: 0;
}
</style>
