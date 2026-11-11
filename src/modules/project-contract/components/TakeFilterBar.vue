<script setup lang="ts">
/**
 * 付款信息筛选栏（任务卡 T-0034）
 * 旧 TicketDetail.vue:137-204：付款账号/转款人/收款单位/付款日期起止。
 */
import type { TakeQueryForm } from '../types'

const props = defineProps<{ modelValue: TakeQueryForm }>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: TakeQueryForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
</script>

<template>
  <div class="oa-search-bar card take-filter">
    <el-form inline>
      <el-form-item label="付款账号">
        <el-input
          v-model="form.payAccount"
          placeholder="付款账号"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="转款人">
        <el-input
          v-model="form.payPeople"
          placeholder="转款人"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="收款单位">
        <el-input
          v-model="form.payee"
          placeholder="收款单位"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="付款日期">
        <el-date-picker
          v-model="form.payDateFrom"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="开始日期"
          clearable
        />
      </el-form-item>
      <el-form-item label="至">
        <el-date-picker
          v-model="form.payDateTo"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="结束日期"
          clearable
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
.take-filter {
  padding: 16px 20px;
}

.take-filter :deep(.el-form-item) {
  margin-bottom: 8px;
}
</style>
