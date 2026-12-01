<script setup lang="ts">
/**
 * 合同项目台账 V2（T-0034，/project/contractTest）
 * 对照旧 src/views/project/ContractTest.vue（2207 行）：
 * - 筛选/汇总条/分页/批量删除/导出（旧 :458-777,1868-1970）
 * - 新增/修改/详情/附件管理拆分为子组件与纯函数
 * - 开票/付款穿透带 from=/project/contractTest（任务卡 §6.3 与 LI-113 ②）
 * LI-113 ①：视图仅做状态装配，旧 2207 行超大体拆分为 6 个组件 + 纯函数，全部 ≤400 行。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  delContractApi,
  exportContractApi,
  pageContractApi,
  type ContractItem,
  type ContractRowItem,
  type ContractSummaryItem
} from '@/api/project/contract'
import { useDict } from '@/components/dict/useDict'
import { useAuthStore } from '@/stores/auth'
import ContractStandingFilterBar from '../components/ContractStandingFilterBar.vue'
import ContractStandingSummaryBar from '../components/ContractStandingSummaryBar.vue'
import ContractStandingTable from '../components/ContractStandingTable.vue'
import ContractStandingEditDialog from '../components/ContractStandingEditDialog.vue'
import ContractAttachDialog from '../components/ContractAttachDialog.vue'
import {
  buildContractExportParams,
  buildContractQueryParams,
  createContractQueryForm
} from '../composables/contractQueryPure'
import { decorateContractRows } from '../composables/contractPayloadPure'
import {
  summarizeContractByBigCategory,
  toNumber,
  type ContractCategoryDicts
} from '../composables/useProjectContractPure'
import type { ContractQueryForm } from '../types'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const queryForm = ref<ContractQueryForm>(createContractQueryForm())
const list = ref<ContractRowItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const loadError = ref('')
const exporting = ref(false)
const selectedRows = ref<ContractRowItem[]>([])
const summaryItems = ref<ContractSummaryItem[]>([])
const dialogVisible = ref(false)
const readonly = ref(false)
const editingRow = ref<ContractItem | null>(null)
const attachDialogVisible = ref(false)
const attachContractId = ref<string | number>('')

const { items: humanContract } = useDict('custom', 'humanContract')
const { items: materialContract } = useDict('custom', 'materialContract')
const { items: mechanicalContract } = useDict('custom', 'mechanicalContract')
const { items: otherContract } = useDict('custom', 'otherContract')

const categoryDicts = computed<ContractCategoryDicts>(() => ({
  humanContract: humanContract.value,
  materialContract: materialContract.value,
  mechanicalContract: mechanicalContract.value,
  otherContract: otherContract.value
}))
const summary = computed(() => summarizeContractByBigCategory(summaryItems.value))
const registerName = computed(() => String(authStore.userInfo?.userName ?? ''))

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '合同台账加载失败，请稍后重试'
}

async function loadList() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await pageContractApi(
      buildContractQueryParams(queryForm.value, pageNo.value, pageSize.value, {
        projectId: route.query.projectId
      })
    )
    const pageInfo = res?.pageInfo
    list.value = decorateContractRows(
      Array.isArray(pageInfo?.list) ? pageInfo.list : [],
      pageNo.value,
      pageSize.value
    )
    total.value = toNumber(pageInfo?.total)
    summaryItems.value = Array.isArray(res?.sunContractData) ? res.sunContractData : []
  } catch (err: unknown) {
    // D28 P0-8 / LI-172：记录脱敏异常透传 OaTable 错误态并提供重试入口
    list.value = []
    total.value = 0
    summaryItems.value = []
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
  Object.assign(queryForm.value, createContractQueryForm())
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

function onSummarySelect(bigCategory: string) {
  queryForm.value.contractBigCategory = bigCategory
  queryForm.value.contractCategory = ''
  onSearch()
}

function openAdd() {
  editingRow.value = null
  readonly.value = false
  dialogVisible.value = true
}

function openEdit(row: ContractRowItem) {
  editingRow.value = row
  readonly.value = false
  dialogVisible.value = true
}

function openDetail(row: ContractRowItem) {
  editingRow.value = row
  readonly.value = true
  dialogVisible.value = true
}

async function onDelete(row: ContractRowItem | null) {
  const ids = row ? [row.contractId] : selectedRows.value.map((item) => item.contractId)
  if (ids.length === 0) {
    ElMessage.warning('请选择要删除的合同台账')
    return
  }
  try {
    await ElMessageBox.confirm(row ? '确定要删除该条数据吗?' : '确定要删除选中的数据吗?', '提示', {
      type: 'warning'
    })
  } catch {
    return
  }
  await delContractApi(ids)
  ElMessage.success('删除成功！')
  pageNo.value = 1
  await loadList()
}

async function onExport() {
  exporting.value = true
  try {
    await exportContractApi(buildContractExportParams(queryForm.value))
    ElMessage.success('导出成功')
  } finally {
    exporting.value = false
  }
}

function openProject(row: ContractRowItem) {
  void router.push({ path: '/project/detail', query: { projectId: String(row.projectId ?? '') } })
}

function openAttach(row: ContractRowItem) {
  attachContractId.value = row.contractId
  attachDialogVisible.value = true
}

function openInvoice(row: ContractRowItem) {
  void router.push({
    path: '/project/invoice',
    query: {
      // V2 台账无 conbookId 字段（后端 ContractVo 未定义），按合同ID 透传开票/付款上下文
      conbookId: String(row.contractId),
      projectId: String(row.projectId ?? ''),
      projectName: String(row.projectName ?? ''),
      contractPrice: String(row.contractPrice ?? ''),
      from: '/project/contractTest'
    }
  })
}

function openTicket(row: ContractRowItem) {
  void router.push({
    path: '/project/ticket',
    query: {
      // V2 台账无 conbookId 字段（后端 ContractVo 未定义），按合同ID 透传开票/付款上下文
      conbookId: String(row.contractId),
      projectId: String(row.projectId ?? ''),
      projectName: String(row.projectName ?? ''),
      contractPrice: String(row.contractPrice ?? ''),
      from: '/project/contractTest'
    }
  })
}

onMounted(() => {
  void loadList()
})

watch(
  () => route.query.projectId,
  () => {
    pageNo.value = 1
    void loadList()
  }
)
</script>

<template>
  <div class="standing-view">
    <ContractStandingFilterBar
      v-model="queryForm"
      :category-dicts="categoryDicts"
      @search="onSearch"
      @reset="onReset"
    />
    <ContractStandingSummaryBar
      :summary="summary"
      :active-big-category="queryForm.contractBigCategory"
      @select="onSummarySelect"
    />
    <ContractStandingTable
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
      @edit="openEdit"
      @detail="openDetail"
      @delete="onDelete"
      @open-attach="openAttach"
      @open-invoice="openInvoice"
      @open-ticket="openTicket"
      @retry="loadList"
    >
      <template #toolbar-left>
        <div class="toolbar">
          <el-button type="primary" plain @click="openAdd">新增</el-button>
          <el-button
            type="danger"
            plain
            :disabled="selectedRows.length === 0"
            @click="onDelete(null)"
          >
            批量删除
          </el-button>
          <el-button :loading="exporting" @click="onExport">导出</el-button>
        </div>
      </template>
    </ContractStandingTable>
    <ContractStandingEditDialog
      v-model="dialogVisible"
      :row="editingRow"
      :readonly="readonly"
      :category-dicts="categoryDicts"
      :register-name="registerName"
      @saved="loadList"
    />
    <ContractAttachDialog
      v-model="attachDialogVisible"
      :contract-id="attachContractId"
      @refresh="loadList"
    />
  </div>
</template>

<style scoped lang="scss">
.standing-view {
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
