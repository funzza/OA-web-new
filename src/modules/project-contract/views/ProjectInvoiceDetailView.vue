<script setup lang="ts">
/**
 * 开票信息详情（T-0034，/project/invoice）
 * 对照旧 src/views/project/InvoiceDetail.vue（766 行）：
 * - 列表/筛选/分页/批量删除（旧 :137-333,580-701）
 * - 模板下载/导入（旧 :542-574）
 * - 返回导航按来源路由解析（LI-113 ②，替代旧 :532-536 固定 /project/contract）
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  delInvoiceApi,
  downloadInvoiceTemplateApi,
  importInvoiceApi,
  pageInvoiceApi,
  type ConbookInvoiceItem
} from '@/api/project/contract'
import { useDict } from '@/components/dict/useDict'
import InvoiceFilterBar from '../components/InvoiceFilterBar.vue'
import InvoiceTable from '../components/InvoiceTable.vue'
import InvoiceEditDialog from '../components/InvoiceEditDialog.vue'
import ExcelImportButton from '../components/ExcelImportButton.vue'
import { buildInvoiceQueryParams, createInvoiceQueryForm } from '../composables/contractQueryPure'
import { resolveBackToContractRoute, toNumber } from '../composables/useProjectContractPure'
import type { InvoiceQueryForm } from '../types'

const route = useRoute()
const router = useRouter()
const queryForm = ref<InvoiceQueryForm>(createInvoiceQueryForm())
const list = ref<ConbookInvoiceItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const importing = ref(false)
const selectedRows = ref<ConbookInvoiceItem[]>([])
const dialogVisible = ref(false)
const editingRow = ref<ConbookInvoiceItem | null>(null)
const conbookId = computed(() => String(route.query.conbookId ?? ''))

const { items: invoiceCateItems } = useDict('custom', 'invoiceCate')

async function loadList() {
  loading.value = true
  try {
    const res = await pageInvoiceApi(
      buildInvoiceQueryParams(queryForm.value, conbookId.value, pageNo.value, pageSize.value)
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
  Object.assign(queryForm.value, createInvoiceQueryForm())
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

function openEdit(row: ConbookInvoiceItem) {
  editingRow.value = row
  dialogVisible.value = true
}

async function onDelete(row: ConbookInvoiceItem | null) {
  const ids = row ? [row.invoiceId] : selectedRows.value.map((item) => item.invoiceId)
  if (ids.length === 0) {
    ElMessage.warning('请选择要删除的开票信息')
    return
  }
  try {
    await ElMessageBox.confirm('确定要删除选择的开票金额吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  await delInvoiceApi(ids)
  ElMessage.success('删除成功！')
  pageNo.value = 1
  await loadList()
}

async function onDownloadTemplate() {
  await downloadInvoiceTemplateApi()
  ElMessage.success('模板下载成功')
}

async function onImport(file: File) {
  importing.value = true
  try {
    await importInvoiceApi(file)
    ElMessage.success('导入成功！')
    await loadList()
  } finally {
    importing.value = false
  }
}

function openProject() {
  // 旧 InvoiceDetail.vue:506 仅取路由 query 的 projectId（StmConbookInvoiceMapper 不返回 row.projectId，恒 undefined）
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
  <div class="invoice-view">
    <InvoiceFilterBar
      v-model="queryForm"
      :invoice-cate-options="invoiceCateItems"
      @search="onSearch"
      @reset="onReset"
    />
    <div class="toolbar">
      <el-button type="success" @click="openAdd">新增</el-button>
      <el-button type="danger" :disabled="selectedRows.length === 0" @click="onDelete(null)">
        批量删除
      </el-button>
      <el-button type="success" @click="onDownloadTemplate">下载模板</el-button>
      <ExcelImportButton :loading="importing" @select="onImport" />
      <el-button type="success" class="back-button" @click="goBack">返回</el-button>
    </div>
    <InvoiceTable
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
    <InvoiceEditDialog
      v-model="dialogVisible"
      :row="editingRow"
      :conbook-id="conbookId"
      :invoice-cate-options="invoiceCateItems"
      @saved="loadList"
    />
  </div>
</template>

<style scoped lang="scss">
.invoice-view {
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
