<script setup lang="ts">
/**
 * 开票信息筛选栏（任务卡 T-0034）
 * 旧 InvoiceDetail.vue:137-220：货物名称/开票单位/发票种类（字典 invoiceCate）/开票时间起止。
 */
import type { DictOptionItem } from '../composables/useProjectContractPure'
import type { InvoiceQueryForm } from '../types'

const props = defineProps<{
  modelValue: InvoiceQueryForm
  invoiceCateOptions: DictOptionItem[]
}>()
const emit = defineEmits<{
  (e: 'update:modelValue', value: InvoiceQueryForm): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

const form = props.modelValue
</script>

<template>
  <div class="oa-search-bar card invoice-filter">
    <el-form inline>
      <el-form-item label="货物名称">
        <el-input
          v-model="form.goodsDesc"
          placeholder="货物名称"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="开票单位">
        <el-input
          v-model="form.invoiceUnit"
          placeholder="开票单位"
          clearable
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="发票种类">
        <el-select v-model="form.invoiceCate" placeholder="请选择" clearable>
          <el-option
            v-for="item in props.invoiceCateOptions"
            :key="String(item.keyValue ?? '')"
            :label="String(item.valueName ?? '')"
            :value="String(item.keyValue ?? '')"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="开票时间">
        <el-date-picker
          v-model="form.invoiceDateFrom"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="开始日期"
          clearable
        />
      </el-form-item>
      <el-form-item label="至">
        <el-date-picker
          v-model="form.invoiceDateTo"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="结束日期"
          clearable
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="emit('search')">查询</el-button>
        <el-button @click="emit('reset')">重置</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.invoice-filter {
  padding: 16px 20px;
}

.invoice-filter :deep(.el-form-item) {
  margin-bottom: 8px;
}

.invoice-filter :deep(.el-select) {
  width: 160px;
}
</style>
