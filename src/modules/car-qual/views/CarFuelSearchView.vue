<script setup lang="ts">
/**
 * 车辆油费报销查询主视图（T-0025，/car/fbsearch）
 * 对照旧前端：src/views/car/fuelbills_bxcx/FuelbillsSearch.vue:1-240
 * - 查询栏：车牌号（下拉）、报销人（输入回车查询）、登记时间（起止互校验，旧 :142-161）
 * - 工具栏：导出（LI-100④ 旧 :187 window.open 直拼 token → Blob 下载，
 *   后端路径拼写 /car/oil/expore/expense 原样保留，参数名零改动）
 * - 表格列：序号/车牌号/登记日期/报销金额/余额/报销人
 * - 列表：GET /car/oil/page/expense（旧 :189-206）
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  exportOilExpenseApi,
  listCarNoApi,
  pageOilExpenseApi,
  type OilExpenseListItem
} from '@/api/car-qual'
import { checkDateRangeOrder, withSerialNumbers } from '../composables/carQualPure'
import { buildOilExpenseExportParams, buildOilExpenseQuery } from '../composables/fuelQualPure'
import { DEFAULT_OIL_EXPENSE_QUERY, DEFAULT_OIL_EXPENSE_SEARCH } from '../types'

/** 筛选条件（对齐旧 :70-75 的 searchData） */
const search = reactive({ ...DEFAULT_OIL_EXPENSE_SEARCH })

/** 分页参数（旧 :123-124，pageSize 固定 10） */
const page = reactive({
  pageNum: DEFAULT_OIL_EXPENSE_QUERY.pageNum,
  pageSize: DEFAULT_OIL_EXPENSE_QUERY.pageSize
})

const loading = ref(false)
const exporting = ref(false)
const carNoList = ref<string[]>([])
const expenseList = ref<OilExpenseListItem[]>([])
const total = ref(0)

async function loadData() {
  loading.value = true
  try {
    const res = await pageOilExpenseApi(buildOilExpenseQuery(search, page))
    expenseList.value = withSerialNumbers<OilExpenseListItem>(res.list)
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（对齐旧 :180-184 searchRegist） */
function handleSearch() {
  page.pageNum = 1
  void loadData()
}

/** 重置：筛选回空并回第 1 页（对齐旧 :171-175 reloadData） */
function handleReset() {
  Object.assign(search, DEFAULT_OIL_EXPENSE_SEARCH)
  page.pageNum = 1
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNum = params.pageSize !== page.pageSize ? 1 : params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 导出（LI-100④：Blob 鉴权下载，路径 /car/oil/expore/expense 与参数名零改动） */
async function handleExport() {
  exporting.value = true
  try {
    await exportOilExpenseApi(buildOilExpenseExportParams(search))
  } finally {
    exporting.value = false
  }
}

/** 起始时间变更：晚于截止时间则清空并提示（复刻旧 :143-151） */
function handleBeginChange(value: string | number | undefined) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkDateRangeOrder('begin', val, search.endTime)
  if (!check.valid) {
    search.beginTime = ''
    ElMessage.warning(check.message)
  }
}

/** 截止时间变更：早于起始时间则清空并提示（复刻旧 :152-160） */
function handleEndChange(value: string | number | undefined) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkDateRangeOrder('end', search.beginTime, val)
  if (!check.valid) {
    search.endTime = ''
    ElMessage.warning(check.message)
  }
}

onMounted(() => {
  void listCarNoApi({ assignOrg: true })
    .then((list) => {
      carNoList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      carNoList.value = []
    })
  void loadData()
})
</script>

<template>
  <div class="car-fuel-search-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="车牌号：">
        <el-select v-model="search.carNo" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in carNoList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="报销人：">
        <el-input
          v-model="search.staffName"
          placeholder="请输入"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="登记时间：">
        <el-date-picker
          v-model="search.beginTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择起始时间"
          class="query-date"
          @change="handleBeginChange"
        />
      </el-form-item>
      <el-form-item label="至">
        <el-date-picker
          v-model="search.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择截止时间"
          class="query-date"
          @change="handleEndChange"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="expenseList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNum"
      :page-size="page.pageSize"
      row-key="serialNum"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button :loading="exporting" @click="handleExport">导出</el-button>
        </div>
      </template>

      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column prop="carNo" label="车牌号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="regDate" label="登记日期" min-width="130" show-overflow-tooltip />
      <el-table-column prop="amount" label="报销金额" min-width="120" align="right" />
      <el-table-column prop="balance" label="余额" min-width="120" align="right" />
      <el-table-column prop="staffName" label="报销人" min-width="100" show-overflow-tooltip />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-select {
  width: 170px;
}

.query-input {
  width: 180px;
}

.query-date {
  width: 160px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
