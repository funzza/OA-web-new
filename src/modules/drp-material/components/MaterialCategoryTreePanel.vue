<script setup lang="ts">
/**
 * 材料类别树面板（可复用，T-0027）
 * 对照旧前端 src/views/material/MaterialCategory.vue（305 行）
 * 旧组件以 6 个 show* 属性被三处复用：
 * - 材料类别页（全部按钮显示）
 * - 材料字典"选择类别"弹窗（MaterialCatalog.vue:296-303，showCheckBox=true）
 * - 材料分解表左侧分类树（MaterialDecompose.vue:9-17，showCheckBox=true）
 *
 * 旧 expandAllNodes/recursiveExpand 直接操作 $refs.tree.store.nodesMap
 * （Element Plus 已不暴露该内部结构），新仓改为受控 expandedKeys。
 *
 * T-0066：
 * - 编辑弹窗移除内联挂载属性（appendToBody=false），改由默认 teleport 渲染；
 * - check 事件判定移除 never 强转，改为 String 主键比对；
 * - 新增/编辑弹窗改为 editorName 草稿 + 打开时全量重置（必查⑤）：
 *   旧实现把输入框直接 v-model 到 selectedMenu.categoryName，取消编辑也会
 *   让未保存的改名残留在树节点上；且旧 onAdd 不清空 categoryName，
 *   连续新增会继承上一条输入。
 *
 * T-0066 返工（外部审查 P1）：节点主键改走 resolvePrimaryId 判空助手，
 * 空串/null（后端 Jackson null -> ""）一律归一为 0，严防把 "" 当有效主键
 * 提交至 MaterialCategoryController 的 Long.valueOf 触发 NumberFormatException
 * （addCate:32 / updateCate:60 / deleteCategory:78）。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addMaterialCategoryApi,
  deleteMaterialCategoryApi,
  fetchMaterialCategoryTreeApi,
  updateMaterialCategoryApi
} from '@/api/drp-material'
import {
  MATERIAL_CATEGORY_ROOT,
  formatMaterialCategoryTree,
  resolvePrimaryId
} from '../composables/drpMaterialPure'
import type { MaterialCategoryNode } from '@/api/drp-material'

withDefaults(
  defineProps<{
    showAddButton?: boolean
    showEditButton?: boolean
    showDeleteButton?: boolean
    showRefreshButton?: boolean
    /** 搜索框（旧 showSelectButton） */
    showSelectButton?: boolean
    /** 复选框模式（旧 showCheckBox） */
    showCheckBox?: boolean
  }>(),
  {
    showAddButton: true,
    showEditButton: true,
    showDeleteButton: true,
    showRefreshButton: true,
    showSelectButton: true,
    showCheckBox: false
  }
)

const emit = defineEmits<{
  (e: 'category-selected', node: MaterialCategoryNode | null): void
}>()

/** el-tree check 事件第二参数（Element Plus CheckedInfo，TreeKey = string | number） */
interface TreeCheckedInfo {
  checkedKeys?: Array<number | string>
}

const loading = ref(false)
const treeData = ref<MaterialCategoryNode[]>([])
/** 全部展开/折叠开关：既控制节点 expanded 字段，也作为 el-tree 的 key 后缀强制重挂载，
 *  避免依赖 Element Plus 内部 store（旧 $refs.tree.store.nodesMap 已不可用） */
const expandAll = ref(true)
const selectedMenu = ref<MaterialCategoryNode | null>(null)
const searchWord = ref('')

const editorVisible = ref(false)
const isEdit = ref(false)
const addType = ref<'top' | 'sub'>('top')
const editorTitle = ref('')
/** 弹窗名称输入草稿：新增/编辑打开时全量重置，不直接写树节点（必查⑤） */
const editorName = ref('')

const treeRef = ref<{
  filter: (value: string) => void
  setCheckedNodes: (nodes: MaterialCategoryNode[]) => void
} | null>(null)
/** 后端返回的原始子级，用于切换展开态时重新格式化 */
let rawSubCate: MaterialCategoryNode[] = []

const fullTree = computed<MaterialCategoryNode[]>(() => [
  { ...MATERIAL_CATEGORY_ROOT, children: treeData.value }
])

/**
 * 节点主键（T-0066 返工）：空串按缺失处理并归一为 0，
 * 避免把 "" 当主键提交给后端 Long.valueOf（addCate:32 / updateCate:60）。
 */
function nodeId(node: MaterialCategoryNode | null): number | string {
  return resolvePrimaryId(node?.categoryId, 0)
}

function applyFormat(expanded: boolean) {
  treeData.value = formatMaterialCategoryTree(rawSubCate, expanded)
}

async function loadTree() {
  loading.value = true
  try {
    const res = await fetchMaterialCategoryTreeApi()
    rawSubCate = Array.isArray(res?.subCate) ? res.subCate : []
    applyFormat(expandAll.value)
  } catch {
    rawSubCate = []
    treeData.value = []
  } finally {
    loading.value = false
  }
}

/** 打开新增弹窗：全量重置名称草稿（旧 onAdd:154-164） */
function onAdd(type: 'top' | 'sub') {
  isEdit.value = false
  addType.value = type
  editorName.value = ''
  editorTitle.value =
    type === 'sub' && selectedMenu.value
      ? `材料类型新增【上级类型:${selectedMenu.value.categoryName}】`
      : '材料类型新增【顶级材料类型】'
  editorVisible.value = true
}

/** 打开编辑弹窗：以当前节点名称初始化草稿（旧 onEdit:251-255） */
function onEdit() {
  isEdit.value = true
  editorName.value = selectedMenu.value?.categoryName ?? ''
  editorTitle.value = '材料类型编辑'
  editorVisible.value = true
}

async function onDelete() {
  const node = selectedMenu.value
  if (!node) return
  try {
    await ElMessageBox.confirm(`您确认删除材料类型【${node.categoryName}】吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await deleteMaterialCategoryApi(nodeId(node))
    ElMessage.success('删除成功！')
    selectedMenu.value = null
    emit('category-selected', null)
    await loadTree()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onEditorConfirm() {
  const name = editorName.value
  if (!name.length) {
    ElMessage.warning('请输入材料类型名称')
    return
  }
  if (isEdit.value) {
    const menu = selectedMenu.value
    if (!menu) return
    try {
      await updateMaterialCategoryApi({ categoryId: nodeId(menu), categoryName: name })
      ElMessage.success('修改材料类型成功')
      editorName.value = ''
      selectedMenu.value = null
      editorVisible.value = false
      await loadTree()
    } catch {
      // 保持弹窗打开
    }
    return
  }

  // 顶级新增 upCategoryId 固定 0（旧 :193-197）
  const upCategoryId = addType.value === 'top' ? 0 : nodeId(selectedMenu.value)
  try {
    await addMaterialCategoryApi({ upCategoryId, categoryName: name })
    ElMessage.success('添加材料类型成功')
    editorName.value = ''
    selectedMenu.value = null
    editorVisible.value = false
    await loadTree()
  } catch {
    // 保持弹窗打开
  }
}

function onNodeClick(node: MaterialCategoryNode) {
  if (node && node.categoryId && Number(node.categoryId) > 0) {
    selectedMenu.value = node
    emit('category-selected', node)
  } else {
    selectedMenu.value = null
    emit('category-selected', null)
  }
}

/**
 * el-tree 的 check 事件第二参数为 CheckedInfo 对象。
 * 旧 MaterialCategory.vue:240-248 checkChange 在勾选时调用
 * this.$refs.tree.setCheckedNodes([node]) 实现复选框单选互斥，此处等价实现。
 */
function onCheckChange(node: MaterialCategoryNode, checkedInfo: TreeCheckedInfo) {
  const checkedKeys = checkedInfo?.checkedKeys
  const checked = Array.isArray(checkedKeys)
    ? checkedKeys.some((key) => String(key) === String(node.categoryId))
    : Boolean(checkedInfo)
  if (checked) {
    // 单选互斥：仅保留当前节点勾选
    treeRef.value?.setCheckedNodes([node])
    selectedMenu.value = node
    emit('category-selected', node)
  } else {
    selectedMenu.value = null
    emit('category-selected', null)
  }
}

function onSearch() {
  treeRef.value?.filter(searchWord.value)
}

function filterNode(value: string, data: MaterialCategoryNode) {
  if (!value) return true
  return String(data.categoryName ?? '').indexOf(value) !== -1
}

function toggleExpandAll(expand: boolean) {
  expandAll.value = expand
  applyFormat(expand)
}

onMounted(() => {
  void loadTree()
})

defineExpose({ reload: loadTree })
</script>

<template>
  <div class="material-category-panel">
    <div
      v-if="
        showAddButton || showEditButton || showDeleteButton || showRefreshButton || showSelectButton
      "
      class="panel-toolbar"
    >
      <el-button v-if="showAddButton" type="primary" size="small" @click="onAdd('top')"
        >添加顶级</el-button
      >
      <el-button
        v-if="showAddButton"
        type="primary"
        size="small"
        :disabled="!selectedMenu"
        @click="onAdd('sub')"
      >
        添加子级
      </el-button>
      <el-button v-if="showEditButton" size="small" :disabled="!selectedMenu" @click="onEdit"
        >编辑</el-button
      >
      <el-button
        v-if="showDeleteButton"
        type="danger"
        size="small"
        :disabled="!selectedMenu"
        @click="onDelete"
      >
        删除
      </el-button>
      <el-button v-if="showRefreshButton" size="small" @click="loadTree">刷新</el-button>
      <el-button size="small" @click="toggleExpandAll(true)">全部展开</el-button>
      <el-button size="small" @click="toggleExpandAll(false)">全部折叠</el-button>
      <el-input
        v-if="showSelectButton"
        v-model="searchWord"
        class="search-input"
        placeholder="材料类别"
        @keyup.enter="onSearch"
      />
      <el-button v-if="showSelectButton" size="small" @click="onSearch">搜索</el-button>
    </div>

    <div v-loading="loading" class="panel-body">
      <el-tree
        :key="`material-category-tree-${expandAll}`"
        ref="treeRef"
        :data="fullTree"
        node-key="categoryId"
        :props="{ children: 'children', label: 'categoryName' }"
        :expand-on-click-node="false"
        :show-checkbox="showCheckBox"
        check-on-click-node
        check-strictly
        :default-expand-all="expandAll"
        :filter-node-method="filterNode"
        @node-click="onNodeClick"
        @check="onCheckChange"
      >
        <template #default="{ data }">
          <span class="tree-node">{{ data.categoryName }}</span>
        </template>
      </el-tree>
    </div>

    <OaDialog v-model="editorVisible" :title="editorTitle" width="480px" @confirm="onEditorConfirm">
      <el-form label-width="120px">
        <el-form-item label="材料类型名称：" required>
          <el-input v-model="editorName" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.material-category-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.search-input {
  width: 160px;
  max-width: 100%;
}

.panel-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.tree-node {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
