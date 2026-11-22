<script setup lang="ts">
/**
 * 车辆基础信息维护主视图（T-0025，/car/bmdefend）
 * 对照旧前端：src/views/car/message_maintenance/MsgMaintenance.vue:1-400
 * - 查询栏：车牌号/车架号/发动机号码/登记证书号（四项均为后端字符串列表下拉）
 * - 工具栏：导出（LI-100④ 旧 :251 window.open 直拼 token → Blob 下载）、
 *   维修/保养/年检（维护费用弹窗）、维护记录（分页弹窗，每页 5 条）
 * - 单选：旧版为行内复选框单选（旧 :47-53,295-307），新实现用 el-radio 单选列 +
 *   行点击选中，选中车辆后维护类按钮才可用（旧 :40-43 的 disabled 语义）
 * - 维护记录分页参数为 pageNo（后端 CarManageController.java:550-551）
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  exportCarInfoApi,
  listCarCertNoApi,
  listCarEngineNumApi,
  listCarNoApi,
  listCarVinApi,
  pageCarInfoApi,
  type CarInfoListItem
} from '@/api/car-qual'
import {
  buildCarInfoExportParams,
  buildCarMaintainListParams,
  withSerialNumbers
} from '../composables/carQualPure'
import { DEFAULT_CAR_INFO_QUERY, DEFAULT_CAR_MAINTAIN_SEARCH } from '../types'
import CarMaintainFeeDialog from '../components/CarMaintainFeeDialog.vue'
import CarMaintainRecordDialog from '../components/CarMaintainRecordDialog.vue'

/** 筛选条件（对齐旧 :113-118 的 searchData） */
const search = reactive({ ...DEFAULT_CAR_MAINTAIN_SEARCH })

/** 分页参数（旧 :175-176，pageSize 固定 10） */
const page = reactive({ ...DEFAULT_CAR_INFO_QUERY })

const loading = ref(false)
const exporting = ref(false)
const carList = ref<CarInfoListItem[]>([])
const total = ref(0)

/** 四项下拉（后端均返回字符串数组） */
const carNoList = ref<string[]>([])
const vinList = ref<string[]>([])
const engineNumList = ref<string[]>([])
const certNoList = ref<string[]>([])

/** 选中车辆（单选） */
const selectedCarId = ref<number | string>('')
const selectedCarNo = ref('')

/** 维护费用弹窗与维护记录弹窗状态 */
const maintainDialogVisible = ref(false)
const maintainType = ref(1)
const recordDialogVisible = ref(false)

async function loadData() {
  loading.value = true
  try {
    const res = await pageCarInfoApi(buildCarMaintainListParams(search, page))
    carList.value = withSerialNumbers<CarInfoListItem>(res.list)
    total.value = res.total || 0
    // 刷新后清空选中（旧 :343-344 每页重置 checked=false）
    selectedCarId.value = ''
    selectedCarNo.value = ''
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（对齐旧 :323-327 searchCar） */
function handleSearch() {
  page.pageNum = 1
  void loadData()
}

/** 重置：筛选回空并回第 1 页（对齐旧 :242-247 reloadData） */
function handleReset() {
  Object.assign(search, DEFAULT_CAR_MAINTAIN_SEARCH)
  page.pageNum = 1
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNum = params.pageSize !== page.pageSize ? 1 : params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 导出（LI-100④：Blob 鉴权下载，参数名与旧 :251 URL 一致） */
async function handleExport() {
  exporting.value = true
  try {
    await exportCarInfoApi(buildCarInfoExportParams(search))
  } finally {
    exporting.value = false
  }
}

/** 行点击/单选变更：记录选中车辆（对齐旧 :295-307 checkedChange 与 :317-322 rowClicked） */
function handleSelect(row: CarInfoListItem) {
  selectedCarId.value = row.carId ?? ''
  selectedCarNo.value = row.carNo ?? ''
}

/** 维修/保养/年检：打开维护费用弹窗（对齐旧 :253-269，类型 1/2/3） */
function handleMaintain(type: number) {
  if (!selectedCarId.value) {
    ElMessage.warning('请选择要维护的车辆！')
    return
  }
  maintainType.value = type
  maintainDialogVisible.value = true
}

/** 维护记录：打开记录弹窗（对齐旧 :213-221，空选提示与按钮禁用等价） */
function handleShowRecords() {
  if (!selectedCarId.value) {
    ElMessage.warning('请选择查看的车辆！')
    return
  }
  recordDialogVisible.value = true
}

onMounted(() => {
  void listCarNoApi({ assignOrg: true })
    .then((list) => {
      carNoList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      carNoList.value = []
    })
  void listCarVinApi()
    .then((list) => {
      vinList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      vinList.value = []
    })
  void listCarEngineNumApi()
    .then((list) => {
      engineNumList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      engineNumList.value = []
    })
  void listCarCertNoApi()
    .then((list) => {
      certNoList.value = Array.isArray(list) ? list : []
    })
    .catch(() => {
      certNoList.value = []
    })
  void loadData()
})
</script>

<template>
  <div class="car-basic-maintain-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="车牌号：">
        <el-select v-model="search.carNo" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in carNoList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="车架号：">
        <el-select v-model="search.vin" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in vinList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="发动机号码：">
        <el-select v-model="search.engineNum" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in engineNumList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="登记证书号：">
        <el-select v-model="search.certNo" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in certNoList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="carList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNum"
      :page-size="page.pageSize"
      row-key="carId"
      highlight-current-row
      @pagination-change="handlePaginationChange"
      @row-click="(row) => handleSelect(row as CarInfoListItem)"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button :loading="exporting" @click="handleExport">导出</el-button>
          <el-button type="primary" plain :disabled="!selectedCarId" @click="handleMaintain(1)">
            维修
          </el-button>
          <el-button type="primary" plain :disabled="!selectedCarId" @click="handleMaintain(2)">
            保养
          </el-button>
          <el-button type="primary" plain :disabled="!selectedCarId" @click="handleMaintain(3)">
            年检
          </el-button>
          <el-button type="primary" :disabled="!selectedCarId" @click="handleShowRecords">
            维护记录
          </el-button>
        </div>
      </template>

      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-radio v-model="selectedCarId" :label="row.carId" @change="handleSelect(row)">
            <span />
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column prop="carNo" label="车牌号" min-width="110" show-overflow-tooltip />
      <el-table-column prop="vin" label="车架号" min-width="150" show-overflow-tooltip />
      <el-table-column prop="engineNum" label="发动机号码" min-width="140" show-overflow-tooltip />
      <el-table-column prop="carTypeName" label="型号" min-width="110" show-overflow-tooltip />
      <el-table-column prop="certNo" label="登记证书号" min-width="140" show-overflow-tooltip />
    </OaTable>

    <CarMaintainFeeDialog
      v-model="maintainDialogVisible"
      :car-id="selectedCarId"
      :maintain-type="maintainType"
      @saved="loadData()"
    />

    <CarMaintainRecordDialog
      v-model="recordDialogVisible"
      :car-id="selectedCarId"
      :car-no="selectedCarNo"
    />
  </div>
</template>

<style scoped lang="scss">
.query-select {
  width: 170px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
