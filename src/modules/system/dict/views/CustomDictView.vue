<script setup lang="ts">
/**
 * 自定义字典管理页（/system/userdict，T-0014）
 * 对照旧前端：src/views/system/dict/user/UserDict.vue 及其 key/value 子组件
 * 结构与 SystemDictView.vue（系统字典页）完全一致，差异仅三处：
 * 1. 接口全部换 custom 系列（/custom/dict/*），两个弹窗 mode="custom"（新建 KEY 默认排序 9）；
 * 2. isAdmin 权限控制（LI-069）：非管理员隐藏 KEY「添加」按钮与操作列编辑/删除
 *    （旧 user/key/DictKeyGrid.vue:10,34,155-158,190-194）；
 * 3. 右侧字典值支持多选与「批量删除」（旧 user/value/DictValGrid.vue:10,285-320）。
 * LI-069：未选字典 KEY 不发 pageDictVal；KEY 重新加载/刷新清除选中并清空右侧；
 *         补齐 KEY「刷新」按钮并重置搜索条件；修改失败提示「修改失败！」
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import DictKeyPanel from '../components/DictKeyPanel.vue'
import DictValPanel from '../components/DictValPanel.vue'
import DictKeyEditDialog from '../components/DictKeyEditDialog.vue'
import DictValEditDialog from '../components/DictValEditDialog.vue'
import {
  deleteUserDictKeyApi,
  deleteUserDictValApi,
  deleteUserDictValBatchApi,
  pageUserDictKeyApi,
  pageUserDictValApi,
  type DictKeyItem,
  type DictValItem
} from '@/api/sys/dict'
import { useAuthStore } from '@/stores/auth'
import { buildDictValBatchIds, shouldLoadDictVal } from '../composables/dictPure'
import {
  createDictKeyQuery,
  createDictValQuery,
  NO_SELECTED_KEY_ID,
  type DictKeyQueryModel,
  type DictValQueryModel
} from '../types'

const authStore = useAuthStore()

/** 是否管理员：非管理员隐藏自定义字典 KEY 增删改（LI-069，旧 user/key/DictKeyGrid.vue:155-158） */
const isAdmin = computed(() => Boolean(authStore.userInfo?.isAdmin))

/** 字典 KEY 查询与列表状态 */
const keyQuery = reactive<DictKeyQueryModel>(createDictKeyQuery())
const keyList = ref<DictKeyItem[]>([])
const keyTotal = ref(0)
const keyLoading = ref(false)

/** 字典值查询与列表状态 */
const valQuery = reactive<DictValQueryModel>(createDictValQuery())
const valList = ref<DictValItem[]>([])
const valTotal = ref(0)
const valLoading = ref(false)
const selectedVals = ref<DictValItem[]>([])

/** 当前选中的字典 KEY（-1 表示未选，旧 UserDict.vue:39 初值） */
const selectedKeyId = ref<number | string>(NO_SELECTED_KEY_ID)

/** 弹窗状态 */
const keyDialogVisible = ref(false)
const editingKeyRow = ref<DictKeyItem | null>(null)
const valDialogVisible = ref(false)
const editingValRow = ref<DictValItem | null>(null)

/** 清空右侧字典值列表与勾选（LI-069） */
function clearValData() {
  valList.value = []
  valTotal.value = 0
  valQuery.pageNo = 1
  selectedVals.value = []
}

/** 加载 KEY 分页：加载后清除选中并清空右侧（LI-069，旧 UserDict.vue:138-143） */
async function loadKeyData() {
  keyLoading.value = true
  try {
    const res = await pageUserDictKeyApi({ ...keyQuery })
    keyList.value = res.list || []
    keyTotal.value = res.total || 0
  } catch {
    keyList.value = []
    keyTotal.value = 0
  } finally {
    keyLoading.value = false
    selectedKeyId.value = NO_SELECTED_KEY_ID
    clearValData()
  }
}

/** 加载字典值分页：未选 KEY 不发请求（LI-069 空查防火墙） */
async function loadValData() {
  if (!shouldLoadDictVal(selectedKeyId.value)) {
    clearValData()
    return
  }
  valLoading.value = true
  try {
    const res = await pageUserDictValApi({ ...valQuery, keyId: selectedKeyId.value })
    valList.value = res.list || []
    valTotal.value = res.total || 0
  } catch {
    valList.value = []
    valTotal.value = 0
  } finally {
    valLoading.value = false
  }
}

/* ------------------------------ 字典 KEY ------------------------------ */

function handleKeyRowClick(row: DictKeyItem) {
  selectedKeyId.value = row.keyId
  valQuery.pageNo = 1
  loadValData()
}

function handleKeySearch() {
  keyQuery.pageNo = 1
  loadKeyData()
}

/** 刷新：重置搜索关键字与页码（LI-069，对齐旧 user/key/DictKeyGrid.vue:288-293） */
function handleKeyRefresh() {
  keyQuery.keyName = ''
  keyQuery.pageNo = 1
  loadKeyData()
}

function handleKeyPaginationChange(params: { pageNo: number; pageSize: number }) {
  keyQuery.pageNo = params.pageNo
  keyQuery.pageSize = params.pageSize
  loadKeyData()
}

function handleKeyAdd() {
  editingKeyRow.value = null
  keyDialogVisible.value = true
}

function handleKeyEdit(row: DictKeyItem) {
  editingKeyRow.value = row
  keyDialogVisible.value = true
}

async function handleKeyDelete(row: DictKeyItem) {
  try {
    await ElMessageBox.confirm(`您确认删除字典【${row.keyName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteUserDictKeyApi(row.keyId)
    ElMessage.success('删除成功！')
  } catch {
    ElMessage.error('删除失败！')
    return
  }
  keyQuery.pageNo = 1
  loadKeyData()
}

/** 保存后重新加载（参数不变，旧 UserDict.vue:113-114 reloadType=1） */
function handleKeySaved() {
  loadKeyData()
}

/* ------------------------------ 字典值 ------------------------------ */

function handleValPaginationChange(params: { pageNo: number; pageSize: number }) {
  valQuery.pageNo = params.pageNo
  valQuery.pageSize = params.pageSize
  loadValData()
}

function handleValSelectionChange(rows: DictValItem[]) {
  selectedVals.value = rows
}

function handleValAdd() {
  editingValRow.value = null
  valDialogVisible.value = true
}

function handleValEdit(row: DictValItem) {
  editingValRow.value = row
  valDialogVisible.value = true
}

async function handleValDelete(row: DictValItem) {
  try {
    await ElMessageBox.confirm(`您确认删除字典值【${row.valueName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteUserDictValApi(row.valueId)
    ElMessage.success('删除成功！')
  } catch {
    ElMessage.error('删除失败！')
    return
  }
  valQuery.pageNo = 1
  loadValData()
}

/** 刷新：参数不变重新加载（旧 user/value/DictValGrid.vue:358-362） */
function handleValRefresh() {
  loadValData()
}

/**
 * 批量删除（旧 user/value/DictValGrid.vue:10,285-320）
 * 面板「批量删除」按钮由 DictValPanel 在未选 KEY 时禁用；未勾选字典值时在此空守卫，
 * 不弹确认框、不发请求，对齐旧版「未勾选禁用」语义
 */
async function handleValBatchDelete() {
  if (selectedVals.value.length === 0) return
  try {
    await ElMessageBox.confirm('您确认删除选中的信息吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  try {
    await deleteUserDictValBatchApi(buildDictValBatchIds(selectedVals.value))
    ElMessage.success('删除成功！')
  } catch {
    ElMessage.error('删除失败！')
    return
  }
  selectedVals.value = []
  valQuery.pageNo = 1
  loadValData()
}

function handleValSaved() {
  loadValData()
}

onMounted(() => {
  loadKeyData()
})
</script>

<template>
  <div class="dict-workspace">
    <div class="dict-panels">
      <DictKeyPanel
        class="dict-panel"
        :loading="keyLoading"
        :list="keyList"
        :total="keyTotal"
        :page-no="keyQuery.pageNo"
        :page-size="keyQuery.pageSize"
        :key-name="keyQuery.keyName"
        :selected-key-id="selectedKeyId"
        :show-actions="isAdmin"
        @row-click="handleKeyRowClick"
        @add="handleKeyAdd"
        @edit="handleKeyEdit"
        @delete="handleKeyDelete"
        @refresh="handleKeyRefresh"
        @search="handleKeySearch"
        @update:key-name="(val: string) => (keyQuery.keyName = val)"
        @pagination-change="handleKeyPaginationChange"
      />
      <DictValPanel
        class="dict-panel"
        :loading="valLoading"
        :list="valList"
        :total="valTotal"
        :page-no="valQuery.pageNo"
        :page-size="valQuery.pageSize"
        :selected-key-id="selectedKeyId"
        :selectable="true"
        @add="handleValAdd"
        @edit="handleValEdit"
        @delete="handleValDelete"
        @refresh="handleValRefresh"
        @batch-delete="handleValBatchDelete"
        @selection-change="handleValSelectionChange"
        @pagination-change="handleValPaginationChange"
      />
    </div>

    <DictKeyEditDialog
      v-model="keyDialogVisible"
      mode="custom"
      :key-row="editingKeyRow"
      @saved="handleKeySaved"
    />
    <DictValEditDialog
      v-model="valDialogVisible"
      mode="custom"
      :selected-key-id="selectedKeyId"
      :val-row="editingValRow"
      @saved="handleValSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.dict-workspace {
  height: 100%;
}

.dict-panels {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
}

@media (max-width: 992px) {
  .dict-panels {
    grid-template-columns: 1fr;
  }
}
</style>
