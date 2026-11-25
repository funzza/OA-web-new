<script setup lang="ts">
/**
 * 证件费用台账（T-0028，/licencemanage/account）
 * 对照旧前端：src/views/licenceManage/Account.vue:1-620
 * 拆分说明（LI-103）：旧 620 行单文件拆分编辑弹窗（LicenceAccountEditDialog.vue）
 * 与纯函数校验（licenceCostPure.ts validateStandardValue）；
 * 导出费用明细改 Blob 鉴权下载（LI-103，旧 window.open + ?token=）。
 * 行为对齐：
 * - 查询 POST /licence/cost/accountList，下拉筛选为空串时不带条件（旧 search）；
 * - 列表 companyStandard/addItemsStandard 转百分数、realAmount 空取 amount（旧 loadData）；
 * - 保存 POST /licence/cost/saveAccount，不计费时 amount/realAmount 清零（旧 onEditOk）；
 * - 发起流程审批跳转 /flow/ConstructorLicenceExpense?licenceId=..（旧 launchProcess）。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import {
  downloadLicenceAccountApi,
  pageLicenceAccountApi,
  saveLicenceAccountApi
} from '@/api/licence'
import type { LicenceAccountItem } from '@/api/licence'
import {
  ADD_ITEMS_FILTER_OPTIONS,
  IS_COMPANY_FILTER_OPTIONS,
  IS_STAFF_FILTER_OPTIONS,
  PAY_MODE_FILTER_OPTIONS
} from '../types'
import {
  buildAccountFlowUrl,
  buildAccountQuery,
  canLaunchAccountFlow,
  createLicenceAccountQuery,
  normalizeAccountRow
} from '../composables/licenceCostPure'
import type { LicenceAccountQueryModel } from '../types'
import LicenceAccountEditDialog from '../components/LicenceAccountEditDialog.vue'

const router = useRouter()

/** 查询参数（旧 paramData） */
const param = reactive<LicenceAccountQueryModel>(createLicenceAccountQuery())

/** 五个下拉筛选（旧 selectXxx，空串表示不筛选） */
const selectPayMode = ref<number | string>('')
const selectIsStaff = ref<number | string>('')
const selectIsFree = ref<number | string>('')
const selectIsCompany = ref<number | string>('')
const selectAddItems = ref<number | string>('')

const accountList = ref<LicenceAccountItem[]>([])
const total = ref(0)
const loading = ref(false)

/** 编辑弹窗 */
const dialogVisible = ref(false)
const saving = ref(false)
const currentAccount = ref<LicenceAccountItem | null>(null)

/** 查询（旧 loadData：行数据做百分数/金额回填预处理） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageLicenceAccountApi(
      buildAccountQuery(param, {
        payMode: selectPayMode.value,
        isStaff: selectIsStaff.value,
        isFree: selectIsFree.value,
        isCompany: selectIsCompany.value,
        addItems: selectAddItems.value
      })
    )
    accountList.value = (res.list || []).map((item) => normalizeAccountRow(item))
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 搜索（旧 search：下拉值写入 param） */
function handleSearch() {
  param.pageNo = 1
  void loadData()
}

/** 重置（旧 reloadData） */
function handleReset() {
  Object.assign(param, createLicenceAccountQuery())
  selectPayMode.value = ''
  selectIsStaff.value = ''
  selectIsFree.value = ''
  selectIsCompany.value = ''
  selectAddItems.value = ''
  void loadData()
}

/** 分页变化（旧 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void loadData()
}

/** 编辑（旧 onEdit：百分数串原样回填弹窗） */
function handleEdit(row: LicenceAccountItem) {
  currentAccount.value = row
  dialogVisible.value = true
}

/** 保存（旧 onEditOk → saveAccount；修复 P1-7：异步请求周期绑定 saving，成功后关窗，异常保留弹窗） */
async function handleSaved(payload: LicenceAccountItem) {
  saving.value = true
  try {
    await saveLicenceAccountApi(payload)
    dialogVisible.value = false
    ElMessage.success({ message: '保存成功 ！', duration: 1500 })
    currentAccount.value = null
    void loadData()
  } catch {
    // 接口失败时保留弹窗与用户输入，错误提示由 http 拦截器统一弹出
  } finally {
    saving.value = false
  }
}

/** 导出费用明细（LI-103：Blob 鉴权下载） */
async function handleExport() {
  await downloadLicenceAccountApi(
    buildAccountQuery(param, {
      payMode: selectPayMode.value,
      isStaff: selectIsStaff.value,
      isFree: selectIsFree.value,
      isCompany: selectIsCompany.value,
      addItems: selectAddItems.value
    })
  )
}

/** 发起流程审批（旧 launchProcess） */
function handleLaunchProcess(row: LicenceAccountItem) {
  router.push(buildAccountFlowUrl(row.licenceId ?? ''))
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="licence-account-view">
    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="证照类别名称：">
        <el-input
          v-model="param.cateName"
          placeholder="证照类别名称"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="姓名：">
        <el-input v-model="param.ownerName" placeholder="姓名" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="人员类别：">
        <el-select
          v-model="selectIsStaff"
          placeholder="是否为本公司人员"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in IS_STAFF_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="计费周期：">
        <el-select v-model="selectPayMode" placeholder="计费周期" clearable class="query-select">
          <el-option
            v-for="item in PAY_MODE_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="公司标准：">
        <el-select
          v-model="selectIsCompany"
          placeholder="是否为公司标准"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in IS_COMPANY_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="增项：">
        <el-select v-model="selectAddItems" placeholder="是否增项" clearable class="query-select">
          <el-option
            v-for="item in ADD_ITEMS_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <template #extra>
        <el-button @click="handleExport">导出费用明细</el-button>
      </template>
    </OaSearchBar>

    <OaTable
      :list="accountList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="licenceId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column
        prop="upCateName"
        label="所属类别名称"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="cateName" label="类别名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="ownerName" label="姓名" min-width="100" />
      <el-table-column prop="idCard" label="身份证号" min-width="180">
        <template #default="{ row }">
          <OaSensitiveText :value="row.idCard" type="idCard" />
        </template>
      </el-table-column>
      <el-table-column label="人员类别" min-width="100" align="center">
        <template #default="{ row }">
          <span v-if="row.isStaff === 0">公司人员</span>
          <span v-else-if="row.isStaff === 1">外聘人员</span>
        </template>
      </el-table-column>
      <el-table-column prop="catePrice" label="标准金额（年）" min-width="120" />
      <el-table-column label="计费周期" min-width="90" align="center">
        <template #default="{ row }">
          <span v-if="row.payMode === 0">月</span>
          <span v-else-if="row.payMode === 1">年</span>
          <span v-else-if="row.payMode === 2">三年</span>
          <span v-else-if="row.payMode === 3">五年</span>
        </template>
      </el-table-column>
      <el-table-column label="是否为公司标准" min-width="120" align="center">
        <template #default="{ row }">
          <span v-if="row.isCompany === 0">是</span>
          <span v-else-if="row.isCompany === 1">否</span>
        </template>
      </el-table-column>
      <el-table-column prop="companyStandard" label="公司标准" min-width="110" />
      <el-table-column label="是否增项" min-width="90" align="center">
        <template #default="{ row }">
          <span v-if="row.addItems === 0">是</span>
          <span v-else-if="row.addItems === 1">否</span>
        </template>
      </el-table-column>
      <el-table-column prop="addItemsStandard" label="增项标准" min-width="110" />
      <el-table-column prop="amount" label="参考金额" min-width="110" />
      <el-table-column prop="realAmount" label="实际金额" min-width="110" />
      <el-table-column prop="payRemark" label="计费说明" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
            <el-button
              link
              type="primary"
              :disabled="!canLaunchAccountFlow(row)"
              @click="handleLaunchProcess(row)"
            >
              发起流程审批
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <LicenceAccountEditDialog
      v-model="dialogVisible"
      :account="currentAccount"
      :saving="saving"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 170px;
}

.query-select {
  width: 160px;
}

.row-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
