<script setup lang="ts">
/**
 * 证照类型树选择器（T-0036 印章证照组，/stat/licenceback 筛选项）
 *
 * 承接旧③:32-38,164-177 的「点击文本开树（v-tree 单选 halfcheck）+ treeSel 落值」：
 * - 数据由 useLicenceBackStat.buildLicenceBackCateTreeOptions 提供（cateTree 根 subCates
 *   递归 + 手工「全部」根节点 cateId='0'）
 * - el-tree-select 单选点选等价承接；node-click 透传节点数据，父级按旧 treeSel
 *   （旧③:339-343）写 cateName/cateId 两键
 * - 旧页无「清空已选」交互（g1·G-09），故不设 clearable
 */
import type { LicenceCateNode } from '@/api/stat'

defineProps<{
  options: LicenceCateNode[]
  modelValue: string | number | undefined
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | number | undefined): void
  /** 透传被点选节点（旧 treeSel 参数形态） */
  (e: 'node-select', node: LicenceCateNode): void
}>()
</script>

<template>
  <el-tree-select
    :model-value="modelValue"
    :data="options"
    node-key="cateId"
    :props="{ label: 'cateName', children: 'subCates' }"
    placeholder="点击选择证件类型"
    check-strictly
    class="licence-back-cate-tree"
    @update:model-value="emit('update:modelValue', $event)"
    @node-click="emit('node-select', $event)"
  />
</template>

<style scoped lang="scss">
.licence-back-cate-tree {
  width: 200px;
}
</style>
