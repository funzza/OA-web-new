<script setup lang="ts">
/**
 * 项目资金台账主视图（T-0033，/project/account）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Account.vue:300-447（列表态）、:787-943（查询/删除/分页）、
 *   :849-854（导出）、:944-1063（附件弹窗与删除）
 * 本页查询起止日旧版原样传字符串（:814-815 时间戳转换被注释），pageSize 固定 5。
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  getAccountAttachsApi,
  outPutAccountApi,
  pageAccountApi,
  removeAccountApi,
  removeAccountAttachApi,
  removeAccountBatchApi
} from '@/api/project/ledger'
import type { AccountItem } from '@/api/project/ledgerTypes'
import { DEFAULT_ACCOUNT_QUERY } from '../types'
import AccountEditDialog from '../components/account/AccountEditDialog.vue'
import LedgerAttachDialog from '../components/LedgerAttachDialog.vue'
import { formatDateSafe } from '../composables/useProjectLedgerPure'

const router = useRouter()

/** 筛选条件（旧 accountParam 的 UI 绑定字段） */
const search = reactive({
  projectName: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 Account.vue:503-510 的 paramData，pageSize 固定 5） */
const page = reactive({ ...DEFAULT_ACCOUNT_QUERY })

const loading = ref(false)
const accountList = ref<AccountItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 新增/编辑/详情弹窗 */
const dialogVisible = ref(false)
const editingAccount = ref<AccountItem | null>(null)
const detailReadonly = ref(false)

/** 附件弹窗 */
const attachDialogVisible = ref(false)
const attachRowId = ref<string | number>('')

function buildQuery() {
  return {
    ...page,
    projectName: search.projectName,
    projectId: '',
    startTime: search.startTime,
    endTime: search.endTime
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageAccountApi(buildQuery())
    accountList.value = res.list || []
    total.value = res.total || 0
    selectedIds.value = []
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(search, { projectName: '', startTime: '', endTime: '' })
  Object.assign(page, DEFAULT_ACCOUNT_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as AccountItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingAccount.value = null
  detailReadonly.value = false
  dialogVisible.value = true
}

function handleEdit(row: AccountItem) {
  editingAccount.value = row
  detailReadonly.value = false
  dialogVisible.value = true
}

/** 详情（旧 onDetail：isEdit=false 只读态） */
function handleDetail(row: AccountItem) {
  editingAccount.value = row
  detailReadonly.value = true
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete：确认文案「您确认删除该条数据?」） */
async function handleDelete(row: AccountItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条数据?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeAccountApi(row.seqId ?? '')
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
  await removeAccountBatchApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  page.pageNo = 1
  void loadData()
}

/** 导出（LI-112④ Blob 下载） */
async function handleExport() {
  await outPutAccountApi()
}

/** 附件弹窗（旧 onAddAttach：查询 + 勾选批量删除） */
function handleAttach(row: AccountItem) {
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
  <div class="project-account-view">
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

    <OaTable
      :list="accountList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNo"
      :page-size="page.pageSize"
      :page-sizes="[5]"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button @click="handleExport">导出</el-button>
          <el-button type="primary" @click="handleAdd">新增</el-button>
          <el-button type="danger" :disabled="selectedIds.length === 0" @click="handleBatchDelete">
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="45" reserve-selection />
      <el-table-column label="序号" width="70" align="center">
        <template #default="{ row, $index }">
          <el-button link type="primary" @click="handleDetail(row)">
            {{ (page.pageNo - 1) * page.pageSize + $index + 1 }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button link type="primary" @click="handleAttach(row)">附件</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="日期" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.regDate) }}</template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column prop="currOwnerMeasure" label="业主本次计量" min-width="120" />
      <el-table-column prop="totalOwnerMeasure" label="业主累计计量" min-width="120" />
      <el-table-column prop="currOwnerPay" label="业主本次支付" min-width="120" />
      <el-table-column prop="totalOwnerPay" label="业主累计支付" min-width="120" />
      <el-table-column prop="receivableManageFee" label="应收管理费(万元)" min-width="140" />
      <el-table-column prop="finalManageFee" label="实收管理费(万元)" min-width="130" />
      <el-table-column prop="totalManageFee" label="累计实收管理费(万元)" min-width="160" />
      <el-table-column prop="parentFee" label="收取母体资质费(万元)" min-width="160" />
      <el-table-column prop="collectPayroll" label="收取派驻人工资(万元)" min-width="170" />
      <el-table-column prop="externalFee" label="收取外经证费用(万元)" min-width="170" />
      <el-table-column prop="otherFee" label="其他" min-width="100" show-overflow-tooltip />
      <el-table-column prop="approvalAmount" label="公司审批后支付" min-width="130" />
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" min-width="100" />
    </OaTable>

    <AccountEditDialog
      v-model="dialogVisible"
      :account="editingAccount"
      :readonly="detailReadonly"
      @saved="loadData"
    />

    <LedgerAttachDialog
      v-model="attachDialogVisible"
      title="项目资金台账附件"
      :row-id="attachRowId"
      :load-attachs="getAccountAttachsApi"
      :remove-attachs="removeAccountAttachApi"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.query-date {
  width: 170px;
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
