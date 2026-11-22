<script setup lang="ts">
/**
 * 项目保证金台账主视图（T-0033，/project/deposit）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/Deposit.vue:78-151（列表态）、:384-522（查询/删除/分页）、
 *   :394-421（getPageDeposit：起止日旧版经 formatTimeStamp 转毫秒时间戳）
 * LI-112④：导出由 window.open 拼 ?token= 改为 Blob 鉴权下载
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  outPutDepositApi,
  pageDepositApi,
  removeDepositApi,
  removeDepositBatchApi
} from '@/api/project/ledger'
import type { DepositItem } from '@/api/project/ledgerTypes'
import { DEFAULT_DEPOSIT_QUERY } from '../types'
import DepositEditDialog from '../components/deposit/DepositEditDialog.vue'
import { formatDateSafe, toLegacyTimestamp } from '../composables/useProjectLedgerPure'

const router = useRouter()

/** 筛选条件（旧 depositParam 的 UI 绑定字段） */
const search = reactive({
  projectName: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 Deposit.vue:169-176 的 paramData） */
const page = reactive({ ...DEFAULT_DEPOSIT_QUERY })

const loading = ref(false)
const depositList = ref<DepositItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 新增/编辑弹窗 */
const dialogVisible = ref(false)
const editingDeposit = ref<DepositItem | null>(null)

/** 构建查询参数（旧 getPageDeposit：起止日转毫秒时间戳，本页特有） */
function buildQuery() {
  return {
    ...page,
    projectName: search.projectName,
    projectId: '',
    startTime: toLegacyTimestamp(search.startTime),
    endTime: toLegacyTimestamp(search.endTime)
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageDepositApi(buildQuery())
    depositList.value = res.list || []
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
  Object.assign(page, DEFAULT_DEPOSIT_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as DepositItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingDeposit.value = null
  dialogVisible.value = true
}

function handleEdit(row: DepositItem) {
  editingDeposit.value = row
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete(id!=0)：确认文案「您确认删除该条数据?」） */
async function handleDelete(row: DepositItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条数据?', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeDepositApi(row.seqId ?? '')
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  page.pageNo = 1
  void loadData()
}

/** 批量删除（旧 onDelete(0)：确认文案「您确认要删除选中的数据?」） */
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
  await removeDepositBatchApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  page.pageNo = 1
  void loadData()
}

/** 导出（LI-112④：Blob 鉴权下载，不拼明文 token） */
async function handleExport() {
  await outPutDepositApi()
}

/** 项目名称跳项目详情（旧 onScan，关联 T-0032 路由） */
function onScan(projectId: string | number | undefined) {
  if (projectId === '' || projectId === null || projectId === undefined) return
  void router.push({ path: '/project/detail', query: { projectId: String(projectId) } })
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="project-deposit-view">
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
      :list="depositList"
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
          <el-button @click="handleExport">导出</el-button>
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
      <el-table-column label="登记日期" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.regDate) }}</template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column prop="depositTypeName" label="保证金类型" min-width="120" />
      <el-table-column prop="subOwnerDeposit" label="提交业主保证金" min-width="130" />
      <el-table-column prop="returnOwnerDeposit" label="业主归还金额" min-width="130" />
      <el-table-column prop="approvalAmount" label="公司审批支付金额" min-width="140" />
      <el-table-column prop="guaranteeAmount" label="提供保函金额" min-width="130" />
      <el-table-column prop="collectDeposit" label="收取保证金" min-width="120" />
      <el-table-column prop="returnBankAmount" label="保函归还银行退回保证金" min-width="170" />
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" min-width="100" />
      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <DepositEditDialog v-model="dialogVisible" :deposit="editingDeposit" @saved="loadData" />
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
