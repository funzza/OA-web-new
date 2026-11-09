<script setup lang="ts">
/**
 * 供应商业务往来信息展开面板（T-0027）
 * 对照旧前端 src/views/material/MaterialSuppliers.vue:80-126（el-table type="expand"）
 *
 * 旧缺陷：合作次数/发生业务金额/采购类目/相关项目四项为**硬编码假数据**
 * （:89 写死 16、:94 写死 18,356,220、:102-115 写死【透层】等文案），
 * 真实字段绑定 index1~index4 被注释（:88,93,101,111）。
 * 按 D17 总则（纯前端 bug/死代码在新仓直接修好或剔除），此处恢复为
 * 字段绑定，无值时显示 '-'，不还原假数据。
 */
import { computed } from 'vue'
import type { MaterialSupplierItem } from '@/api/drp-material'

const props = withDefaults(
  defineProps<{
    row?: MaterialSupplierItem | null
    /** 是否编辑态（备注列可编辑） */
    editing?: boolean
  }>(),
  {
    row: null,
    editing: false
  }
)

const emit = defineEmits<{
  (e: 'update:row', row: MaterialSupplierItem): void
}>()

const notes = computed({
  get: () => props.row?.notes ?? '',
  set: (val: string) => {
    if (props.row) emit('update:row', { ...props.row, notes: val })
  }
})

function text(value: unknown): string {
  if (value === null || value === undefined || value === '') return '-'
  return String(value)
}
</script>

<template>
  <div class="supplier-expand">
    <div class="expand-title">业务往来信息</div>

    <div class="expand-grid">
      <div class="expand-item">
        <span class="expand-label">合作次数（签订合同）：</span>
        <span class="expand-value">{{ text(row?.index1) }}</span>
      </div>
      <div class="expand-item">
        <span class="expand-label">发生业务金额(元)：</span>
        <span class="expand-value">{{ text(row?.index3) }}</span>
      </div>
      <div class="expand-item">
        <span class="expand-label">采购类目（材料类别）：</span>
        <span class="expand-value">{{ text(row?.index2) }}</span>
      </div>
      <div class="expand-item">
        <span class="expand-label">相关项目：</span>
        <span class="expand-value">{{ text(row?.index4) }}</span>
      </div>
      <div class="expand-item expand-item--full">
        <span class="expand-label">备注：</span>
        <el-input v-if="editing" v-model="notes" />
        <span v-else class="expand-value">{{ text(row?.notes) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.supplier-expand {
  padding: 10px 16px;
}

.expand-title {
  margin-bottom: 10px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  text-align: center;
}

.expand-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
}

.expand-item {
  flex: 1 1 45%;
  min-width: 240px;
}

.expand-item--full {
  flex-basis: 100%;
}

.expand-label {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.expand-value {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
