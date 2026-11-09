<script setup lang="ts">
/**
 * 物资类别设置（T-0027，/drp/goodsTypeSettings）
 * 对照旧前端 src/views/drp/GoodsTypeSetting.vue（242 行）
 *
 * - 工具栏：添加顶级 / 添加子级 / 编辑 / 删除 / 全部展开 / 全部折叠 / 刷新（旧 :9-17）
 * - 树：v-tree 改为 el-tree，typeId > 0 才可选（旧 :208-215 treeSel）
 * - 弹窗：物资类别名称（旧 :28-35）
 * - 接口：GET /drp/goodstype/typeTree|save|update|remove（契约零改动）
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
import { formatGoodsTypeTree } from '../composables/drpMaterialPure'
import DrpGoodsTypeTreePanel from '../components/DrpGoodsTypeTreePanel.vue'

const loading = ref(false)
const treeData = ref<GoodsTypeNode[]>([])
const selectedMenu = ref<GoodsTypeNode | null>(null)
/** 全部展开/折叠（旧 onCollapsed，GoodsTypeSetting.vue:221-235） */
const expandAll = ref(true)

/** 编辑态回填：selectedMenu 可能为空，用可写 computed 兜底 */
const selectedMenuTypeName = computed({
  get: () => selectedMenu.value?.typeName ?? '',
  set: (val: string) => {
    if (selectedMenu.value) selectedMenu.value.typeName = val
  }
})

const editorVisible = ref(false)
const isEdit = ref(false)
const addType = ref<'top' | 'sub'>('top')
const editorTitle = ref('')
const typeName = ref('')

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
  typeName.value = ''
  if (type === 'sub' && selectedMenu.value) {
    editorTitle.value = `物资类别新增【上级类型：${selectedMenu.value.typeName}】`
  } else {
    editorTitle.value = '物资类别新增【顶级物资类别】'
  }
}

function onEdit() {
  editorTitle.value = '物资类别编辑'
  isEdit.value = true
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
    await removeGoodsTypeApi(node.typeId as number | string)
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
    if (!node.typeName || !node.typeName.length) {
      ElMessage.warning('请输入物资类别名称')
      return
    }
    try {
      await updateGoodsTypeApi({
        typeId: node.typeId as number | string,
        typeName: node.typeName as string
      })
      ElMessage.success('修改成功！')
      selectedMenu.value = null
      editorVisible.value = false
      await loadTree()
    } catch {
      // 保持弹窗打开
    }
    return
  }

  if (!typeName.value || !typeName.value.length) {
    ElMessage.warning('请输入物资类别名称')
    return
  }
  const upTypeId = addType.value === 'top' ? 0 : (selectedMenu.value?.typeId ?? 0)
  try {
    await saveGoodsTypeApi({ upTypeId: upTypeId as number, typeName: typeName.value })
    ElMessage.success('保存成功！')
    typeName.value = ''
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

    <OaDialog
      v-model="editorVisible"
      :title="editorTitle"
      width="480px"
      :append-to-body="false"
      @confirm="onEditorConfirm"
    >
      <el-form label-width="120px">
        <el-form-item v-if="isEdit" label="物资类别名称：" required>
          <el-input v-model="selectedMenuTypeName" maxlength="50" />
        </el-form-item>
        <el-form-item v-else label="物资类别名称：" required>
          <el-input v-model="typeName" maxlength="50" />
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
