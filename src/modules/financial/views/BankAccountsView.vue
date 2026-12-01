<script setup lang="ts">
/**
 * 银行账户信息管理主视图（T-0024，/financialManagement/BankAccounts）
 * 对照旧前端：src/views/financialManagement/BankAccounts.vue:1-462
 * LI-092 落实：
 * - 点击查询时将 pageNo 重置为 1（旧 :277-283 不重置页码）；
 * - 分页请求同时携带 pageNo 与 pageNum（旧 paramData 用 pageNum 而分页器与请求实际读 pageNo，
 *   首次进入 pageNo 为 undefined；任务卡 §4.1.5 要求双参兼容后端）
 * - 弹窗校验通过且保存成功后才关窗、选人取消保留原值、对公/对私账号区分校验（见 BankAccountDialog）
 * 查询交互：旧版为 @input/@change 即时触发，新实现按仓库标准模式统一为 OaSearchBar 查询/重置按钮
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { deleteBankAccountApi, pageBankAccountsApi, type BankAccountItem } from '@/api/financial'
import {
  buildBankAccountsQuery,
  canEditBankAccount,
  formatAccountType
} from '../composables/financialPure'
import {
  CORPORATE_ACCOUNT_FILTER_OPTIONS,
  DEFAULT_BANK_ACCOUNT_QUERY,
  DEFAULT_BANK_ACCOUNT_SEARCH
} from '../types'
import BankAccountDialog from '../components/BankAccountDialog.vue'

/** 筛选条件（对齐旧 :231-235 的 search） */
const search = reactive({ ...DEFAULT_BANK_ACCOUNT_SEARCH })

/** 分页参数（对齐旧 :212-215 的 paramData，pageSize 固定 8） */
const page = reactive({ ...DEFAULT_BANK_ACCOUNT_QUERY })

const loading = ref(false)
const loadError = ref('')
const bankAccountList = ref<BankAccountItem[]>([])
const total = ref(0)

/** 新增/编辑弹窗 */
const dialogVisible = ref(false)
const editingAccount = ref<BankAccountItem | null>(null)

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '银行账户列表加载失败，请稍后重试'
}

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await pageBankAccountsApi(buildBankAccountsQuery(search, page))
    bankAccountList.value = res.list || []
    total.value = res.total || 0
  } catch (err: unknown) {
    // D28 P0-8：记录脱敏异常透传给 OaTable 渲染错误态与重试入口，避免把接口异常伪装成假空态
    bankAccountList.value = []
    total.value = 0
    loadError.value = resolveLoadError(err)
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（LI-092） */
function handleSearch() {
  page.pageNo = 1
  void loadData()
}

/** 重置：筛选条件回空、恢复第 1 页（对齐旧 :284-294 的 resetSearch） */
function handleReset() {
  Object.assign(search, DEFAULT_BANK_ACCOUNT_SEARCH)
  Object.assign(page, DEFAULT_BANK_ACCOUNT_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 新增：打开弹窗 */
function handleAdd() {
  editingAccount.value = null
  dialogVisible.value = true
}

/** 编辑：整行回填（对齐旧 :330-333） */
function handleEdit(row: BankAccountItem) {
  editingAccount.value = row
  dialogVisible.value = true
}

/** 删除：确认后传整行对象（对齐旧 :335-347） */
async function handleDelete(row: BankAccountItem) {
  try {
    await ElMessageBox.confirm('确定要删除该银行账户吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteBankAccountApi(row)
  ElMessage.success('删除成功')
  page.pageNo = 1
  void loadData()
}

/** 弹窗保存成功：保留当前页刷新 */
function handleSaved() {
  void loadData()
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="bank-accounts-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="是否对公账户：">
        <el-select
          v-model="search.isCorporateAccount"
          placeholder="请选择"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in CORPORATE_ACCOUNT_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="账号持有人：">
        <el-input
          v-model="search.accountOwner"
          placeholder="请输入持有人名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="银行账号：">
        <el-input
          v-model="search.accountNumber"
          placeholder="请输入完整银行账号（不支持模糊查询）"
          clearable
          class="query-input query-input--wide"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="bankAccountList"
      :total="total"
      :loading="loading"
      :error="loadError"
      :page-no="page.pageNo"
      :page-size="page.pageSize"
      row-key="accountId"
      @pagination-change="handlePaginationChange"
      @retry="loadData"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" plain @click="handleAdd">新增</el-button>
        </div>
      </template>

      <el-table-column type="index" label="序号" width="64" align="center" />
      <el-table-column label="是否对公账户" min-width="124" align="center">
        <template #default="{ row }">
          <span>{{ formatAccountType(row.isCorporateAccount) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="accountOwner"
        label="账号持有人"
        min-width="180"
        show-overflow-tooltip
      />
      <el-table-column prop="accountNumber" label="银行账号" min-width="210">
        <template #default="{ row }">
          <OaSensitiveText :value="row.accountNumber" type="bankCard" />
        </template>
      </el-table-column>
      <el-table-column prop="depositBank" label="开户行" min-width="250" show-overflow-tooltip />
      <el-table-column label="操作" width="160" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button
              link
              type="primary"
              :disabled="!canEditBankAccount(row)"
              @click="handleEdit(row)"
            >
              编辑
            </el-button>
            <el-button
              link
              type="danger"
              :disabled="!canEditBankAccount(row)"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <BankAccountDialog v-model="dialogVisible" :account="editingAccount" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.query-input--wide {
  width: 310px;
}

.query-select {
  width: 160px;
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
