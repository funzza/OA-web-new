<script setup lang="ts">
/**
 * 报销费用付款主视图（T-0024，/financialManagement/ReimbursementPayment）
 * 对照旧前端：src/views/financialManagement/ReimbursementPayment.vue:1-410
 * LI-092 落实：
 * - 勾选列使用 :selectable 严格限制仅可付款行（finishState != 1 && 当前用户为出纳 && invalid != 1）
 *  可被单选或表头全选（旧代码表头全选把非当前出纳/已付款行混入 selectedRows 的越权 bug）；
 * - 翻页或重新查询时清空选中行；
 * - 排序逻辑补齐 submitTime 分支（旧 :327-348 的 switch 漏该列，点击无效果）；
 * - 点击查询时将 pageNo 重置为 1
 * 查询交互：旧版为 @input 逐字触发，新实现按仓库标准模式统一为 OaSearchBar 查询/重置按钮
 * 表格：旧版含自定义勾选列与多列自定义排序，OaTable 未暴露 selectable/sort-change，
 * 故使用原生 el-table + el-pagination（先例见 FlowCenterListView.vue:116,215）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { TableInstance } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import {
  finishPaymentTaskApi,
  finishPaymentTaskBatchApi,
  getReimbursementPaymentApi,
  setBankAccountInvalidApi,
  type ReimbursementPaymentItem
} from '@/api/financial'
import {
  buildPaymentQuery,
  buildReimburseFlowUrl,
  collectPayablePaymentRows,
  formatPaymentState,
  isPayablePaymentRow,
  paymentStateTagType,
  sortPaymentRows,
  type PaymentTaskPayload
} from '../composables/financialPure'
import { DEFAULT_PAYMENT_QUERY, PAYMENT_STATE_OPTIONS } from '../types'

const router = useRouter()
const authStore = useAuthStore()

/** 当前登录用户 ID（响应式读取，替代旧 :214 一次性 storage 读取） */
const curUserId = computed(() => authStore.userInfo?.userId ?? '')

const searchKeyword = ref('')
const finishState = ref<string | number>('')

/** 查询参数（对齐旧 :186-190 的 paramData，pageSize 固定 10；finishState '' 全部 / 0 未付款 / 1 已付款） */
const query = reactive<{
  pageNo: number
  pageSize: number
  query: string
  finishState: string | number
}>({ ...DEFAULT_PAYMENT_QUERY })

const loading = ref(false)
const loadError = ref('')
const paymentList = ref<ReimbursementPaymentItem[]>([])
const total = ref(0)

/** 批量付款载荷（仅可付款行、按 wfInstId 去重，LI-092） */
const selectedPayloads = ref<PaymentTaskPayload[]>([])
const tableRef = ref<TableInstance | null>(null)

/** 待付款信息弹窗 */
const dialogVisible = ref(false)
const currentRow = ref<ReimbursementPaymentItem | null>(null)

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '报销费用付款列表加载失败，请稍后重试'
}

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await getReimbursementPaymentApi(buildPaymentQuery(query))
    paymentList.value = res.list || []
    total.value = res.total || 0
  } catch (err: unknown) {
    // D28 P0-8：记录异常并展示 OaErrorState（含重试与一键反馈），禁止静默伪装为空态
    paymentList.value = []
    total.value = 0
    loadError.value = resolveLoadError(err)
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页并清空选中（LI-092） */
function handleSearch() {
  query.pageNo = 1
  query.query = searchKeyword.value
  query.finishState = finishState.value
  clearSelection()
  void loadData()
}

/** 重置：筛选条件回空并回第 1 页 */
function handleReset() {
  searchKeyword.value = ''
  finishState.value = ''
  Object.assign(query, DEFAULT_PAYMENT_QUERY)
  clearSelection()
  void loadData()
}

function handlePageChange(page: number) {
  query.pageNo = page
  clearSelection()
  void loadData()
}

function clearSelection() {
  selectedPayloads.value = []
  tableRef.value?.clearSelection()
}

/** 勾选列可选性：仅可付款行（LI-092，对齐旧 :48,139 的 disabled 条件取反） */
function handleSelectable(row: ReimbursementPaymentItem) {
  return isPayablePaymentRow(row, curUserId.value)
}

/** 选中变化：仅收集可付款行并按 wfInstId 去重（LI-092，替代旧 :385-400 不过滤出纳且重复入队） */
function handleSelectionChange(selection: ReimbursementPaymentItem[]) {
  selectedPayloads.value = collectPayablePaymentRows(selection, curUserId.value)
}

/** 客户端排序（含 submitTime，LI-092；对齐旧 :321-364，作用于当前页数据） */
function handleSortChange(sort: { prop?: string | null; order?: string | null }) {
  paymentList.value = sortPaymentRows(paymentList.value, sort)
}

/** 打开待付款信息弹窗（对齐旧 :252-255） */
function handleEdit(row: ReimbursementPaymentItem) {
  currentRow.value = { ...row }
  dialogVisible.value = true
}

/** 单笔付款（对齐旧 :258-278，补取消确认框的 catch） */
async function handlePay(row: ReimbursementPaymentItem | null) {
  if (!row) return
  try {
    await ElMessageBox.confirm('确认已完成付款吗？（确认后流程会同步完结）', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await finishPaymentTaskApi({
    note: '已完成付款',
    taskId: row.taskId as number | string,
    wfInstId: row.wfInstId as number | string
  })
  ElMessage.success('付款成功')
  dialogVisible.value = false
  clearSelection()
  void loadData()
}

/** 批量付款（对齐旧 :280-292，补取消确认框的 catch） */
async function handleBatchPay() {
  if (selectedPayloads.value.length === 0) return
  try {
    await ElMessageBox.confirm('确认已批量完成付款吗？（确认后流程会同步完结）', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await finishPaymentTaskBatchApi(selectedPayloads.value)
  ElMessage.success('批量付款成功')
  dialogVisible.value = false
  clearSelection()
  void loadData()
}

/** 标记收款信息有误（对齐旧 :294-309，补取消确认框的 catch） */
async function handleSetInvalid(row: ReimbursementPaymentItem | null) {
  if (!row) return
  try {
    await ElMessageBox.confirm('确认该收款账户信息有误么？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await setBankAccountInvalidApi(row.accountId as number | string)
  ElMessage.success(`已标记该账号信息有误，请通知流程发起人:(${row.applyManName})及时更正`)
  dialogVisible.value = false
  clearSelection()
  void loadData()
}

/** 跳转报销流程详情（对齐旧 :313-318 的 URL 拼接，行为零改动） */
function handleShowFlow(row: ReimbursementPaymentItem) {
  void router.push(buildReimburseFlowUrl(row))
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="reimbursement-payment-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="流程发起人/金额/报销类别：">
        <el-input
          v-model="searchKeyword"
          placeholder="输入流程发起人/金额/报销类别搜索"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="付款状态：">
        <el-select
          v-model="finishState"
          placeholder="请选择"
          class="query-select"
          @change="handleSearch"
        >
          <el-option
            v-for="item in PAYMENT_STATE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <div class="table-card">
      <div class="table-toolbar">
        <div class="toolbar-left">
          <el-button
            type="primary"
            :disabled="selectedPayloads.length === 0"
            @click="handleBatchPay"
          >
            批量付款
          </el-button>
        </div>
      </div>

      <OaErrorState
        v-if="loadError && !loading"
        variant="error"
        title="数据加载失败"
        :description="loadError"
        :context-hint="loadError"
        @retry="loadData"
      />

      <template v-else>
        <el-table
          ref="tableRef"
          v-loading="loading"
          :data="paymentList"
          row-key="wfInstId"
          border
          stripe
          class="payment-table"
          @selection-change="handleSelectionChange"
          @sort-change="handleSortChange"
        >
          <!-- LI-092：仅可付款行可被勾选（含表头全选） -->
          <el-table-column
            type="selection"
            width="55"
            align="center"
            :selectable="handleSelectable"
          />
          <el-table-column type="index" label="序号" width="64" align="center" />
          <el-table-column
            prop="applyManName"
            label="报销人"
            min-width="96"
            align="center"
            sortable="custom"
            show-overflow-tooltip
          />
          <el-table-column
            prop="applyTime"
            label="流程提交时间"
            min-width="172"
            align="center"
            sortable="custom"
            show-overflow-tooltip
          />
          <el-table-column
            prop="submitTime"
            label="单据递交时间"
            min-width="172"
            align="center"
            sortable="custom"
            show-overflow-tooltip
          />
          <el-table-column label="相关流程" min-width="220" align="center" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="flow-link" @click="handleShowFlow(row)">{{ row.wfTitle }}</span>
            </template>
          </el-table-column>
          <el-table-column
            prop="totalAmount"
            label="报销总金额"
            min-width="124"
            align="center"
            sortable="custom"
          >
            <template #default="{ row }">
              <span>{{ row.totalAmount }}元</span>
            </template>
          </el-table-column>
          <el-table-column
            prop="finishState"
            label="付款状态"
            min-width="112"
            align="center"
            sortable="custom"
          >
            <template #default="{ row }">
              <el-tag :type="paymentStateTagType(row)" effect="dark">
                {{ formatPaymentState(row) }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column
            prop="finishTime"
            label="付款时间"
            min-width="172"
            align="center"
            sortable="custom"
            show-overflow-tooltip
          />
          <el-table-column label="操作" width="100" align="center" fixed="right">
            <template #default="{ row }">
              <el-button
                link
                type="primary"
                :disabled="!isPayablePaymentRow(row, curUserId)"
                @click="handleEdit(row)"
              >
                付款
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <div v-if="total > 0" class="pagination-bar">
          <el-pagination
            :current-page="query.pageNo"
            :page-size="query.pageSize"
            :total="total"
            layout="prev, pager, next, jumper, total"
            background
            @current-change="handlePageChange"
          />
        </div>
      </template>
    </div>

    <OaDialog
      v-model="dialogVisible"
      title="待付款信息"
      width="550px"
      :show-confirm="false"
      :show-cancel="false"
    >
      <el-descriptions v-if="currentRow" :column="1" border>
        <el-descriptions-item label="金额">{{ currentRow.totalAmount }} 元</el-descriptions-item>
        <el-descriptions-item label="收款人">{{ currentRow.accountOwner }}</el-descriptions-item>
        <el-descriptions-item label="账户">
          <OaSensitiveText :value="currentRow.accountNumber" type="bankCard" />
        </el-descriptions-item>
        <el-descriptions-item label="开户行">{{ currentRow.depositBank }}</el-descriptions-item>
      </el-descriptions>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="warning" @click="handleSetInvalid(currentRow)">收款信息有误</el-button>
          <el-button type="primary" @click="handlePay(currentRow)">已完成付款</el-button>
        </div>
      </template>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 276px;
}

.query-select {
  width: 190px;
}

.table-card {
  padding: 18px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.payment-table :deep(.el-table__header .cell) {
  white-space: nowrap;
}

.table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.payment-table {
  width: 100%;
}

.flow-link {
  cursor: pointer;
  color: var(--blue);

  &:hover {
    text-decoration: underline;
  }
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
