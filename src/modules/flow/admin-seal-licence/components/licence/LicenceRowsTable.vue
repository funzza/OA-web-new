<template>
  <div class="licence-rows-table">
    <el-table :data="rows" border size="small" row-key="licenceId">
      <el-table-column label="序号" type="index" width="60" align="center" />
      <el-table-column prop="ownerName" label="姓名" width="100" />
      <el-table-column prop="cateName" label="证照类型" width="140" />
      <el-table-column
        prop="professionalName"
        label="证照名称"
        min-width="160"
        show-overflow-tooltip
      />
      <el-table-column prop="dayFee" label="日费用(元)" width="110" align="right" />
      <el-table-column label="是否需要原件" width="130">
        <template #default="{ row }">
          <el-select
            v-if="isFormEdit"
            :model-value="row.needOriginal"
            size="small"
            @update:model-value="(val) => (row.needOriginal = val as string)"
          >
            <el-option label="是" value="1" />
            <el-option label="否" value="0" />
          </el-select>
          <span v-else>{{ row.needOriginal == 1 ? '是' : '否' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注说明" min-width="160">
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
 * 证照使用申请证照清单表格（旧 UseLicenceApply.vue:155-170 + 379-388 fields）
 * 列：序号/姓名/证照类型/证照名称/日费用(元)/是否需要原件/备注说明/操作
 * 行内 needOriginal 下拉（是 '1'/否 '0'，默认 '1' 由添加时归一化注入）、note 输入
 */

import type { LicenceSelectRow } from '../../types'

withDefaults(
  defineProps<{
    rows: LicenceSelectRow[]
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
