<script setup lang="ts">
/**
 * 物资类别树面板（T-0027）
 * 对照旧前端 src/views/drp/GoodsTypeSetting.vue:21（v-tree）
 * 旧 v-tree 的 halfcheck/selected 展示字段由 formatGoodsTypeTree 补齐，
 * 此处仅保留 node-click 选中语义：typeId > 0 才可选（旧 :208-215 treeSel）。
 */
import { computed } from 'vue'
import type { GoodsTypeNode } from '@/api/drp-material'
import { GOODS_TYPE_ROOT } from '../composables/drpMaterialPure'

const props = withDefaults(
  defineProps<{
    /** 树数据（已由 formatGoodsTypeTree 处理） */
    treeData?: GoodsTypeNode[]
    /** 面板标题 */
    caption?: string
    /** 树容器高度（CSS 值） */
    height?: string
    /**
     * 是否全部展开。
     * Element Plus 的 default-expand-all 不在 watch 中，切换时经 key 重挂载生效；
     * 旧实现由 formtTreeData 的 expanded 字段 + 重新请求共同驱动（GoodsTypeSetting.vue:221-235）。
     */
    expandAll?: boolean
  }>(),
  {
    treeData: () => [],
    caption: '物资类别',
    height: 'auto',
    expandAll: true
  }
)

const emit = defineEmits<{
  (e: 'node-click', node: GoodsTypeNode): void
}>()

/** 根节点 + 子级（旧 cateList[0] 容器节点） */
const treeData = computed<GoodsTypeNode[]>(() => [{ ...GOODS_TYPE_ROOT, children: props.treeData }])

function onNodeClick(node: GoodsTypeNode) {
  emit('node-click', node)
}
</script>

<template>
  <div class="goods-type-tree-panel">
    <div class="panel-header">{{ caption }}</div>
    <div class="panel-body" :style="{ height }">
      <el-tree
        :key="`goods-type-tree-${props.expandAll}`"
        :data="treeData"
        node-key="typeId"
        :props="{ children: 'children', label: 'title' }"
        :expand-on-click-node="false"
        :default-expand-all="props.expandAll"
        highlight-current
        @node-click="onNodeClick"
      >
        <template #default="{ data }">
          <span class="tree-node">{{ data.title || data.typeName }}</span>
        </template>
      </el-tree>
    </div>
  </div>
</template>

<style scoped lang="scss">
.goods-type-tree-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.panel-header {
  padding: 10px 14px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  border-bottom: 1px solid var(--table-border);
}

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 8px 10px;
  overflow: auto;
}

.tree-node {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
