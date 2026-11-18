<script setup lang="ts">
/**
 * 物资类别设置（T-0027，/drp/goodsTypeSettings）
 * 对照旧前端 src/views/drp/GoodsTypeSetting.vue（242 行）
 *
 * - 工具栏：添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新（旧 :9-17）
 * - 树：v-tree 改为 el-tree，typeId > 0 才可选（旧 :208-215 treeSel）
 * - 弹窗：物资类别名称（旧 :28-35）
 * - 接口：GET /drp/goodstype/typeTree|save|update|remove（契约零改动）
 *
 * T-0066 返工项 1（取消编辑残留脏改名）：编辑弹窗改用名称草稿 ref，
 * 取消不再把未保存的改名写回树节点（旧 GoodsTypeSetting.vue:30 缺陷复刻清零）。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  fetchGoodsTypeTreeApi,
  removeGoodsTypeApi,
  saveGoodsTypeApi,
  updateGoodsTypeApi,
  type GoodsTypeNode
} from '@/api/drp-material'
import { formatGoodsTypeTree, resolvePrimaryId } from '../composables/drpMaterialPure'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'

const loading = ref(false)
const treeData = ref<GoodsTypeNode[]>([])
const selectedMenu = ref<GoodsTypeNode | null>(null)
/** 全部展开/折叠（旧 onCollapsed，GoodsTypeSetting.vue:221-235） */
const expandAll = ref(true)

const editorVisible = ref(false)
const isEdit = ref(false)
const addType = ref<'top' | 'sub'>('top')
const editorTitle = ref('')
/**
 * 弹窗名称输入草稿（T-0066 返工项 1）
 * 旧实现以可写 computed 直接原地改写树节点 selectedMenu.typeName
 * （复刻旧 GoodsTypeSetting.vue:30 `v-model="selectedMenu && selectedMenu.typeName"`
 * 的缺陷）：改名后点「取消」关窗，树节点与后续重开「编辑 / 添加子级」
 * 的标题均残留未保存的脏改名。
 * 现统一为草稿 ref：onAdd 置 ''、onEdit 拷入 selectedMenu.typeName，
 * 仅保存成功后刷新树并关窗；取消不改动树节点。
 */
const typeNameDraft = ref('')

async function loadTree(expanded = true) {
  loading.value = true
  expandAll.value = expanded
  try {
    const res = await fetchGoodsTypeTreeApi()
    const subTypes = Array.isArray(res?.subTypes) ? res.subTypes : []
    treeData.value = formatGoodsTypeTree(subTypes, expanded)
  } catch {
    treeData.value = []
  } finally {
    loading.value = false
  }
}

function onAdd(type: 'top' | 'sub') {
  editorVisible.value = true
  addType.value = type
  isEdit.value = false
  typeNameDraft.value = ''
  if (type === 'sub' && selectedMenu.value) {
    editorTitle.value = `物资类别新增【上级类型：${selectedMenu.value.typeName}】`
  } else {
    editorTitle.value = '物资类别新增【顶级物资类别】'
  }
}

function onEdit() {
  editorTitle.value = '物资类别编辑'
  isEdit.value = true
  typeNameDraft.value = selectedMenu.value?.typeName ?? ''
  editorVisible.value = true
}

async function onDelete() {
  const node = selectedMenu.value
  if (!node) return
  try {
    await ElMessageBox.confirm(`您确认删除物资类别【${node.typeName}】吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await removeGoodsTypeApi(resolvePrimaryId(node.typeId))
    ElMessage.success('删除成功！')
    selectedMenu.value = null
    await loadTree()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

async function onEditorConfirm() {
  if (isEdit.value) {
    const node = selectedMenu.value
    if (!node) return
    if (!typeNameDraft.value || !typeNameDraft.value.length) {
      ElMessage.warning('请输入物资类别名称')
      return
    }
    try {
      await updateGoodsTypeApi({
        typeId: resolvePrimaryId(node.typeId),
        typeName: typeNameDraft.value
      })
      ElMessage.success('修改成功！')
      typeNameDraft.value = ''
      selectedMenu.value = null
      editorVisible.value = false
      await loadTree()
    } catch {
      // 保持弹窗打开
    }
    return
  }

  if (!typeNameDraft.value || !typeNameDraft.value.length) {
    ElMessage.warning('请输入物资类别名称')
    return
  }
  // 顶级新增固定 upTypeId=0；子级新增取选中节点主键，
  // 空串/null（后端 null 序列化为 ""）一律归一为 0，严禁把空串当有效上级 ID
  const upTypeId = addType.value === 'top' ? 0 : resolvePrimaryId(selectedMenu.value?.typeId)
  try {
    await saveGoodsTypeApi({ upTypeId, typeName: typeNameDraft.value })
    ElMessage.success('保存成功！')
    typeNameDraft.value = ''
    selectedMenu.value = null
    editorVisible.value = false
    await loadTree()
  } catch {
    // 保持弹窗打开
  }
}

function onNodeClick(node: GoodsTypeNode) {
  selectedMenu.value = Number(node.typeId) > 0 ? node : null
}

const canOperate = computed(() => Boolean(selectedMenu.value))

onMounted(() => {
  void loadTree()
})
</script>

<template>
  <div class="goods-type-settings">
    <div class="page-card">
      <div class="page-toolbar">
        <el-button type="primary" @click="onAdd('top')">添加顶级</el-button>
        <el-button type="primary" :disabled="!canOperate" @click="onAdd('sub')">添加子级</el-button>
        <el-button :disabled="!canOperate" @click="onEdit">编辑</el-button>
        <el-button type="danger" :disabled="!canOperate" @click="onDelete">删除</el-button>
        <el-button @click="loadTree(true)">全部展开</el-button>
        <el-button @click="loadTree(false)">全部折叠</el-button>
        <el-button type="success" @click="loadTree()">刷新</el-button>
      </div>

      <div v-loading="loading" class="tree-wrap">
        <DrpGoodsTypeTreePanel
          :tree-data="treeData"
          :expand-all="expandAll"
          height="520px"
          @node-click="onNodeClick"
        />
      </div>
    </div>

    <OaDialog v-model="editorVisible" :title="editorTitle" width="480px" @confirm="onEditorConfirm">
      <el-form label-width="120px">
        <el-form-item label="物资类别名称：" required>
          <el-input v-model="typeNameDraft" maxlength="50" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.goods-type-settings {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.page-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.tree-wrap {
  height: 560px;
}
</style>
