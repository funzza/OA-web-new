<script setup lang="ts">
/**
 * 物资入库页查询栏（自 GoodsBaseAddView.vue 按职责拆分）
 * 承接 5 项筛选条件（物资名称 / 物资类别叶子下拉 / 库存量 / 所在仓库 / 入库人）与查询/重置动作，
 * 零静态内联 style="..."，全部控件宽度收敛至 scoped CSS（附 max-width: 100%）。
 */
import { computed } from 'vue'
import type { GoodsOperatorItem } from '@/api/drp-material'
import { IN_STOCK_OPTIONS, type GoodsInStorePageParams, type GoodsTypeSelectOption } from '../types'

export interface EntrepotOption {
  keyValue: string | number
  valueName: string
}

const props = defineProps<{
  param: GoodsInStorePageParams
  typeOptions: GoodsTypeSelectOption[]
  entrepotOptions: EntrepotOption[]
  operatorList: GoodsOperatorItem[]
}>()

const emit = defineEmits<{
  (e: 'update:param', value: GoodsInStorePageParams): void
  (e: 'search'): void
  (e: 'reset'): void
}>()

function bindField<K extends 'goodsName' | 'selectedType' | 'inStock' | 'entrepot' | 'operator'>(
  key: K
) {
  return computed<GoodsInStorePageParams[K]>({
    get: () => props.param[key],
    set: (value) => emit('update:param', { ...props.param, [key]: value })
  })
}

const goodsName = bindField('goodsName')
const selectedType = bindField('selectedType')
const inStock = bindField('inStock')
const entrepot = bindField('entrepot')
const operator = bindField('operator')
</script>

<template>
  <div class="page-card">
    <div class="filter-row">
      <div class="filter-item">
        <span class="filter-label">物资名称:</span>
        <el-input v-model="goodsName" class="filter-control" @keyup.enter="emit('search')" />
      </div>
      <div class="filter-item">
        <span class="filter-label">物资类别:</span>
        <el-select v-model="selectedType" class="filter-control" clearable>
          <el-option
            v-for="item in typeOptions"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">库存量:</span>
        <el-select v-model="inStock" class="filter-control-sm" clearable>
          <el-option
            v-for="item in IN_STOCK_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">所在仓库:</span>
        <el-select v-model="entrepot" class="filter-control" clearable>
          <el-option
            v-for="item in entrepotOptions"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </div>
      <div class="filter-item">
        <span class="filter-label">入库人:</span>
        <el-select v-model="operator" class="filter-control" clearable>
          <el-option
            v-for="item in operatorList"
            :key="String(item.value)"
            :label="item.text ?? ''"
            :value="item.value ?? ''"
          />
        </el-select>
      </div>
      <div class="filter-actions">
        <el-button type="primary" @click="emit('search')">查询</el-button>
        <el-button @click="emit('reset')">重置</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.page-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.filter-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-label {
  font-size: var(--font-size-small);
  color: var(--text);
  white-space: nowrap;
}

.filter-control {
  width: 160px;
  max-width: 100%;
}

.filter-control-sm {
  width: 140px;
  max-width: 100%;
}

.filter-actions {
  display: flex;
  gap: 8px;
}
</style>
