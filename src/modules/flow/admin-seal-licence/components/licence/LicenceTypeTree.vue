<template>
  <div class="licence-type-tree">
    <!-- 搜索框（旧 LicenceTypeTree.vue:5-12） -->
    <div class="tree-search-bar">
      <el-input v-model="searchword" placeholder="证照类型" clearable @keyup.enter="onSearch" />
      <el-button type="primary" @click="onSearch">搜索</el-button>
    </div>

    <!-- 证照类别树：根节点「全部」cateId=0 默认展开 -->
    <el-tree
      ref="treeRef"
      class="tree-body"
      :data="treeData"
      node-key="cateId"
      :props="treeProps"
      :expand-on-click-node="false"
      default-expand-all
      :filter-node-method="filterNode"
      @node-click="onNodeClick"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 证照类别树（任务卡 T-0049 公共子组件 S4）
 * 对照旧前端 LicenceTypeTree.vue（137 行）：
 * - 24-37（formtTreeData：title=cateName、children=subCates、默认展开）
 * - 106-118（getCateList：cateTree {licenceType: ''}）、121-128（treeSel/onSearch）
 * 接口：GET licence/cate/cateTree（getLicenceCateTreeApi，旧传 {licenceType: ''}）
 */

import { onMounted, ref, watch } from 'vue'
import type { ElTree } from 'element-plus'
import { getLicenceCateTreeApi, type LicenceCateNode } from '@/api/licence'

/** 树节点（el-tree 透传 cateId/cateName） */
interface CateTreeNode extends LicenceCateNode {
  children: CateTreeNode[]
}

const emit = defineEmits<{
  (e: 'treeSel', node: CateTreeNode): void
}>()

const treeRef = ref<InstanceType<typeof ElTree>>()
const searchword = ref('')
const treeProps = { label: 'cateName', children: 'children' }

/** 根节点「全部」cateId=0（旧 data.cateList[0]） */
const treeData = ref<CateTreeNode[]>([{ cateId: '0', cateName: '全部', children: [] }])

function toTreeNode(node: LicenceCateNode): CateTreeNode {
  return {
    ...node,
    children: (node.subCates || []).map(toTreeNode)
  }
}

async function getCateList() {
  try {
    const res = await getLicenceCateTreeApi({ licenceType: '' })
    treeData.value[0].children = (res.subCates || []).map(toTreeNode)
  } catch {
    treeData.value[0].children = []
  }
}

function onNodeClick(node: CateTreeNode) {
  emit('treeSel', node)
}

function filterNode(value: string, data: LicenceCateNode): boolean {
  if (!value) return true
  return String(data.cateName || '').includes(value)
}

function onSearch() {
  treeRef.value?.filter(searchword.value)
}

watch(searchword, (val) => {
  treeRef.value?.filter(val)
})

onMounted(() => {
  getCateList()
})
</script>

<style scoped lang="scss">
.tree-search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .el-input {
    flex: 1;
    min-width: 0;
  }
}

.tree-body {
  max-height: 420px;
  overflow-y: auto;
}
</style>
