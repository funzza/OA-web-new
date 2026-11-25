<script setup lang="ts">
/**
 * 证件费用账单（T-0028，/licencemanage/bill）
 * 对照旧前端：src/views/licenceManage/Bill.vue:1-245
 * 行为对齐：
 * - 月/年/三年/五年付账单页签即 payMode 筛选（旧 doSelectItem）；
 * - 查询 POST /licence/cost/bill，参数 { pageNo, pageSize, orgName, ownerName, idCard, payMode }；
 * - 导出账单 GET /licence/cost/downBill（LI-103：改 Blob 鉴权下载，旧 window.open + ?token=）；
 * - 发起流程审批跳转 /flow/ConstructorLicenceExpense?idCard=..（旧 launchProcess）。
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { downloadLicenceBillApi, pageLicenceBillApi } from '@/api/licence'
import type { LicenceBillItem } from '@/api/licence'
import { BILL_TYPE_OPTIONS } from '../types'
import { buildBillFlowUrl, createLicenceBillQuery } from '../composables/licenceCostPure'
import type { LicenceBillQueryModel } from '../types'

const router = useRouter()

/** 页签即 payMode（旧 billType，默认 0 月付） */
const billType = ref(0)

/** 查询参数（旧 paramData） */
const param = reactive<LicenceBillQueryModel>(createLicenceBillQuery())

const billList = ref<LicenceBillItem[]>([])
const total = ref(0)
const loading = ref(false)

/** 查询（旧 loadData） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageLicenceBillApi({ ...param })
    billList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 页签切换（旧 doSelectItem：payMode 同步切换并重新查询） */
function handleTypeChange(val?: string | number | boolean) {
  billType.value = Number(val)
  param.payMode = billType.value
  param.pageNo = 1
  void loadData()
}

/** 搜索（旧 loadData 带筛选） */
function handleSearch() {
  param.pageNo = 1
  void loadData()
}

/** 重置（旧 reloadData） */
function handleReset() {
  param.orgName = ''
  param.ownerName = ''
  param.idCard = ''
  param.pageNo = 1
  void loadData()
}

/** 分页变化（旧 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void loadData()
}

/** 导出账单（LI-103：Blob 鉴权下载） */
async function handleExport() {
  await downloadLicenceBillApi({ ...param })
}

/** 发起流程审批（旧 launchProcess） */
function handleLaunchProcess(row: LicenceBillItem) {
  router.push(buildBillFlowUrl(row.idCard as number | string))
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="licence-bill-view">
    <div class="card bill-tabs-card">
      <div class="bill-tabs">
        <el-radio-group :model-value="billType" @change="handleTypeChange">
          <el-radio-button v-for="item in BILL_TYPE_OPTIONS" :key="item.value" :value="item.value">
            {{ item.label }}
          </el-radio-button>
        </el-radio-group>
        <el-button @click="handleExport">导出账单</el-button>
      </div>
    </div>

    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="部门/中心：">
        <el-input v-model="param.orgName" placeholder="部门/中心" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="姓名：">
        <el-input v-model="param.ownerName" placeholder="姓名" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="身份证号：">
        <el-input v-model="param.idCard" placeholder="身份证号" clearable class="query-input" />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="billList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="idCard"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column prop="orgName" label="所属部门" min-width="160" show-overflow-tooltip />
      <el-table-column prop="ownerName" label="姓名" min-width="100" />
      <el-table-column prop="idCard" label="身份证号" min-width="180">
        <template #default="{ row }">
          <OaSensitiveText :value="row.idCard" type="idCard" />
        </template>
      </el-table-column>
      <el-table-column prop="costDetail" label="费用明细" min-width="220" show-overflow-tooltip />
      <el-table-column prop="cateSum" label="证照数量" min-width="100" align="center" />
      <el-table-column prop="totalAmount" label="总计应付" min-width="120" />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="handleLaunchProcess(row)">发起流程审批</el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.bill-tabs-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
  margin-bottom: 16px;
}

.bill-tabs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.query-input {
  width: 200px;
}
</style>
