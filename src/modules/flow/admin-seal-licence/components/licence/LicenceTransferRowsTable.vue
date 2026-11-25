<template>
  <div class="licence-transfer-rows-table">
    <el-table :data="rows" border size="small" row-key="licenceId">
      <el-table-column label="序号" type="index" width="60" align="center" />
      <el-table-column prop="ownerName" label="姓名" width="90" />
      <el-table-column prop="gender" label="性别" width="70" />
      <el-table-column label="身份证号" width="185">
        <template #default="{ row }">
          <OaSensitiveText :value="row.idCard" type="idCard" />
        </template>
      </el-table-column>
      <el-table-column prop="professionalName" label="证照类型" width="130" show-overflow-tooltip />
      <el-table-column prop="cateName" label="证照名称" width="130" show-overflow-tooltip />
      <el-table-column prop="licenceNo" label="证书编号" width="160" show-overflow-tooltip />
      <el-table-column label="是否有未结清费用" width="140">
        <template #default="{ row }">
          <el-select
            v-if="isFormEdit"
            :model-value="row.outstandingExpenses"
            size="small"
            @update:model-value="(val) => (row.outstandingExpenses = val as number)"
          >
            <el-option label="是" :value="0" />
            <el-option label="否" :value="1" />
          </el-select>
          <span v-else>{{ row.outstandingExpenses == 1 ? '否' : '是' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="结算金额" width="120">
        <template #default="{ row }">
          <el-input
            v-if="isFormEdit"
            :model-value="row.amount"
            size="small"
            @update:model-value="(val) => (row.amount = val as string)"
          />
          <span v-else>{{ row.amount || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注" min-width="140">
        <template #default="{ row }">
          <el-input
            v-if="isFormEdit"
            :model-value="row.note"
            size="small"
            @update:model-value="(val) => (row.note = val as string)"
          />
          <span v-else>{{ row.note || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isFormEdit" label="操作" width="90" align="center">
        <template #default="{ $index }">
          <el-button type="danger" size="small" @click="emit('delete', $index)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 证照转出、借调、注销申请证照明细表格
 * 列：姓名/性别/身份证号（只读脱敏）/证照类型/证照名称/证书编号/是否有未结清费用/结算金额/备注/操作
 * 行内 outstandingExpenses 下拉（是 0/否 1，新增默认 1 由 onAddOk 注入）、amount、note 可编辑
 */

import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { LicenceSelectRow, LicenceTransferRowExt } from '../../types'

/** 明细行（证照信息行 + 转出编辑扩展字段） */
type LicenceTransferRow = LicenceSelectRow & LicenceTransferRowExt

withDefaults(
  defineProps<{
    rows: LicenceTransferRow[]
    isFormEdit?: boolean
  }>(),
  {
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'delete', index: number): void
}>()
</script>
