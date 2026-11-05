<script setup lang="ts">
/**
 * 机构树面板（T-0014）
 * 对照旧前端：src/views/system/org/OrgTree.vue:15-16,153-206,330-366
 * 工具栏「刷新」+ 右侧停用机构显隐切换；节点带【企业/分部/部门】前缀与已停用危险标记
 */
import { onMounted, ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import type { TreeInstance } from 'element-plus'
import { getOrgTreeApi, type OrgTreeNode } from '@/api/sys/org'
import { formatOrgTreeNodeLabel } from '../composables/orgPure'

const emit = defineEmits<{
  (e: 'node-click', node: OrgTreeNode): void
}>()

/** 机构状态查询值：1 仅有效机构 / '' 全部机构（旧 OrgTree.vue:119,198-206） */
const orgState = ref<number | string>(1)
const treeData = ref<OrgTreeNode[]>([])
const loading = ref(false)
const elTreeRef = ref<TreeInstance | null>(null)

const treeProps = { children: 'children' }

/** 加载机构树：默认仅有效机构并排除虚拟部门（旧 OrgTree.vue:165-182） */
async function loadTree() {
  loading.value = true
  try {
    treeData.value = await getOrgTreeApi({ state: orgState.value, excludeVirtual: true })
  } catch {
    treeData.value = []
  } finally {
    loading.value = false
  }
}

/** 停用机构显隐切换（旧 OrgTree.vue:198-206：假值归一到 '' 表示全部） */
function showOrgByState(state: number | string) {
  orgState.value = state ? state : ''
  loadTree()
}

function onNodeClick(data: OrgTreeNode) {
  emit('node-click', data)
}

onMounted(() => {
  loadTree()
})

defineExpose({ loadTree, elTreeRef })
</script>

<template>
  <div v-loading="loading" class="org-tree-panel">
    <div class="org-tree-toolbar">
      <el-button type="success" :icon="Refresh" @click="loadTree">刷新</el-button>
      <el-button v-if="Number(orgState) === 1" type="primary" @click="showOrgByState('')">
        显示停用机构
      </el-button>
      <el-button v-else type="warning" @click="showOrgByState(1)">隐藏停用机构</el-button>
    </div>
    <div class="org-tree-body">
      <el-tree
        ref="elTreeRef"
        :data="treeData"
        :props="treeProps"
        node-key="orgId"
        highlight-current
        @node-click="onNodeClick"
      >
        <template #default="{ data }">
          <span class="org-tree-node">
            <span>{{ formatOrgTreeNodeLabel(data).prefix }}</span>
            <span :class="{ 'org-stopped': formatOrgTreeNodeLabel(data).stopped }">
              {{ formatOrgTreeNodeLabel(data).name }}
            </span>
            <span v-if="formatOrgTreeNodeLabel(data).stopped" class="org-stopped">##已停用</span>
          </span>
        </template>
      </el-tree>
    </div>
  </div>
</template>

<style scoped lang="scss">
.org-tree-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  overflow: hidden;
}

.org-tree-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--table-border);
}

.org-tree-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 8px;
}

.org-tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.org-stopped {
  color: var(--red);
}
</style>
