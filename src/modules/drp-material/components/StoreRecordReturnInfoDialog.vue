<script setup lang="ts">
/**
 * 退货信息详情弹窗（T-0027）
 * 对照旧前端 src/views/drp/StoreRecord.vue:148-154（退货信息详情弹窗）与
 * :745-767（onDeleteStoreReturn）
 *
 * T-0066：弹窗移除内联挂载属性（appendToBody=false），改由默认 teleport 渲染。
 */
import { computed } from 'vue'
import type { ReturnInfoItem } from '@/api/drp-material'
import { RETURN_INFO_COLUMNS } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    list?: ReturnInfoItem[]
    /** in 入库退货 / out 出库退货 */
    mode?: 'in' | 'out'
  }>(),
  {
    modelValue: false,
    list: () => [],
    mode: 'in'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'delete', row: ReturnInfoItem): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

function onDelete(row: ReturnInfoItem) {
  emit('delete', row)
}
</script>

<template>
  <OaDialog
    v-model="visible"
    title="退货信息详情"
    width="620px"
    :show-cancel="false"
    :show-confirm="false"
  >
    <el-table :data="list" border size="small">
      <template v-for="col in RETURN_INFO_COLUMNS" :key="col.key">
        <el-table-column v-if="col.key !== 'operation'" :prop="col.key" :label="col.label" />
      </template>
      <el-table-column label="操作" width="90" align="center">
        <template #default="{ row }">
          <el-button link type="danger" @click="onDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </OaDialog>
</template>
