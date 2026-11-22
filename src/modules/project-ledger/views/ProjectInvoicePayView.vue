<script setup lang="ts">
/**
 * 发票付款台账主视图（T-0033，/project/invoicepay）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/InvoicePay.vue:415-535（列表态）、:1052-1073（分页查询与汇总）、
 *   :1104-1137（查询/重置/新增）、:1456-1486（删除）
 * LI-112③：旧导出按钮误指 /project/finance/outPutDeposit 且后端无发票导出接口，新仓移除；
 * LI-112③：旧死方法 getDetail()（:1022-1046）不迁移；:1062 残留 debugger 不迁移。
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  delInvoiceApi,
  getInvoiceApi,
  getInvoiceAttachsApi,
  removeInvoiceAttachApi
} from '@/api/project/ledger'
import type { InvoicePayItem } from '@/api/project/ledgerTypes'
import { DEFAULT_INVOICE_QUERY } from '../types'
import InvoicePayEditDialog from '../components/invoicepay/InvoicePayEditDialog.vue'
import LedgerAttachDialog from '../components/LedgerAttachDialog.vue'
import { formatDateSafe } from '../composables/useProjectLedgerPure'

const router = useRouter()

/** 筛选条件（旧 invoiceParam 的 UI 绑定字段） */
const search = reactive({
  projectName: '',
  signatory: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 InvoicePay.vue:583-592 的 paramData，taxShopName/projectId 为冗余字段） */
const page = reactive({ ...DEFAULT_INVOICE_QUERY })

const loading = ref(false)
const invoiceList = ref<InvoicePayItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 汇总数据（旧 invoiceAccount/totalFinalAccount/payMoney，取自响应 invoiceData） */
const summary = reactive({
  invoiceAccount: '',
  finalAccount: '',
  payMoney: ''
})

/** 防御后端 Jackson null -> "" 及缺失 invoiceData，三项全空时隐藏整条汇总栏 */
const hasSummaryData = computed(
  () => summary.invoiceAccount !== '' || summary.finalAccount !== '' || summary.payMoney !== ''
)

function normalizeSummaryValue(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return ''
  return String(val).trim()
}

/** 新增/编辑/详情弹窗 */
const dialogVisible = ref(false)
const editingInvoice = ref<InvoicePayItem | null>(null)
const detailReadonly = ref(false)

/** 附件弹窗 */
const attachDialogVisible = ref(false)
const attachRowId = ref<string | number>('')

function buildQuery() {
  return {
    ...page,
    projectName: search.projectName,
    signatory: search.signatory,
    taxShopName: '',
    projectId: '',
    startTime: search.startTime,
    endTime: search.endTime
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await getInvoiceApi(buildQuery())
    invoiceList.value = res.list || []
    total.value = res.total || 0
    selectedIds.value = []
    const invoiceData = res.invoiceData || {}
    summary.invoiceAccount = normalizeSummaryValue(invoiceData.invoiceAccount)
    summary.finalAccount = normalizeSummaryValue(invoiceData.finalAccount)
    summary.payMoney = normalizeSummaryValue(invoiceData.payMoney)
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(search, { projectName: '', signatory: '', startTime: '', endTime: '' })
  Object.assign(page, DEFAULT_INVOICE_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as InvoicePayItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingInvoice.value = null
  detailReadonly.value = false
  dialogVisible.value = true
}

function handleEdit(row: InvoicePayItem) {
  editingInvoice.value = row
  detailReadonly.value = false
  dialogVisible.value = true
}

/** 详情（旧 onDetail：isEdit=false 只读态） */
function handleDetail(row: InvoicePayItem) {
  editingInvoice.value = row
  detailReadonly.value = true
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete(id!=0)：单条也传数组） */
async function handleDelete(row: InvoicePayItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条数据?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delInvoiceApi([row.seqId ?? ''])
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  page.pageNo = 1
  void loadData()
}

/** 批量删除（旧 onDelete(0)） */
async function handleBatchDelete() {
  if (selectedIds.value.length === 0) return
  try {
    await ElMessageBox.confirm('您确认要删除选中的数据?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delInvoiceApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  page.pageNo = 1
  void loadData()
}

/** 附件弹窗（旧 onAddAttach：查询 + 勾选批量删除） */
function handleAttach(row: InvoicePayItem) {
  attachRowId.value = row.seqId ?? ''
  attachDialogVisible.value = true
}

function onScan(projectId: string | number | undefined) {
  if (projectId === '' || projectId === null || projectId === undefined) return
  void router.push({ path: '/project/detail', query: { projectId: String(projectId) } })
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="project-invoice-pay-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="项目名称：">
        <el-input
          v-model="search.projectName"
          placeholder="输入关键字查询"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="签约方：">
        <el-input v-model="search.signatory" placeholder="" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="登记日期：">
        <el-date-picker
          v-model="search.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="search.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束日期"
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <div v-if="hasSummaryData" class="summary-bar">
      <span class="summary-bar__title">发票台账汇总数据</span>
      <span>
        发票总额：<strong class="summary-bar__value">{{ summary.invoiceAccount || '—' }}</strong>
        <template v-if="summary.invoiceAccount !== ''"> 元</template>；
      </span>
      <span>
        结算总额：<strong class="summary-bar__value">{{ summary.finalAccount || '—' }}</strong>
        <template v-if="summary.finalAccount !== ''"> 元</template>；
      </span>
      <span>
        付款总额：<strong class="summary-bar__value">{{ summary.payMoney || '—' }}</strong>
        <template v-if="summary.payMoney !== ''"> 元</template>；
      </span>
    </div>

    <OaTable
      :list="invoiceList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNo"
      :page-size="page.pageSize"
      :page-sizes="[10]"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">新增</el-button>
          <el-button type="danger" :disabled="selectedIds.length === 0" @click="handleBatchDelete">
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="45" reserve-selection />
      <el-table-column
        type="index"
        :index="(idx: number) => (page.pageNo - 1) * page.pageSize + idx + 1"
        label="序号"
        width="60"
        align="center"
      />
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button link type="primary" @click="handleAttach(row)">附件</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="登记日期" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.registerTime) }}</template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="应税服务（商品）名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="handleDetail(row)">
            {{ row.taxShopName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column prop="contractNo" label="合同编号" min-width="140" show-overflow-tooltip />
      <el-table-column prop="contractPrice" label="合同价" min-width="100" />
      <el-table-column
        prop="contractAppoint"
        label="结算方式"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column label="签订时间" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.contractDate) }}</template>
      </el-table-column>
      <el-table-column prop="signatory" label="签约方" min-width="120" show-overflow-tooltip />
      <el-table-column prop="invoiceAccount" label="发票金额" min-width="100" />
      <el-table-column prop="finalAccount" label="结算金额" min-width="100" />
      <el-table-column prop="payMoney" label="付款金额" min-width="100" />
      <el-table-column prop="taxRate" label="税率（%）" min-width="90" />
      <el-table-column label="付款日期" width="100" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.payDate, 'YYYY-MM') }}</template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column prop="registerName" label="登记人" min-width="90" />
    </OaTable>

    <InvoicePayEditDialog
      v-model="dialogVisible"
      :invoice="editingInvoice"
      :readonly="detailReadonly"
      @saved="loadData"
    />

    <LedgerAttachDialog
      v-model="attachDialogVisible"
      title="台账附件"
      :row-id="attachRowId"
      :load-attachs="getInvoiceAttachsApi"
      :remove-attachs="removeInvoiceAttachApi"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-date,
:deep(.query-date.el-date-editor.el-input) {
  width: 150px;
}

.summary-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 20px;
  margin-bottom: 16px;
  padding: 12px 20px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
  font-size: var(--font-size-small);
  color: var(--text);

  &__title {
    font-weight: 600;
    color: var(--blue);
  }

  &__value {
    color: var(--red);
  }
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
