<script setup lang="ts">
/**
 * 车辆使用情况汇总主视图（T-0025，/car/caruse）
 * 对照旧前端：src/views/car/use_condition/UseCondition.vue:1-279
 * - 查询栏：申请人（输入回车查询）、用途类型、车牌号、用车申请时间（起止互校验，旧 :174-193）
 * - 工具栏：导出（LI-100④ 旧 :214 window.open 直拼 token → Blob 下载，路径与参数零改动）
 * - 表格列与「修改」跳转 /car/carusedetail?wfInstId=...（旧 :240，参数名与旧一致）
 * - 出发/实际返回时间列按 yyyy-MM-dd 展示（旧 :51-56 util.format）
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { exportCarUseApi, listCarNoApi, pageCarUseApi, type CarUseListItem } from '@/api/car-qual'
import {
  buildCarUseDetailPath,
  buildCarUseExportParams,
  buildCarUseQuery,
  checkDateRangeOrder,
  formatDateSafe,
  withSerialNumbers
} from '../composables/carQualPure'
import { CAR_USE_TYPE_OPTIONS, DEFAULT_CAR_USE_QUERY, DEFAULT_CAR_USE_SEARCH } from '../types'

const router = useRouter()

/** 筛选条件（对齐旧 :87-93 的 filterData） */
const search = reactive({ ...DEFAULT_CAR_USE_SEARCH })

/** 分页参数（旧 :158-159，pageSize 固定 10） */
const page = reactive({ ...DEFAULT_CAR_USE_QUERY })

const loading = ref(false)
const exporting = ref(false)
const carNoList = ref<string[]>([])
const carUseList = ref<CarUseListItem[]>([])
const total = ref(0)

async function loadData() {
  loading.value = true
  try {
    const res = await pageCarUseApi(buildCarUseQuery(search, page))
    carUseList.value = withSerialNumbers<CarUseListItem>(res.list)
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（对齐旧 :243-247 doFilterCarUse） */
function handleSearch() {
  page.pageNum = 1
  void loadData()
}

/** 重置：筛选回空并回第 1 页（对齐旧 :206-211 reloadData） */
function handleReset() {
  Object.assign(search, DEFAULT_CAR_USE_SEARCH)
  page.pageNum = 1
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNum = params.pageSize !== page.pageSize ? 1 : params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

/** 导出（LI-100④：Blob 鉴权下载，参数名与旧 :214 URL 一致） */
async function handleExport() {
  exporting.value = true
  try {
    await exportCarUseApi(buildCarUseExportParams(search))
  } finally {
    exporting.value = false
  }
}

/** 出发时间变更：晚于截止时间则清空并提示（复刻旧 :174-183） */
function handleBeginChange(value: string | number | undefined) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkDateRangeOrder('begin', val, search.end)
  if (!check.valid) {
    search.begin = ''
    ElMessage.warning(check.message)
  }
}

/** 截止时间变更：早于出发时间则清空并提示（复刻旧 :184-193） */
function handleEndChange(value: string | number | undefined) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkDateRangeOrder('end', search.begin, val)
  if (!check.valid) {
    search.end = ''
    ElMessage.warning(check.message)
  }
}

/** 行「修改」：跳转使用情况详情（旧 :238-241，查询参数 wfInstId） */
function handleUpdate(row: CarUseListItem) {
  router.push(buildCarUseDetailPath(row.instId ?? ''))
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
  <div class="car-use-condition-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="申请人：">
        <el-input
          v-model="search.applyName"
          placeholder="请输入"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="用途类型：">
        <el-select v-model="search.useType" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="item in CAR_USE_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="车牌号：">
        <el-select v-model="search.carNo" placeholder="请选择" clearable class="query-select">
          <el-option v-for="item in carNoList" :key="item" :label="item" :value="item" />
        </el-select>
      </el-form-item>
      <el-form-item label="用车申请时间：">
        <el-date-picker
          v-model="search.begin"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始时间"
          class="query-date"
          @change="handleBeginChange"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="search.end"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择截止时间"
          class="query-date"
          @change="handleEndChange"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="carUseList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNum"
      :page-size="page.pageSize"
      row-key="instId"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button :loading="exporting" @click="handleExport">导出</el-button>
        </div>
      </template>

      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column prop="carNo" label="车牌号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="applyMan" label="申请人" min-width="100" show-overflow-tooltip />
      <el-table-column prop="applyTime" label="申请日期" min-width="120" show-overflow-tooltip />
      <el-table-column prop="useTypeName" label="用途类型" min-width="100" show-overflow-tooltip />
      <el-table-column prop="useReason" label="用车事由" min-width="160" show-overflow-tooltip />
      <el-table-column label="出发时间" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatDateSafe(row.beginTime, 'YYYY-MM-DD') }}</span>
        </template>
      </el-table-column>
      <el-table-column label="实际返回时间" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatDateSafe(row.endTime, 'YYYY-MM-DD') }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="miles" label="用车公里数" min-width="110" align="right" />
      <el-table-column label="操作" width="90" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleUpdate(row)">修改</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.car-use-condition-view {
  :deep(.query-input) {
    width: 145px;
  }

  :deep(.query-select) {
    width: 145px;
  }

  :deep(.query-date.el-date-editor) {
    --el-date-editor-width: 150px;
    width: 150px;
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
