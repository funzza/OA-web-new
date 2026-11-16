<template>
  <!--
    办公用品领用明细表格（任务卡 T-0050）
    对照旧前端 OfficeToolApply.vue:77-95,209-218（表格列与编辑态控件）
  -->
  <div class="office-tool-goods-wrap">
    <div class="table-header-bar">
      <span class="table-title">领用明细</span>
      <el-button v-if="isFormEdit" link type="primary" size="small" @click="$emit('add')">
        <el-icon><Plus /></el-icon> 添加
      </el-button>
    </div>

    <el-table v-if="items.length > 0" :data="items" stripe border size="small" class="items-table">
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="goodsName" label="物资名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="price" label="单价" width="100" align="right" />
      <el-table-column prop="unit" label="单位" width="80" align="center" />
      <el-table-column label="领用数量" width="130">
        <template #default="{ row }">
          <el-input-number
            v-if="isFormEdit"
            :model-value="toNumberOrNull(row.neckNum)"
            size="small"
            controls-position="right"
            class="full-width"
            @update:model-value="writeNeckNum(row, $event)"
          />
          <span v-else>{{ row.neckNum }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="note" label="备注说明" min-width="140">
        <template #default="{ row }">
          <el-input v-if="isFormEdit" v-model="row.note" size="small" placeholder="备注说明" />
          <span v-else>{{ row.note }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isFormEdit" label="操作" width="80" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" size="small" @click="$emit('delete', $index)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <div v-else class="empty-tip">暂无领用明细</div>
  </div>
</template>

<script setup lang="ts">
/**
 * 办公用品领用明细表格（任务卡 T-0050）
 * 对照旧前端：OfficeToolApply.vue:77-95（表格区）、:209-218（列定义）
 * 领用数量/备注说明仅编辑态可编（旧 :82-89），删除仅编辑态（旧 :90-92）
 */
import { Plus } from '@element-plus/icons-vue'
import type { OfficeToolGoodsItem } from '@/api/flow/admin-general'

defineProps<{
  items: OfficeToolGoodsItem[]
  isFormEdit: boolean
}>()

defineEmits<{
  (e: 'add'): void
  (e: 'delete', index: number): void
}>()

/**
 * el-input-number 仅接受 Number | Null（element-plus input-number.d.ts:35）：
 * 行内 neckNum 允许字符串（后端回传），空值/不可解析转 null 展示，避免 prop 类型告警
 */
function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

/** 领用数量回写：清空回写空串（复刻旧输入框清空语义，交由提交校验拦截） */
function writeNeckNum(row: OfficeToolGoodsItem, val: number | null | undefined) {
  row.neckNum = val === null || val === undefined ? '' : val
}
</script>

<style scoped lang="scss">
.office-tool-goods-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.table-header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .table-title {
    font-size: var(--font-size-base);
    font-weight: bold;
    color: var(--blue);
  }
}

.items-table,
.full-width {
  width: 100%;
}

.empty-tip {
  padding: 12px 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
