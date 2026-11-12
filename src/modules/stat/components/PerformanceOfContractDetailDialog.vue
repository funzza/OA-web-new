<script setup lang="ts">
/**
 * 履约出场费用明细弹窗（T-0036 流程费用组）
 * 对照旧前端 src/views/stat/PerformanceOfContract/Index.vue:112-119（b-modal「查看费用明细」，
 * 取消/确定均仅关闭）、:213-225（detailFields 11 列，均原样展示无格式化）
 * 数据由视图经 POST /rpt/performanceOfContract/detailPageInfo 取得后传入（契约 #60）。
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { PerformanceDetailItem } from '@/api/stat'

const props = defineProps<{
  modelValue: boolean
  /** 费用明细行（res.data 直接为数组） */
  list: PerformanceDetailItem[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})
</script>

<template>
  <OaDialog v-model="visible" title="查看费用明细" width="1000px" @confirm="visible = false">
    <el-table :data="props.list" empty-text="没有数据" stripe class="performance-detail-table">
      <el-table-column prop="name" label="出场人姓名" min-width="100" show-overflow-tooltip />
      <el-table-column prop="standard" label="费用标准" min-width="90" show-overflow-tooltip />
      <el-table-column prop="airFee" label="机票费用" min-width="90" show-overflow-tooltip />
      <el-table-column prop="trainFee" label="火车票费用" min-width="100" show-overflow-tooltip />
      <el-table-column prop="taxiFee" label="打车费用" min-width="90" show-overflow-tooltip />
      <el-table-column prop="hotelFee" label="住宿费用" min-width="90" show-overflow-tooltip />
      <el-table-column prop="mealFee" label="餐费" min-width="80" show-overflow-tooltip />
      <el-table-column prop="oilFee" label="油费" min-width="80" show-overflow-tooltip />
      <el-table-column prop="otherFee" label="其他费用" min-width="90" show-overflow-tooltip />
      <el-table-column prop="subtotal" label="小计" min-width="90" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="140" show-overflow-tooltip />
    </el-table>
  </OaDialog>
</template>

<style scoped lang="scss">
.performance-detail-table {
  width: 100%;
}
</style>
