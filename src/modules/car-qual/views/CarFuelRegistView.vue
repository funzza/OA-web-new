<script setup lang="ts">
/**
 * 车辆油费报销登记主视图（T-0025，/car/fbregist）
 * 对照旧前端：src/views/car/fuelbills_bxdj/FuelbillsRegist.vue:1-302
 * - 工具栏：添加（车费邮费报销登记弹窗）
 * - 表格列：序号/车牌号/登记日期/报销金额/余额/报销人
 * - 列表：GET /car/oil/page/expense，旧版恒传空串筛选（旧 :215-222）
 * - 提交：POST /car/oil/expense/reg，请求体为单元素数组（旧 :273-274）
 * - 报销人下拉：GET /staff/base/page 全量（旧 :248）
 */
import { onMounted, reactive, ref } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  listCarNoApi,
  pageOilExpenseApi,
  pageReimburseStaffApi,
  type OilExpenseListItem,
  type StaffItem
} from '@/api/car-qual'
import { withSerialNumbers } from '../composables/carQualPure'
import { buildOilExpenseQuery } from '../composables/fuelQualPure'
import { DEFAULT_OIL_EXPENSE_QUERY } from '../types'
import CarFuelExpenseDialog from '../components/CarFuelExpenseDialog.vue'

/** 分页参数（旧 :161-163，pageSize 固定 10；筛选恒空由 buildOilExpenseQuery 保证） */
const page = reactive({ ...DEFAULT_OIL_EXPENSE_QUERY })

const loading = ref(false)
const carNoList = ref<string[]>([])
const staffList = ref<StaffItem[]>([])
const expenseList = ref<OilExpenseListItem[]>([])
const total = ref(0)

/** 登记弹窗状态 */
const dialogVisible = ref(false)

async function loadData() {
  loading.value = true
  try {
    const res = await pageOilExpenseApi(
      buildOilExpenseQuery(
        { carNo: '', staffName: '', beginTime: '', endTime: '' },
        { pageNum: page.pageNum, pageSize: page.pageSize }
      )
    )
    expenseList.value = withSerialNumbers<OilExpenseListItem>(res.list)
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNum = params.pageSize !== page.pageSize ? 1 : params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 添加：打开登记弹窗（对齐旧 :252-255） */
function handleAdd() {
  dialogVisible.value = true
}

onMounted(() => {
  void listCarNoApi({ assignOrg: true })
    .then((list) => {
      carNoList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      carNoList.value = []
    })
  void pageReimburseStaffApi()
    .then((res) => {
      staffList.value = res.list || []
    })
    .catch(() => {
      staffList.value = []
    })
  void loadData()
})
</script>

<template>
  <div class="car-fuel-regist-view">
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
          <el-button type="primary" @click="handleAdd">添加</el-button>
        </div>
      </template>

      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column prop="carNo" label="车牌号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="regDate" label="登记日期" min-width="130" show-overflow-tooltip />
      <el-table-column prop="amount" label="报销金额" min-width="120" align="right" />
      <el-table-column prop="balance" label="余额" min-width="120" align="right" />
      <el-table-column prop="staffName" label="报销人" min-width="100" show-overflow-tooltip />
    </OaTable>

    <CarFuelExpenseDialog
      v-model="dialogVisible"
      :car-no-list="carNoList"
      :staff-list="staffList"
      @saved="loadData()"
    />
  </div>
</template>

<style scoped lang="scss">
.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
