<script setup lang="ts">
/**
 * V1 合同台账筛选栏（任务卡 T-0034）
 * 旧 Contract.vue:252-293：合同台账ID / 合同名称 / 签约人 + 查询/重置。
 */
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
  <div class="oa-search-bar card conbook-filter">
    <el-form inline>
      <el-form-item label="合同台账ID">
        <el-input
          v-model="form.conbookId"
          placeholder="合同台账ID"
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
      <el-form-item label="签约人">
        <el-input
          v-model="form.contractor"
          placeholder="签约人"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="emit('search')">查询</el-button>
        <el-button type="warning" @click="emit('reset')">重置</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.conbook-filter {
  padding: 16px 20px;
}

.conbook-filter :deep(.el-form-item) {
  margin-bottom: 8px;
}
</style>
