<template>
  <div class="licence-back-rows-table">
    <el-table :data="rows" border size="small" row-key="licenceId">
      <el-table-column label="序号" type="index" width="60" align="center" />
      <el-table-column prop="ownerName" label="姓名" width="100" />
      <el-table-column prop="cateName" label="证照类型" width="140" />
      <el-table-column
        prop="professionalName"
        label="证照名称"
        min-width="150"
        show-overflow-tooltip
      />
      <el-table-column prop="dayFee" label="证照日费用" width="110" align="right" />
      <el-table-column prop="useDay" label="证照使用天数" width="120" align="right" />
      <el-table-column prop="totalFee" label="证照总费用" width="110" align="right" />
      <el-table-column
        prop="notBackReasonName"
        label="未归还原因"
        width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="remark" label="备注说明" min-width="150" show-overflow-tooltip />
      <el-table-column v-if="isFormEdit" label="操作" width="120" align="center">
        <template #default="{ $index }">
          <el-button type="primary" size="small" @click="emit('edit', $index)"
            >未归还原因</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 证照归还申请证照清单表格（旧 LicenceBackApply.vue:104-108 + 266-276 fields）
 * 列：姓名/证照类型/证照名称/证照日费用/证照使用天数/证照总费用/未归还原因/备注说明/操作
 * 行内「未归还原因」按钮弹编辑窗（notBackReason 下拉 + remark）
 */

import type { LicenceLendRow } from '../../types'

withDefaults(
  defineProps<{
    rows: LicenceLendRow[]
    isFormEdit?: boolean
  }>(),
  {
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'edit', index: number): void
}>()
</script>
