<template>
  <div class="structure-tree-panel">
    <div class="panel-title">表单结构</div>
    <el-tree
      v-if="nodes.length > 0"
      ref="treeRef"
      :data="nodes"
      node-key="key"
      :current-node-key="selectedKey"
      default-expand-all
      highlight-current
      :expand-on-click-node="false"
      :props="{ label: 'label', children: 'children' }"
      @node-click="onNodeClick"
    />
    <div v-else class="tree-empty">暂无结构，可从模板新建或新增行</div>
  </div>
</template>

<script setup lang="ts">
/**
 * 设计器左侧结构树（收敛结构：table → 行 → 单元格 → 字段）
 *
 * 节点 key 为文档内稳定路径（pathKey），选中后由 Shell 写回 selectedKey，
 * 属性面板按路径即时解析对象（重归一后引用更换但路径不变）。
 */
import { watch, ref } from 'vue'
import type { ElTree } from 'element-plus'
import type { StructureNode } from '@/modules/performance-v1/composables/form-editor/designerDocument'

const props = defineProps<{
  nodes: StructureNode[]
  selectedKey: string
}>()

const emit = defineEmits<{
  (e: 'select', key: string): void
}>()

const treeRef = ref<InstanceType<typeof ElTree> | null>(null)

function onNodeClick(data: StructureNode): void {
  emit('select', data.key)
}

// 外部装载/删除后 selectedKey 变化时，同步 el-tree 高亮
watch(
  () => props.selectedKey,
  (key) => {
    treeRef.value?.setCurrentKey(key || null)
  }
)
</script>

<style scoped lang="scss">
.structure-tree-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-title {
  font-weight: bold;
  color: var(--text);
}

.tree-empty {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
