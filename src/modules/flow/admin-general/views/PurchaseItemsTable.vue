<template>
  <!--
    采购明细表格（任务卡 T-0050 / W3-02 P1-3）
    对照旧前端 PurchaseApply.vue:129-148,255-262（表格列与编辑态操作）
    添加按钮已提升至父级 FlowSection #extra，此处聚焦数据表与标准空态展示。
  -->
  <div class="purchase-items-wrap">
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
    <el-empty
      v-else
      :image-size="64"
      :description="isFormEdit ? '暂无采购明细，请点击右上角「添加物品」' : '暂无采购明细'"
      class="items-empty"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 采购明细表格（任务卡 T-0050 / W3-02 P1-3）
 * 对照旧前端：PurchaseApply.vue:137-148（表格区）、:255-262（列定义）
 * 行内仅展示，新增/修改统一走明细弹窗（旧 :142-145 操作列仅编辑态）
 */
import type { PurchaseItem } from '@/api/flow/admin-general'

defineProps<{
  items: PurchaseItem[]
  isFormEdit: boolean
}>()

defineEmits<{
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

.items-table {
  width: 100%;
}

.items-empty {
  padding: 20px 0 12px;
}
</style>
