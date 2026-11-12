<template>
  <el-table :data="items" size="small" border class="items-table">
    <el-table-column prop="staffId" label="员工编号" width="110" />
    <el-table-column prop="scoreCopyId" label="评分记录编号" width="120" />
    <el-table-column prop="assignmentNo" label="评分顺序" width="100" />
    <el-table-column label="状态" min-width="140">
      <template #default="scope">{{ withdrawStatusLabel(scope.row.status) }}</template>
    </el-table-column>
  </el-table>
</template>

<script setup lang="ts">
/**
 * 评分撤回受影响评分记录表（T-0040）
 * 旧 ScoreWithdraw.vue:158-165（候选）与 :195-202（预览）两处同构表格合一。
 */
import { withdrawStatusLabel } from '../composables/scoreWithdrawModel'

/** 行形状：候选条目（严格解析）与预览条目（服务端原样投影）共用 */
interface ScoreWithdrawItemRow {
  staffId?: unknown
  scoreCopyId?: unknown
  assignmentNo?: unknown
  status?: unknown
}

defineProps<{ items: ScoreWithdrawItemRow[] }>()
</script>

<style scoped lang="scss">
.items-table {
  width: 100%;
}
</style>
