<script setup lang="ts">
/**
 * 地域管理主视图（T-0016，/system/area）
 * 对照旧前端：src/views/system/area/Area.vue:1-267
 * - 根节点「系统区域」无 areaId，点击不选中；省份挂根节点 children，子级展开时懒加载
 * - 懒加载采用 el-tree 原生 lazy/load：旧 Area.vue:239-253 在 v-tree 点击节点时加载下级区域，
 *   而 el-tree 将 children 为空的节点判定为叶子（element-plus model/node.mjs:258 updateLeafState），
 *   不渲染展开箭头，@node-expand 无法触发；lazy 模式下 el-tree 以节点 loaded 标记防重复加载，
 *   与旧代码「节点上的标记字段防重复加载」语义一致
 * - 编辑时传选中节点拷贝且 addType 为 top，即不改变上级区域（旧 Area.vue:156-165）
 */
import { nextTick, reactive, ref } from 'vue'
import type { LoadFunction } from 'element-plus'
import { Plus, Edit, Delete, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import AreaEditDialog from '../components/AreaEditDialog.vue'
import {
  listProvinceApi,
  listSubAreaApi,
  removeAreaApi,
  type AreaItem
} from '@/api/system/entConfig'
import { buildAreaTreeData, type AreaTreeNodeView } from '../composables/entConfigPure'
import type { AreaAddType } from '../types'

/** 「系统区域」根节点（无 areaId，点击不选中；对齐旧 Area.vue:70-77，expanded 默认展开） */
const rootNode = reactive<AreaTreeNodeView>({
  areaId: '',
  areaName: '系统区域',
  title: '系统区域',
  children: [],
  expanded: true
})

/** el-tree 数据（lazy 模式下首层 load 结果即顶层可见节点） */
const treeData = ref<AreaTreeNodeView[]>([rootNode])
/** 重建 el-tree 的 key（重载整棵树时递增，触发懒加载重新执行） */
const treeKey = ref(0)
/** 默认展开节点 key（根节点 areaId 为空串，加载完成后赋值以自动展开根节点） */
const expandedKeys = ref<string[]>([])

/** 当前选中区域（无 areaId 的根节点不计入选中） */
const selectedArea = ref<AreaItem | null>(null)

/** 区域编辑弹窗状态 */
const dialogVisible = ref(false)
const areaRow = ref<AreaItem | null>(null)
const addType = ref<AreaAddType>('top')

/** 加载省份并挂到根节点（旧 Area.vue:114-124） */
async function loadProvinces(resolve: (data: AreaTreeNodeView[]) => void) {
  try {
    const list = await listProvinceApi()
    // 树为空时根节点展示空状态文案（旧 Area.vue:118）
    rootNode.areaName = list && list.length ? '系统区域' : '区域管理【尚未配置】'
    resolve(buildAreaTreeData(list))
  } catch {
    resolve([])
  }
}

/** 加载下级区域（旧 Area.vue:239-253 loadSubNodes，展开时按 areaId 查询） */
async function loadSubArea(areaId: number | string, resolve: (data: AreaTreeNodeView[]) => void) {
  try {
    const list = await listSubAreaApi(areaId)
    resolve(buildAreaTreeData(list, false))
  } catch {
    resolve([])
  }
}

/**
 * el-tree 懒加载
 * 依据 element-plus tree-store.mjs:27-33：lazy 模式下首层 load 收到的是内部根节点（node.level === 0），
 * resolve 的结果即顶层数据，故此处挂「系统区域」根节点；根节点展开时再次触发 load（node.level === 1、
 * data.areaId 为空串）才加载省份，从而保证省份挂在根节点之下
 */
const loadNode: LoadFunction = (node, resolve) => {
  if (node.level === 0) {
    resolve([rootNode])
    nextTick(() => {
      // 根节点默认展开（对齐旧 Area.vue:74 root.expanded=true），触发省份懒加载
      expandedKeys.value = ['']
    })
    return
  }
  const data = node.data
  if (!data.areaId) {
    loadProvinces(resolve)
    return
  }
  loadSubArea(data.areaId, resolve)
}

/** 节点点击：有 areaId 才记为选中，根节点清空选中（旧 Area.vue:176-182） */
function handleNodeClick(data: AreaTreeNodeView) {
  selectedArea.value = data && data.areaId ? data : null
}

/** 添加顶级 */
function handleAddTop() {
  areaRow.value = null
  addType.value = 'top'
  dialogVisible.value = true
}

/** 添加子级（需选中节点，旧 Area.vue:128-138） */
function handleAddSub() {
  areaRow.value = null
  addType.value = 'sub'
  dialogVisible.value = true
}

/** 编辑：传选中节点拷贝，addType 保持 top 即不改变上级（旧 Area.vue:156-165） */
function handleEdit() {
  if (!selectedArea.value) return
  areaRow.value = { ...selectedArea.value }
  addType.value = 'top'
  dialogVisible.value = true
}

/** 删除（旧 Area.vue:141-153） */
async function handleDelete() {
  const area = selectedArea.value
  if (!area) return
  try {
    await ElMessageBox.confirm(`您确认删除区域【${area.areaName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeAreaApi(area.areaId)
  ElMessage.success('删除成功！')
  reloadTree()
}

/** 弹窗保存完成：重载整棵树 */
function handleSaved() {
  reloadTree()
}

/** 重载整棵树：清空选中并重建 el-tree（重建后经首层 load 重新挂载根节点并默认展开） */
function reloadTree() {
  selectedArea.value = null
  expandedKeys.value = []
  treeKey.value += 1
}
</script>

<template>
  <div class="system-area-view">
    <div class="tree-card">
      <div class="panel-toolbar">
        <el-button type="primary" :icon="Plus" @click="handleAddTop">添加顶级</el-button>
        <el-button type="primary" :icon="Plus" :disabled="!selectedArea" @click="handleAddSub">
          添加子级
        </el-button>
        <el-button :icon="Edit" :disabled="!selectedArea" @click="handleEdit">编辑</el-button>
        <el-button type="danger" :icon="Delete" :disabled="!selectedArea" @click="handleDelete">
          删除
        </el-button>
        <el-button :icon="Refresh" @click="reloadTree">刷新</el-button>
      </div>

      <el-tree
        :key="treeKey"
        lazy
        :data="treeData"
        node-key="areaId"
        :default-expanded-keys="expandedKeys"
        :load="loadNode"
        @node-click="handleNodeClick"
      >
        <template #default="{ data }">
          <span class="tree-node-label">{{ data.areaName }}</span>
        </template>
      </el-tree>
    </div>

    <AreaEditDialog
      v-model="dialogVisible"
      :area-row="areaRow"
      :add-type="addType"
      :selected-area="selectedArea"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.tree-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.tree-node-label {
  font-size: var(--font-size-small);
  color: var(--text);
}
</style>
