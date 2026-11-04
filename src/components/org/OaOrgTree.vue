<script setup lang="ts">
/**
 * 组织机构树面板组件
 * 支持关键字前端过滤、显示停用机构切换、excludeVirtual 透传及节点点击交互
 */
import { ref, watch, onMounted } from 'vue'
import { getOrgTreeApi, type OrgTreeNode } from '@/api/sys/org'
import { Search } from '@element-plus/icons-vue'
import type { TreeInstance } from 'element-plus'

const props = withDefaults(
  defineProps<{
    excludeVirtual?: boolean
    showFilter?: boolean
    showStateSwitch?: boolean
    defaultExpandAll?: boolean
    highlightCurrent?: boolean
    selectedOrgId?: number | string | null
    placeholder?: string
  }>(),
  {
    excludeVirtual: false,
    showFilter: true,
    showStateSwitch: true,
    defaultExpandAll: false,
    highlightCurrent: true,
    selectedOrgId: null,
    placeholder: '输入机构名称过滤'
  }
)

const emit = defineEmits<{
  (e: 'node-click', node: OrgTreeNode): void
  (e: 'loaded', tree: OrgTreeNode[]): void
}>()

const treeData = ref<OrgTreeNode[]>([])
const loading = ref(false)
const filterText = ref('')
const includeDisabled = ref(false)
const elTreeRef = ref<TreeInstance | null>(null)

const defaultProps = {
  children: 'children',
  label: 'displayName'
}

async function loadTree() {
  loading.value = true
  try {
    const params = {
      state: includeDisabled.value ? undefined : 1,
      excludeVirtual: props.excludeVirtual
    }
    const tree = await getOrgTreeApi(params)
    treeData.value = tree
    emit('loaded', tree)
  } catch {
    treeData.value = []
  } finally {
    loading.value = false
  }
}

watch(filterText, (val) => {
  elTreeRef.value?.filter(val)
})

watch(includeDisabled, () => {
  loadTree()
})

watch(
  () => props.excludeVirtual,
  () => {
    loadTree()
  }
)

function filterNode(value: string, data: Record<string, unknown>): boolean {
  if (!value) return true
  const node = data as OrgTreeNode
  const query = value.trim().toLowerCase()
  const name = String(node.displayName || node.shortName || node.fullName || '').toLowerCase()
  return name.includes(query)
}

function onNodeClick(data: OrgTreeNode) {
  emit('node-click', data)
}

onMounted(() => {
  loadTree()
})

defineExpose({
  loadTree,
  elTreeRef
})
</script>

<template>
  <div v-loading="loading" class="oa-org-tree">
    <div v-if="props.showFilter || props.showStateSwitch" class="tree-header">
      <el-input
        v-if="props.showFilter"
        v-model="filterText"
        :placeholder="props.placeholder"
        clearable
        class="tree-filter-input"
      >
        <template #prefix>
          <el-icon><Search /></el-icon>
        </template>
      </el-input>

      <div v-if="props.showStateSwitch" class="tree-switch">
        <el-checkbox v-model="includeDisabled" label="显示停用机构" />
      </div>
    </div>

    <div class="tree-body">
      <el-tree
        ref="elTreeRef"
        :data="treeData"
        :props="defaultProps"
        :node-key="'orgId'"
        :default-expand-all="props.defaultExpandAll"
        :highlight-current="props.highlightCurrent"
        :filter-node-method="filterNode"
        :current-node-key="props.selectedOrgId ?? undefined"
        class="org-el-tree"
        @node-click="onNodeClick"
      >
        <template #default="{ data }">
          <span
            class="tree-node-label"
            :class="{ 'is-disabled': data.state === 0 || data.state === '0' }"
          >
            {{ data.displayName }}
            <span v-if="data.state === 0 || data.state === '0'" class="disabled-tag">已停用</span>
          </span>
        </template>
      </el-tree>
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-org-tree {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background-color: var(--card);
}

.tree-header {
  padding: 8px 12px 10px;
  border-bottom: 1px solid var(--table-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tree-filter-input {
  width: 100%;

  :deep(.el-input__wrapper) {
    border-radius: var(--radius-input);
    box-shadow: 0 0 0 1px var(--input-border) inset;

    &:hover {
      box-shadow: 0 0 0 1px var(--input-border-hover) inset;
    }

    &.is-focus {
      box-shadow: 0 0 0 1px var(--input-focus-border) inset;
    }
  }
}

.tree-switch {
  display: flex;
  align-items: center;

  :deep(.el-checkbox__label) {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.tree-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px 8px;
}

.org-el-tree {
  background: transparent;
  color: var(--text);
  font-size: var(--font-size-small);

  :deep(.el-tree-node__content) {
    height: 34px;
    border-radius: 4px;

    &:hover {
      background-color: var(--tree-hover-bg);
    }
  }

  :deep(.el-tree-node.is-current > .el-tree-node__content) {
    background-color: var(--tree-selected-bg);
    color: var(--tree-selected-text);
    font-weight: 500;
  }
}

.tree-node-label {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &.is-disabled {
    color: var(--muted);
  }
}

.disabled-tag {
  font-size: var(--font-size-mini);
  color: var(--red);
  background-color: var(--red-light-9);
  padding: 0 4px;
  border-radius: 2px;
}
</style>
