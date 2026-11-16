<template>
  <!--
    采购明细表格（任务卡 T-0050）
    对照旧前端 PurchaseApply.vue:129-148,255-262（表格列与编辑态操作）
  -->
  <div class="purchase-items-wrap">
    <div class="table-header-bar">
      <span class="table-title">采购明细</span>
      <el-button v-if="isFormEdit" link type="primary" size="small" @click="$emit('add')">
        <el-icon><Plus /></el-icon> 添加
      </el-button>
    </div>

    <el-table v-if="items.length > 0" :data="items" stripe border size="small" class="items-table">
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column
        prop="purchaseName"
        label="拟采购物品"
        min-width="160"
        show-overflow-tooltip
      />
      <el-table-column prop="price" label="单价" width="110" align="right" />
      <el-table-column prop="num" label="数量" width="100" align="right" />
      <el-table-column prop="account" label="总额" width="110" align="right" />
      <el-table-column v-if="isFormEdit" label="操作" width="130" align="center">
        <template #default="{ $index }">
          <el-button link type="primary" size="small" @click="$emit('edit', $index)">
            修改
          </el-button>
          <el-button link type="danger" size="small" @click="$emit('delete', $index)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <div v-else class="empty-tip">暂无采购明细</div>
  </div>
</template>

<script setup lang="ts">
/**
 * 采购明细表格（任务卡 T-0050）
 * 对照旧前端：PurchaseApply.vue:137-148（表格区）、:255-262（列定义）
 * 行内仅展示，新增/修改统一走明细弹窗（旧 :142-145 操作列仅编辑态）
 */
import { Plus } from '@element-plus/icons-vue'
import type { PurchaseItem } from '@/api/flow/admin-general'

defineProps<{
  items: PurchaseItem[]
  isFormEdit: boolean
}>()

defineEmits<{
  (e: 'add'): void
  (e: 'edit', index: number): void
  (e: 'delete', index: number): void
}>()
</script>

<style scoped lang="scss">
.purchase-items-wrap {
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

.items-table {
  width: 100%;
}

.empty-tip {
  padding: 12px 0;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
