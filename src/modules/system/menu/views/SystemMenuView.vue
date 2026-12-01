<script setup lang="ts">
/**
 * 系统菜单管理主视图（/system/menu）
 * - 工具栏：添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新 + 菜单名称搜索
 * - 虚拟根「系统菜单」：无数据时标题为「系统菜单【尚未配置】」
 * - 节点点击仅真实菜单节点（有 menuId）参与选中
 * - 状态圆点：有效绿色 / 无效红色，虚拟根不渲染
 */
import { computed, onMounted, ref, watch } from 'vue'
import { Delete, Edit, Expand, Fold, Plus, Refresh, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TreeInstance } from 'element-plus'
import { deleteSmMenuApi, listSmMenuApi, type SmMenuItem } from '@/api/sys/menu'
import {
  filterMenuTree,
  formatMenuTree,
  isRealMenuNode,
  stripMenuTreeProps,
  toStateFlag
} from '../composables/menuPure'
import type { MenuTreeNodeView } from '../types'
import MenuEditDialog from '../components/MenuEditDialog.vue'
import MenuDetailPanel from '../components/MenuDetailPanel.vue'

/**
 * el-tree 内部 store 访问形状
 * Element Plus 2.x 未暴露 expandAll/collapseAll 公开方法，此处经其内部 store 节点集合实现
 * （store 与 Node.expand/collapse 长期存在，手法同 role-auth/components/MenuAuthTreePanel.vue）
 */
interface ElTreeStoreAccess {
  store?: { _getAllNodes?: () => Array<{ expand: () => void; collapse: () => void }> }
}

/** 全量菜单树（含虚拟根，formatMenuTree 结果） */
const treeData = ref<MenuTreeNodeView[]>([])
/** 当前选中的真实菜单节点（虚拟根点击后置空） */
const selectedMenu = ref<MenuTreeNodeView | null>(null)

/** 编辑弹窗状态 */
const editorModalShow = ref(false)
const editorTitle = ref('菜单编辑')
const addType = ref<'top' | 'sub' | 'edit'>('top')
const parentMenu = ref<MenuTreeNodeView | null>(null)
/** 编辑回填行（已剥离树结构临时属性的菜单行数据） */
const editingRow = ref<SmMenuItem | null>(null)

/** 搜索：searchword 为输入值，filterKeyword 为已应用值（回车或点「搜索」后生效） */
const searchword = ref('')
const filterKeyword = ref('')

const loading = ref(false)
const treeRef = ref<TreeInstance | null>(null)

/** 树渲染数据：无关键字用全量，否则按名称过滤（保留命中节点及其祖先链） */
const displayTree = computed<MenuTreeNodeView[]>(() =>
  filterKeyword.value ? filterMenuTree(treeData.value, filterKeyword.value) : treeData.value
)

/** 加载菜单树 */
async function loadData() {
  loading.value = true
  try {
    const list = await listSmMenuApi()
    treeData.value = formatMenuTree(Array.isArray(list) ? list : [])
  } catch {
    treeData.value = formatMenuTree([])
  } finally {
    loading.value = false
    // 加载后清空选中
    selectedMenu.value = null
  }
}

/** 全部展开 / 全部折叠（el-tree 未提供公开方法，经其内部 store 节点集合实现） */
function setAllNodesExpanded(expanded: boolean) {
  const store = (treeRef.value as ElTreeStoreAccess | null)?.store
  const nodes = store?._getAllNodes?.() ?? []
  nodes.forEach((node) => (expanded ? node.expand() : node.collapse()))
}

/** 搜索：应用关键字 */
function handleSearch() {
  filterKeyword.value = searchword.value.trim()
}

/** 清空关键字即时恢复全量，无需再按回车 */
watch(searchword, (val) => {
  if (!val.trim()) {
    filterKeyword.value = ''
  }
})

/** 节点点击：仅真实菜单节点参与选中 */
function handleNodeClick(node: MenuTreeNodeView) {
  selectedMenu.value = isRealMenuNode(node) ? node : null
}

/**
 * 状态圆点语义类：有效 → 绿色、无效 → 红色、其他值不渲染
 * 颜色一律取自设计令牌，零硬编码；
 * 后端 Jackson null -> ""，空串经 toStateFlag 归一为 null，
 * 严禁裸 Number("") === 0 把空值误判为「无效」红点
 */
function nodeStateClass(node: MenuTreeNodeView): string {
  const state = toStateFlag(node.state)
  if (state === 1) return 'menu-node-dot--enabled'
  if (state === 0) return 'menu-node-dot--disabled'
  return ''
}

/** 添加顶级菜单 */
function handleAddTop() {
  addType.value = 'top'
  parentMenu.value = null
  editingRow.value = null
  editorTitle.value = '菜单编辑【顶级菜单】'
  editorModalShow.value = true
}

/** 添加子级菜单 */
function handleAddSub() {
  if (!selectedMenu.value) return
  addType.value = 'sub'
  parentMenu.value = selectedMenu.value
  editingRow.value = null
  editorTitle.value = `菜单编辑【上级菜单：${selectedMenu.value.menuName}】`
  editorModalShow.value = true
}

/** 编辑菜单：回填前剥离树结构临时属性 */
function handleEdit() {
  if (!selectedMenu.value) return
  addType.value = 'edit'
  parentMenu.value = null
  editingRow.value = stripMenuTreeProps(selectedMenu.value)
  editorTitle.value = '菜单编辑'
  editorModalShow.value = true
}

/** 删除菜单 */
async function handleDelete() {
  const row = selectedMenu.value
  const menuId = row?.menuId
  if (!menuId) return
  try {
    await ElMessageBox.confirm('您确认删除菜单【' + row.menuName + '】吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteSmMenuApi(menuId)
    ElMessage.success('删除成功！')
  } catch {
    ElMessage.error('删除失败！')
    return
  }
  loadData()
}

/** 保存成功后重新加载并清空选中 */
function handleSaved() {
  loadData()
}

onMounted(() => {
  loadData()
})
</script>

<template>
  <div v-loading="loading" class="system-menu-view">
    <div class="menu-toolbar">
      <el-button type="primary" :icon="Plus" @click="handleAddTop">添加顶级</el-button>
      <el-button type="primary" :icon="Plus" :disabled="!selectedMenu" @click="handleAddSub">
        添加子级
      </el-button>
      <el-button :icon="Edit" :disabled="!selectedMenu" @click="handleEdit">编辑</el-button>
      <el-button type="danger" :icon="Delete" :disabled="!selectedMenu" @click="handleDelete">
        删除
      </el-button>
      <el-button :icon="Expand" @click="setAllNodesExpanded(true)">全部展开</el-button>
      <el-button :icon="Fold" @click="setAllNodesExpanded(false)">全部折叠</el-button>
      <el-button :icon="Refresh" @click="loadData">刷新</el-button>
      <div class="menu-search">
        <el-input
          v-model="searchword"
          class="menu-search-input"
          placeholder="菜单名称"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">搜索</el-button>
      </div>
    </div>

    <div class="menu-split-layout">
      <div class="menu-tree-card">
        <el-tree
          v-if="displayTree.length"
          ref="treeRef"
          :data="displayTree"
          node-key="menuId"
          highlight-current
          :props="{ children: 'children', label: 'title' }"
          default-expand-all
          @node-click="handleNodeClick"
        >
          <template #default="{ data }">
            <span class="menu-node">
              <i v-if="nodeStateClass(data)" class="menu-node-dot" :class="nodeStateClass(data)" />
              <i :class="Number(data.menuType) === 2 ? 'icon-shield' : data.menuIcon" />
              <span class="menu-node-title" :class="{ 'menu-node-hit': data.searched }">
                {{ data.title }}
              </span>
            </span>
          </template>
        </el-tree>
        <div v-else class="menu-tree-empty">
          {{ filterKeyword ? '暂无符合条件的菜单' : '暂无菜单数据' }}
        </div>
      </div>

      <MenuDetailPanel :menu="selectedMenu" @add-sub="handleAddSub" @edit="handleEdit" />
    </div>

    <MenuEditDialog
      v-model="editorModalShow"
      :title="editorTitle"
      :menu-row="editingRow"
      :add-type="addType"
      :selected-menu="parentMenu"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.system-menu-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.menu-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 14px 18px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.menu-split-layout {
  display: grid;
  grid-template-columns: minmax(320px, 1.15fr) minmax(360px, 1fr);
  gap: 16px;
  align-items: start;

  @media (max-width: 992px) {
    grid-template-columns: 1fr;
  }
}

.menu-tree-card {
  padding: 16px 18px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  min-height: 360px;
}

.menu-search {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.menu-search-input {
  width: 180px;
}

.menu-node {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.menu-node-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.menu-node-dot--enabled {
  background-color: var(--green);
}

.menu-node-dot--disabled {
  background-color: var(--red);
}

.menu-node-title {
  color: var(--text);
}

/* 搜索命中高亮：背景用设计令牌，零硬编码色值 */
.menu-node-hit {
  background-color: var(--blue-pale);
}

.menu-tree-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
