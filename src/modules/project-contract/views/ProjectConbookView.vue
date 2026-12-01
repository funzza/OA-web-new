<script setup lang="ts">
/**
 * 合同项目台账 V1（T-0034，/project/contract）
 * 对照旧 src/views/project/Contract.vue（1018 行）：
 * - 列表筛选/分页/批量删除/导出/模板/导入（旧 :252-448,805-844）
 * - 新增/修改弹窗拆分至 ConbookEditDialog（旧 :15-248,965-1015）
 * - 开票/付款穿透带 from=/project/contract（旧 :786-799）
 * LI-113 ①：旧 1018 行拆分为视图 + 筛选/表格/弹窗/品种编辑器，全部 ≤400 行。
 */
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  delConbookApi,
  downloadConbookTemplateApi,
  exportConbookApi,
  importConbookApi,
  pageConbookApi,
  type ConbookItem,
  type ConbookRowItem
} from '@/api/project/contract'
import ConbookFilterBar from '../components/ConbookFilterBar.vue'
import ConbookTable from '../components/ConbookTable.vue'
import ConbookEditDialog from '../components/ConbookEditDialog.vue'
import ExcelImportButton from '../components/ExcelImportButton.vue'
import { buildConbookQueryParams, createConbookQueryForm } from '../composables/contractQueryPure'
import type { ContractRouteQuery } from '../composables/contractQueryPure'
import { decorateConbookRows } from '../composables/contractPayloadPure'
import { toNumber } from '../composables/useProjectContractPure'
import type { ConbookQueryForm } from '../types'

const route = useRoute()
const router = useRouter()
const queryForm = ref<ConbookQueryForm>(createConbookQueryForm())
const list = ref<ConbookRowItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const loadError = ref('')
const exporting = ref(false)
const importing = ref(false)
const selectedRows = ref<ConbookRowItem[]>([])
const dialogVisible = ref(false)
const editingRow = ref<ConbookItem | null>(null)

/** 路由 query 透传的合同上下文（旧 Contract.vue 从 $route.query 取 projectId/projectName） */
function routeQuery(): ContractRouteQuery {
  return {
    projectId: route.query.projectId,
    projectName: route.query.projectName
  }
}

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '合同台账加载失败，请稍后重试'
}

async function loadList() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await pageConbookApi(
      buildConbookQueryParams(queryForm.value, pageNo.value, pageSize.value, routeQuery())
    )
    list.value = decorateConbookRows(
      Array.isArray(res?.list) ? res.list : [],
      pageNo.value,
      pageSize.value
    )
    total.value = toNumber(res?.total)
  } catch (err: unknown) {
    // D28 P0-8 / LI-172：记录脱敏异常透传给 OaTable 渲染错误态与重试入口，
    // 仍不额外调用 ElMessage.error（由 http 拦截器统一负责）
    list.value = []
    total.value = 0
    loadError.value = resolveLoadError(err)
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  void loadList()
}

function onReset() {
  Object.assign(queryForm.value, createConbookQueryForm())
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

function openEdit(row: ConbookItem) {
  editingRow.value = row
  dialogVisible.value = true
}

async function onDelete(row: ConbookItem | null) {
  const ids = row ? [row.conbookId] : selectedRows.value.map((item) => item.conbookId)
  if (ids.length === 0) {
    ElMessage.warning('请选择要删除的合同台账')
    return
  }
  try {
    await ElMessageBox.confirm('确定要删除选择的合同台账吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  await delConbookApi(ids)
  ElMessage.success('删除成功！')
  pageNo.value = 1
  await loadList()
}

async function onExport() {
  exporting.value = true
  try {
    await exportConbookApi()
    ElMessage.success('导出成功')
  } finally {
    exporting.value = false
  }
}

async function onDownloadTemplate() {
  await downloadConbookTemplateApi()
  ElMessage.success('模板下载成功')
}

async function onImport(file: File) {
  importing.value = true
  try {
    await importConbookApi(file)
    ElMessage.success('导入成功！')
    await loadList()
  } finally {
    importing.value = false
  }
}

function openProject(row: ConbookItem) {
  void router.push({ path: '/project/detail', query: { projectId: String(row.projectId ?? '') } })
}

function openInvoice(row: ConbookItem) {
  void router.push({
    path: '/project/invoice',
    query: {
      conbookId: String(row.conbookId),
      projectId: String(row.projectId ?? ''),
      projectName: String(row.projectName ?? ''),
      contractPrice: String(row.contractPrice ?? ''),
      from: '/project/contract'
    }
  })
}

function openTicket(row: ConbookItem) {
  void router.push({
    path: '/project/ticket',
    query: {
      conbookId: String(row.conbookId),
      projectId: String(row.projectId ?? ''),
      projectName: String(row.projectName ?? ''),
      contractPrice: String(row.contractPrice ?? ''),
      from: '/project/contract'
    }
  })
}

watch(
  () => route.query.projectId,
  () => {
    pageNo.value = 1
    void loadList()
  }
)

onMounted(() => {
  void loadList()
})
</script>

<template>
  <div class="conbook-view">
    <ConbookFilterBar v-model="queryForm" @search="onSearch" @reset="onReset" />
    <ConbookTable
      :list="list"
      :total="total"
      :page-no="pageNo"
      :page-size="pageSize"
      :loading="loading"
      :error="loadError"
      @update:page-no="onPageChange"
      @update:page-size="onPageSizeChange"
      @selection-change="selectedRows = $event"
      @open-project="openProject"
      @open-invoice="openInvoice"
      @open-ticket="openTicket"
      @edit="openEdit"
      @delete="onDelete"
      @retry="loadList"
    >
      <template #toolbar-left>
        <div class="toolbar">
          <el-button type="primary" plain @click="openAdd">新增</el-button>
          <el-button :loading="exporting" @click="onExport">导出</el-button>
          <el-button
            type="danger"
            plain
            :disabled="selectedRows.length === 0"
            @click="onDelete(null)"
          >
            批量删除
          </el-button>
          <el-button @click="onDownloadTemplate">下载模板</el-button>
          <ExcelImportButton :loading="importing" @select="onImport" />
        </div>
      </template>
    </ConbookTable>
    <ConbookEditDialog
      v-model="dialogVisible"
      :row="editingRow"
      :route-project-id="String(route.query.projectId ?? '')"
      :route-project-name="String(route.query.projectName ?? '')"
      @saved="loadList"
    />
  </div>
</template>

<style scoped lang="scss">
.conbook-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
</style>
