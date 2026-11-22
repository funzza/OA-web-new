<script setup lang="ts">
/**
 * 付款信息详情（T-0034，/project/ticket）
 * 对照旧 src/views/project/TicketDetail.vue（763 行）：
 * - 列表/筛选/分页/批量删除（旧 :137-312,583-696）
 * - 模板下载/导入（旧 :508-535）
 * - 返回导航按来源路由解析（LI-113 ②，替代旧 :541-545 固定 /project/contract）
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  delTakeApi,
  downloadTakeTemplateApi,
  importTakeApi,
  pageTakeApi,
  type ConbookTakeItem
} from '@/api/project/contract'
import TakeFilterBar from '../components/TakeFilterBar.vue'
import TakeTable from '../components/TakeTable.vue'
import TakeEditDialog from '../components/TakeEditDialog.vue'
import ExcelImportButton from '../components/ExcelImportButton.vue'
import { buildTakeQueryParams, createTakeQueryForm } from '../composables/contractQueryPure'
import { resolveBackToContractRoute, toNumber } from '../composables/useProjectContractPure'
import type { TakeQueryForm } from '../types'

const route = useRoute()
const router = useRouter()
const queryForm = ref<TakeQueryForm>(createTakeQueryForm())
const list = ref<ConbookTakeItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const importing = ref(false)
const selectedRows = ref<ConbookTakeItem[]>([])
const dialogVisible = ref(false)
const editingRow = ref<ConbookTakeItem | null>(null)

const conbookId = computed(() => String(route.query.conbookId ?? ''))

async function loadList() {
  loading.value = true
  try {
    const res = await pageTakeApi(
      buildTakeQueryParams(queryForm.value, conbookId.value, pageNo.value, pageSize.value)
    )
    list.value = Array.isArray(res?.list) ? res.list : []
    total.value = toNumber(res?.total)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  void loadList()
}

function onReset() {
  Object.assign(queryForm.value, createTakeQueryForm())
  pageNo.value = 1
  void loadList()
}

function onPageChange(page: number) {
  pageNo.value = page
  void loadList()
}

function onPageSizeChange(size: number) {
  pageSize.value = size
  pageNo.value = 1
  void loadList()
}

function openAdd() {
  editingRow.value = null
  dialogVisible.value = true
}

function openEdit(row: ConbookTakeItem) {
  editingRow.value = row
  dialogVisible.value = true
}

async function onDelete(row: ConbookTakeItem | null) {
  const ids = row ? [row.takeId] : selectedRows.value.map((item) => item.takeId)
  if (ids.length === 0) {
    ElMessage.warning('请选择要删除的付款信息')
    return
  }
  try {
    await ElMessageBox.confirm('确定要删除选择的走票金额吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  await delTakeApi(ids)
  ElMessage.success('删除成功！')
  pageNo.value = 1
  await loadList()
}

async function onDownloadTemplate() {
  await downloadTakeTemplateApi()
  ElMessage.success('模板下载成功')
}

async function onImport(file: File) {
  importing.value = true
  try {
    await importTakeApi(file)
    ElMessage.success('导入成功！')
    await loadList()
  } finally {
    importing.value = false
  }
}

function openProject() {
  // 旧 TicketDetail.vue:483 仅取路由 query 的 projectId（StmConbookTakeMapper 不返回 row.projectId，恒 undefined）
  void router.push({
    path: '/project/detail',
    query: { projectId: String(route.query.projectId ?? '') }
  })
}

function goBack() {
  const historyBack = (router.options.history.state as { back?: string } | undefined)?.back
  const target = resolveBackToContractRoute(
    route.query.from,
    {
      conbookId: route.query.conbookId,
      projectId: route.query.projectId,
      projectName: route.query.projectName,
      contractPrice: route.query.contractPrice
    },
    historyBack
  )
  void router.push(target)
}

onMounted(() => {
  void loadList()
})

watch(
  () => route.query.conbookId,
  () => {
    pageNo.value = 1
    void loadList()
  }
)
</script>

<template>
  <div class="take-view">
    <TakeFilterBar v-model="queryForm" @search="onSearch" @reset="onReset" />
    <div class="toolbar">
      <el-button type="success" @click="openAdd">新增</el-button>
      <el-button type="danger" :disabled="selectedRows.length === 0" @click="onDelete(null)">
        批量删除
      </el-button>
      <el-button type="success" @click="onDownloadTemplate">下载模板</el-button>
      <ExcelImportButton :loading="importing" @select="onImport" />
      <el-button type="success" class="back-button" @click="goBack">返回</el-button>
    </div>
    <TakeTable
      :list="list"
      :total="total"
      :page-no="pageNo"
      :page-size="pageSize"
      :loading="loading"
      @update:page-no="onPageChange"
      @update:page-size="onPageSizeChange"
      @selection-change="selectedRows = $event"
      @open-project="openProject"
      @edit="openEdit"
      @delete="onDelete"
    />
    <TakeEditDialog
      v-model="dialogVisible"
      :row="editingRow"
      :conbook-id="conbookId"
      @saved="loadList"
    />
  </div>
</template>

<style scoped lang="scss">
.take-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}

.back-button {
  margin-left: auto;
}
</style>
