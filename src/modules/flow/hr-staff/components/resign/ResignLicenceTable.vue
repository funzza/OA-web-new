<template>
  <div class="resign-licence-table">
    <el-table :data="licences" border size="small" class="licence-table">
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="ownerName" label="姓名" width="100" />
      <el-table-column prop="cateName" label="证照类型" min-width="120" />
      <el-table-column prop="professionalName" label="证照名称" min-width="150" />
      <el-table-column prop="licenceNo" label="证书编号" min-width="150" />
      <el-table-column label="过期时间" min-width="170">
        <template #default="{ row, $index }">
          <el-date-picker
            v-if="isFormEdit"
            :model-value="row.expiration"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            size="small"
            class="oa-w-full"
            @update:model-value="(val) => emit('expiration-change', $index, val || '')"
          />
          <span v-else>{{ row.expiration || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="isFormEdit" label="操作" width="90" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" size="small" @click="emit('delete', $index)"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 在公司注册的证照信息表
 * 对照旧前端 ResignApply.vue:178-195（表格列 :897-905）；
 * 旧「查看」按钮为 alert('test') 死代码（:192），不迁移
 */

import type { HrStaffLicenceRow } from '../../types'

withDefaults(
  defineProps<{
    licences: HrStaffLicenceRow[]
    isFormEdit?: boolean
  }>(),
  { isFormEdit: false }
)

const emit = defineEmits<{
  (e: 'delete', index: number): void
  (e: 'expiration-change', index: number, value: string): void
}>()
</script>

<style scoped lang="scss">
:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}
</style>
