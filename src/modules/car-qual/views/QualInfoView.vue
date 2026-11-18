<script setup lang="ts">
/**
 * 资质信息管理主视图（T-0025，/qualInfo/index，meta.skipMenuAuth）
 * 对照旧前端：src/views/qualInfo/Index.vue:1-357
 * - 工具栏：添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新
 *   （后四项按钮的可用条件与旧 :11-16 一致：子级/编辑/删除需选中真实节点）
 * - 树：虚拟根「资质信息」（aptitudeId '0'），首屏经 GET /sys/aptitude/tree 全量加载；
 *   节点点击选中真实节点并经 GET /sys/aptitude/listByUp 刷新其子级（旧 :316-330 treeSel）
 * - 删除前置拦截：有子级时报「请先删除子级资质信息！」（旧 :239-242）
 * - 全部展开/折叠：el-tree 未提供公开方法，经其内部 store 节点集合实现
 *   （手法同 system/menu/views/SystemMenuView.vue:68-76）
 */
import { computed, onMounted, ref } from 'vue'
import type { TreeInstance } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getQualInfoTreeApi,
  listQualInfoByUpApi,
  removeQualInfoApi,
  type QualTreeNode
} from '@/api/car-qual'
import {
  canRemoveQualNode,
  formatQualTree,
  formatQualTreeWithRoot,
  isRealQualNode,
  resolveUpAptitudeId
} from '../composables/fuelQualPure'
import QualInfoEditDialog from '../components/QualInfoEditDialog.vue'

/**
 * el-tree 内部 store 访问形状
 * Element Plus 2.x 未暴露 expandAll/collapseAll 公开方法，此处经其内部 store 节点集合实现
 * （store 与 Node.expand/collapse 长期存在，手法同 system/menu/views/SystemMenuView.vue:74-79）
 */
interface ElTreeStoreAccess {
  store?: { _getAllNodes?: () => Array<{ expand: () => void; collapse: () => void }> }
}

/** 树数据（含虚拟根） */
const treeData = ref<QualTreeNode[]>([])
/** 当前选中的真实资质节点（虚拟根点击后置空） */
const selectedMenu = ref<QualTreeNode | null>(null)
const treeRef = ref<TreeInstance | null>(null)

/** 编辑弹窗状态 */
const editorModalShow = ref(false)
const editorMode = ref<'top' | 'sub' | 'edit'>('top')

/** 全量加载资质树（对齐旧 :178-188 getInfoList，expanded 初始为 true） */
async function loadTree(expanded = true) {
  try {
    const res = await getQualInfoTreeApi({ upAptitudeId: 0 })
    treeData.value = formatQualTreeWithRoot(res.subAptitudes, expanded)
  } catch {
    treeData.value = formatQualTreeWithRoot([], expanded)
  } finally {
    selectedMenu.value = null
  }
}

/**
 * 全部展开 / 全部折叠（el-tree 无公开 expandAll/collapseAll）
 * Element Plus 2.x 稳定内部结构，手法同 role-auth/components/MenuAuthTreePanel.vue
 */
function setAllNodesExpanded(expanded: boolean) {
  const store = (treeRef.value as ElTreeStoreAccess | null)?.store
  const nodes = store?._getAllNodes?.() ?? []
  nodes.forEach((node) => (expanded ? node.expand() : node.collapse()))
}

/** 节点点击：仅真实节点参与选中，并经 listByUp 刷新子级（复刻旧 :316-330） */
async function handleNodeClick(node: QualTreeNode) {
  selectedMenu.value = isRealQualNode(node) ? node : null
  try {
    // T-0066 返工项 3：显式判空归算上级 ID，`?? 0` 不防空串（Jackson null -> ''）
    const children = await listQualInfoByUpApi({
      upAptitudeId: resolveUpAptitudeId(node.aptitudeId)
    })
    node.children = formatQualTree(children, true)
  } catch {
    // 刷新失败保留既有子级
  }
}

/** 添加顶级（对齐旧 :209-219 onAdd('top')） */
function handleAddTop() {
  editorMode.value = 'top'
  editorModalShow.value = true
}

/** 添加子级（对齐旧 :209-219 onAdd('sub')） */
function handleAddSub() {
  if (!selectedMenu.value) return
  editorMode.value = 'sub'
  editorModalShow.value = true
}

/** 编辑（对齐旧 :221-231 onEdit：回填选中节点同名字段） */
function handleEdit() {
  if (!selectedMenu.value) return
  editorMode.value = 'edit'
  editorModalShow.value = true
}

/** 删除（对齐旧 :233-253：子级拦截 + 确认 + 成功后清空选中并刷新） */
async function handleDelete() {
  const node = selectedMenu.value
  if (!node) return
  if (!canRemoveQualNode(node)) {
    ElMessage.error('请先删除子级资质信息！')
    return
  }
  try {
    await ElMessageBox.confirm(`您确认删除资质信息【${node.aptitudeName}】吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeQualInfoApi({ aptitudeId: node.aptitudeId ?? '' })
  ElMessage.success('删除成功！')
  await loadTree()
}

/** 刷新（对齐旧 :332-334 onRefresh） */
function handleRefresh() {
  void loadTree()
}

/** 编辑弹窗保存成功：清空选中并整树刷新（对齐旧 :286-311 的 selectedMenu=null + getInfoList(0)） */
async function handleSaved() {
  await loadTree()
}

/** 子级新增时的上级名称（弹窗标题用） */
const parentName = computed(() => selectedMenu.value?.aptitudeName ?? '')

onMounted(() => {
  void loadTree()
})
</script>

<template>
  <div class="qual-info-view">
    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAddTop">添加顶级</el-button>
          <el-button type="primary" :disabled="!selectedMenu" @click="handleAddSub"
            >添加子级</el-button
          >
          <el-button type="primary" :disabled="!selectedMenu" @click="handleEdit">编辑</el-button>
          <el-button type="danger" :disabled="!selectedMenu" @click="handleDelete">删除</el-button>
          <el-button type="primary" @click="setAllNodesExpanded(true)">全部展开</el-button>
          <el-button type="primary" @click="setAllNodesExpanded(false)">全部折叠</el-button>
          <el-button type="success" @click="handleRefresh">刷新</el-button>
        </div>
      </div>

      <el-tree
        ref="treeRef"
        :data="treeData"
        node-key="aptitudeId"
        :props="{ label: 'title', children: 'children' }"
        default-expand-all
        highlight-current
        :expand-on-click-node="false"
        class="qual-tree"
        @node-click="handleNodeClick"
      />
    </div>

    <QualInfoEditDialog
      v-model="editorModalShow"
      :mode="editorMode"
      :parent-name="parentName"
      :parent-id="selectedMenu?.aptitudeId ?? ''"
      :editing="selectedMenu"
      @saved="handleSaved()"
    />
  </div>
</template>

<style scoped lang="scss">
.table-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.qual-tree {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
