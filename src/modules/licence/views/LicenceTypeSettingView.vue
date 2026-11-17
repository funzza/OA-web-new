<script setup lang="ts">
/**
 * 证照类别设置（T-0028，/licencemanage/typesetting）
 * 对照旧前端：src/views/licenceManage/TypeSetting.vue:1-333
 * 行为对齐：
 * - 公司/个人证照页签切换后重新加载类别树（旧 doSelectItem）；
 * - 树节点标题按 isFree 追加计费信息（旧 formtTreeData:74-103，见 buildCateTreeLabel）；
 * - 新增/修改/删除分别走 GET /licence/cate/info/save|update|remove（旧 store actions）；
 * - 个人证照叶子节点支持「是否计费 + 补贴标准金额」编辑（旧 :52-61）。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  getLicenceCateTreeApi,
  removeLicenceCateApi,
  saveLicenceCateApi,
  updateLicenceCateApi
} from '@/api/licence'
import { IS_FREE_OPTIONS } from '../types'
import {
  filterCateTreeByKeyword,
  formatTypeSettingTreeNodes,
  setCateTreeExpanded,
  type LicenceTreeNode
} from '../composables/licencePure'

/** 证照类别：1 公司证照 / 2 个人证照（旧 licenceType 默认 1） */
const licenceType = ref(1)

/** 类别树节点与展开控制（修复 P1-5：通过 defaultExpandAll + treeRenderKey 驱动 el-tree 展开/折叠） */
const treeNodes = ref<LicenceTreeNode[]>([])
const keyword = ref('')
const loading = ref(false)
const defaultExpandAll = ref(false)
const treeRenderKey = ref(0)

/** 选中的树节点（旧 selectedMenu，根节点「证照类别」不参与选择） */
const selectedMenu = ref<LicenceTreeNode | null>(null)

/** 弹窗状态（旧 editorModalShow / isEdit / addType；修复 P1-5：编辑态使用独立副本避免取消污染树节点内存） */
const dialogVisible = ref(false)
const isEdit = ref(false)
const addType = ref<'top' | 'sub'>('top')
const dialogTitle = ref('证照类型新增【顶级证照类型】')
const cateName = ref('')
const editCateName = ref('')
const editPrice = ref<number | string>('')
const isFreeSelected = ref(0)
const saving = ref(false)

/** 过滤后的树（旧 $refs.tree.searchNodes 语义） */
const filteredTreeNodes = computed(() => filterCateTreeByKeyword(treeNodes.value, keyword.value))

/** 加载类别树（旧 getCateList(0)） */
async function loadTree(expanded = defaultExpandAll.value) {
  loading.value = true
  try {
    const res = await getLicenceCateTreeApi({ upCateId: 0, licenceType: licenceType.value })
    const nodes = formatTypeSettingTreeNodes(res?.subCates)
    defaultExpandAll.value = expanded
    treeNodes.value = setCateTreeExpanded(nodes, expanded)
    treeRenderKey.value += 1
  } finally {
    loading.value = false
  }
}

/** 页签切换（旧 doSelectItem） */
function handleTypeChange(val?: string | number | boolean) {
  licenceType.value = Number(val) === 2 ? 2 : 1
  selectedMenu.value = null
  keyword.value = ''
  void loadTree(false)
}

/** 树节点点击（旧 treeSel：根节点 cateId=0 不选中；修复 P1-5：isFree=2 未设置金额归一为 0 计费） */
function handleTreeNodeClick(node: LicenceTreeNode) {
  if (node.cateId && Number(node.cateId) > 0) {
    selectedMenu.value = node
    isFreeSelected.value = Number(node.isFree) === 1 ? 1 : 0
  } else {
    selectedMenu.value = null
  }
}

/** 添加顶级/子级（旧 onAdd） */
function handleAdd(type: 'top' | 'sub') {
  addType.value = type
  isEdit.value = false
  cateName.value = ''
  isFreeSelected.value = 0
  dialogTitle.value =
    type === 'sub' && selectedMenu.value
      ? `证照类型新增【上级类型：${selectedMenu.value.cateName}】`
      : '证照类型新增【顶级证照类型】'
  dialogVisible.value = true
}

/** 编辑（旧 onEdit；修复 P1-5：深拷贝名称与金额至独立状态，isFree=2 归一为 0） */
function handleEdit() {
  const node = selectedMenu.value
  if (!node) return
  isEdit.value = true
  dialogTitle.value = '证照类型编辑'
  editCateName.value = String(node.cateName ?? '')
  editPrice.value = node.price ?? ''
  isFreeSelected.value = Number(node.isFree) === 1 ? 1 : 0
  dialogVisible.value = true
}

/** 删除（旧 onDelete） */
async function handleDelete() {
  const node = selectedMenu.value
  if (!node) return
  try {
    await ElMessageBox.confirm(`您确认删除证照类型【${node.cateName}】吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await removeLicenceCateApi({ cateId: node.cateId ?? '' })
    ElMessage.success({ message: '删除成功！', duration: 1500 })
    selectedMenu.value = null
    void loadTree()
  } catch {
    // 错误提示由 http 拦截器统一弹出
  }
}

/** 弹窗确定（旧 onEditOk；修复 P1-5：补齐编辑名称非空校验、金额 NaN 数值校验与异常捕获） */
async function handleDialogConfirm() {
  if (isEdit.value) {
    const node = selectedMenu.value
    if (!node) return
    const trimmedEditName = editCateName.value.trim()
    if (!trimmedEditName) {
      ElMessage.warning({ message: '请输入证照类型名称', duration: 1500 })
      return
    }
    const priceText = String(editPrice.value ?? '').trim()
    const priceNum = Number(priceText)
    if (
      Number(node.isLeaf) === 1 &&
      Number(node.licenceType) === 2 &&
      isFreeSelected.value === 0 &&
      (!priceText || Number.isNaN(priceNum) || priceNum <= 0)
    ) {
      ElMessage.warning({ message: '请正确输入该证照计费金额', duration: 1500 })
      return
    }
    const price = isFreeSelected.value === 1 ? 0 : editPrice.value
    saving.value = true
    try {
      await updateLicenceCateApi({
        cateId: node.cateId ?? '',
        cateName: trimmedEditName,
        licenceType: licenceType.value,
        price: price ?? '',
        isFree: isFreeSelected.value
      })
      ElMessage.success({ message: '修改成功！', duration: 1500 })
    } catch {
      return
    } finally {
      saving.value = false
    }
  } else {
    const trimmedName = cateName.value.trim()
    if (!trimmedName) {
      ElMessage.warning({ message: '请输入证照类型名称', duration: 1500 })
      return
    }
    const upCateId = addType.value === 'top' ? 0 : (selectedMenu.value?.cateId ?? '')
    saving.value = true
    try {
      await saveLicenceCateApi({
        upCateId,
        cateName: trimmedName,
        licenceType: licenceType.value
      })
      ElMessage.success({ message: '保存成功！', duration: 1500 })
    } catch {
      return
    } finally {
      saving.value = false
    }
  }
  dialogVisible.value = false
  cateName.value = ''
  editCateName.value = ''
  editPrice.value = ''
  selectedMenu.value = null
  void loadTree()
}

/** 搜索（旧 onSearch） */
function handleSearch() {
  // 客户端树过滤，见 filteredTreeNodes
}

/** 刷新（旧 onRefresh） */
function handleRefresh() {
  selectedMenu.value = null
  void loadTree(false)
}

/** 全部展开/折叠（旧 onCollapsed；修复 P1-5：立即切换 el-tree default-expand-all 并重挂载） */
function handleCollapsed(collapsed: boolean) {
  selectedMenu.value = null
  const expanded = !collapsed
  defaultExpandAll.value = expanded
  treeNodes.value = setCateTreeExpanded(treeNodes.value, expanded)
  treeRenderKey.value += 1
}

onMounted(() => {
  void loadTree(false)
})
</script>

<template>
  <div class="licence-type-setting-view">
    <div class="card type-switch-card">
      <el-radio-group :model-value="licenceType" @change="handleTypeChange">
        <el-radio-button :value="1">公司证照</el-radio-button>
        <el-radio-button :value="2">个人证照</el-radio-button>
      </el-radio-group>
    </div>

    <div class="card toolbar-card">
      <div class="toolbar-actions">
        <el-button type="primary" @click="handleAdd('top')">添加顶级</el-button>
        <el-button type="primary" :disabled="!selectedMenu" @click="handleAdd('sub')"
          >添加子级</el-button
        >
        <el-button type="primary" :disabled="!selectedMenu" @click="handleEdit">编辑</el-button>
        <el-button type="danger" :disabled="!selectedMenu" @click="handleDelete">删除</el-button>
        <el-button type="primary" @click="handleCollapsed(false)">全部展开</el-button>
        <el-button type="primary" @click="handleCollapsed(true)">全部折叠</el-button>
        <el-button type="primary" @click="handleRefresh">刷新</el-button>
      </div>
      <div class="search-box">
        <el-input v-model="keyword" placeholder="证照类别" clearable @keyup.enter="handleSearch" />
        <el-button type="primary" @click="handleSearch">搜索</el-button>
      </div>
    </div>

    <div v-loading="loading" class="card tree-card">
      <el-tree
        :key="treeRenderKey"
        :data="filteredTreeNodes"
        node-key="cateId"
        :default-expand-all="defaultExpandAll"
        :props="{ label: 'title', children: 'children' }"
        :expand-on-click-node="false"
        @node-click="handleTreeNodeClick"
      />
    </div>

    <OaDialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="560px"
      :confirm-loading="saving"
      @confirm="handleDialogConfirm"
    >
      <el-form label-width="140px">
        <el-form-item v-if="isEdit && selectedMenu" label="证照类型名称：" required>
          <el-input v-model="editCateName" placeholder="" />
        </el-form-item>
        <el-form-item v-if="!isEdit" label="证照类型名称：" required>
          <el-input v-model="cateName" placeholder="" />
        </el-form-item>
        <template
          v-if="
            isEdit &&
            selectedMenu &&
            Number(selectedMenu.licenceType) === 2 &&
            Number(selectedMenu.isLeaf) === 1
          "
        >
          <el-form-item label="是否计费" required>
            <el-select v-model="isFreeSelected" placeholder="请选择">
              <el-option
                v-for="item in IS_FREE_OPTIONS"
                :key="item.value"
                :label="item.text"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="证照补贴标准金额">
            <el-input
              v-model="editPrice"
              placeholder="证照补贴标准金额"
              :readonly="isFreeSelected === 1"
            />
          </el-form-item>
        </template>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.type-switch-card,
.toolbar-card,
.tree-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
  margin-bottom: 16px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: 360px;
}

.tree-card {
  min-height: 200px;
}
</style>
