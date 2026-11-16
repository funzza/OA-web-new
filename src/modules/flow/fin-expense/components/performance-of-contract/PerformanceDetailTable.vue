<template>
  <div class="performance-detail-table">
    <!-- 屏幕端：小标题与添加按钮（旧 :110-115，添加按钮仅申请编辑态可见） -->
    <div class="table-header-bar print-none">
      <span class="table-title">出场人员及费用明细</span>
      <el-button v-if="basicEditable" link type="primary" size="small" @click="$emit('add-item')">
        <el-icon><Plus /></el-icon> 添加
      </el-button>
    </div>

    <!-- 旧 :119 空数据文案取 data.emptyText「没有数据」 -->
    <el-table :data="items" :empty-text="'没有数据'" stripe border size="small" class="items-table">
      <!-- 出场人姓名：仅申请编辑态可输入（旧 :121-124 `v-if='isFormEdit'`） -->
      <el-table-column prop="name" label="出场人姓名" min-width="110">
        <template #default="{ row }">
          <el-input v-if="basicEditable" v-model="row.name" />
          <span v-else>{{ row.name || '-' }}</span>
        </template>
      </el-table-column>

      <!-- 费用标准（旧 :126-129 `v-if='editable && isOprate'`） -->
      <el-table-column prop="standard" label="费用标准" width="110">
        <template #default="{ row, $index }">
          <el-input
            v-if="feeEditable"
            v-model="row.standard"
            @input="$emit('recalc-row', $index)"
          />
          <span v-else>{{ row.standard || '-' }}</span>
        </template>
      </el-table-column>

      <!-- 七项费用：机票 / 火车票 / 打车 / 住宿 / 餐费 / 油费 / 其他 -->
      <el-table-column prop="airFee" label="机票费用" width="105">
        <template #default="{ row, $index }">
          <el-input v-if="feeEditable" v-model="row.airFee" @input="$emit('recalc-row', $index)" />
          <span v-else>{{ row.airFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="trainFee" label="火车票费用" width="110">
        <template #default="{ row, $index }">
          <el-input
            v-if="feeEditable"
            v-model="row.trainFee"
            @input="$emit('recalc-row', $index)"
          />
          <span v-else>{{ row.trainFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="taxiFee" label="打车费用" width="105">
        <template #default="{ row, $index }">
          <el-input v-if="feeEditable" v-model="row.taxiFee" @input="$emit('recalc-row', $index)" />
          <span v-else>{{ row.taxiFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="hotelFee" label="住宿费用" width="105">
        <template #default="{ row, $index }">
          <el-input
            v-if="feeEditable"
            v-model="row.hotelFee"
            @input="$emit('recalc-row', $index)"
          />
          <span v-else>{{ row.hotelFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="mealFee" label="餐费" width="95">
        <template #default="{ row, $index }">
          <el-input v-if="feeEditable" v-model="row.mealFee" @input="$emit('recalc-row', $index)" />
          <span v-else>{{ row.mealFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="oilFee" label="油费" width="95">
        <template #default="{ row, $index }">
          <el-input v-if="feeEditable" v-model="row.oilFee" @input="$emit('recalc-row', $index)" />
          <span v-else>{{ row.oilFee || '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="otherFee" label="其他费用" width="105">
        <template #default="{ row, $index }">
          <el-input
            v-if="feeEditable"
            v-model="row.otherFee"
            @input="$emit('recalc-row', $index)"
          />
          <span v-else>{{ row.otherFee || '-' }}</span>
        </template>
      </el-table-column>

      <!-- 小计：七项费用累加，任何状态下均只读（旧 :166-169 只读输入框 / :168 只读文本） -->
      <el-table-column prop="subtotal" label="小计" width="95" align="right">
        <template #default="{ row }">
          <el-input
            v-if="feeEditable"
            :model-value="row.subtotal"
            readonly
            class="subtotal-input"
          />
          <span v-else class="subtotal-text">{{ row.subtotal }}</span>
        </template>
      </el-table-column>

      <!-- 备注（旧 :171-174，旧代码误用 type='number'，新实现按文本输入） -->
      <el-table-column prop="remark" label="备注" min-width="140">
        <template #default="{ row }">
          <el-input v-if="feeEditable" v-model="row.remark" />
          <span v-else>{{ row.remark || '-' }}</span>
        </template>
      </el-table-column>

      <!-- 操作：仅申请编辑态可删除（旧 :176-178 `v-if='isFormEdit'`） -->
      <el-table-column v-if="basicEditable" label="操作" width="70" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" size="small" @click="$emit('remove-item', $index)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 履约出场审批 · 出场人员及费用明细表（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PerformanceOfContract.vue
 *  - 列定义 fields :372-385（12 列）
 *  - 单元格可编辑态：姓名与增删 `v-if='isFormEdit'`（:121-124、:113、:177）；
 *    七项费用 / 小计 / 备注 `v-if='editable && isOprate'`（:126-174）
 *  - 小计与总计计算在 composable 中完成（逻辑与视图分离），本组件只负责录入与展示
 */

import { Plus } from '@element-plus/icons-vue'
import type { PerformanceOfContractDetailItem } from '../../types'

defineOptions({ name: 'PerformanceDetailTable' })

withDefaults(
  defineProps<{
    /** 明细行列表 */
    items: PerformanceOfContractDetailItem[]
    /** 姓名列与增删是否可编辑（旧 isFormEdit） */
    basicEditable: boolean
    /** 费用列是否可编辑（旧 editable && isOprate） */
    feeEditable: boolean
  }>(),
  {
    items: () => [],
    basicEditable: false,
    feeEditable: false
  }
)

// 明细行增删与小计重算均由父组件编排（逻辑与视图分离）
defineEmits<{
  (e: 'add-item'): void
  (e: 'remove-item', index: number): void
  (e: 'recalc-row', index: number): void
}>()
</script>

<style scoped lang="scss">
.performance-detail-table {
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

.subtotal-text {
  font-weight: bold;
  color: var(--text);
}
</style>
