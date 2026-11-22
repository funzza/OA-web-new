<script setup lang="ts">
/**
 * 检测业务列表主视图（T-0030，/detectionServiceManagement/index）
 * 对照旧前端：src/views/detectionServiceManagement/index.vue:1-296
 * - 筛选：项目名称、业务负责人、合同类别、业务状态、合同签订起止时间（旧 :5-58）
 * - 列表：POST /busi/lab/getList（旧 :225）
 * - 「查看详情」跳 /detectionServiceManagement/detail?wfInstId=（旧 :262-267）
 * - 「结束项目」GET /busi/lab/finishProject?projectId=<行.wfInstId>（旧 :269-277，
 *   旧将 wfInstId 作 projectId 传参，接口契约零改动原样保留）
 * - 导出明细表：GET /busi/lab/detailDown 走带鉴权头的 Blob 下载（LI-109④：
 *   旧 :283 window.open 直拼明文 token；loading 由 try/finally 控制，旧 :237 提前调用）
 * - 筛选归一：下拉 / 日期清除时 Element Plus 下发 null/undefined，统一归一空串，
 *   查询载荷键恒在且不留脏状态（对照旧 util.js:633-638 obj2String）
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  exportLabDetailApi,
  finishLabProjectApi,
  getLabListApi,
  type LabCcListItem
} from '@/api/bid-detection'
import {
  DEFAULT_DETECTION_LIST_QUERY,
  DETECTION_CONTRACT_TYPE_OPTIONS,
  DETECTION_STATUS_OPTIONS,
  type DetectionListQuery
} from '../types'
import {
  buildDetectionExportParams,
  buildDetectionListQuery,
  buildFinishProjectConfirmMessage,
  detectionContractTypeText,
  detectionDateContractText,
  detectionLeaderText,
  detectionProjectFinishStateText,
  isDetectionProjectFinished,
  normalizeDetectionFilterValue,
  pickIdValue,
  toPageTotal,
  toRecordList
} from '../composables/detectionPure'
import { formatDateText } from '../composables/useBidDetectionPure'

const router = useRouter()

/** 筛选条件（旧 :135-144 paramDate） */
const param = reactive<DetectionListQuery>({ ...DEFAULT_DETECTION_LIST_QUERY })

/** 走归一写入的筛选项键（下拉 / 日期清除时 Element Plus 下发 null/undefined） */
type DetectionFilterKey =
  'contractType' | 'projectFinishState' | 'dateContractBegin' | 'dateContractEnd'

/**
 * 筛选项写入：统一归一为空串（旧 b-form-select / type=date 清除值即为 ''）
 * 切换条件 / 清空时不留 null 脏状态，查询载荷键恒在（对照旧 util.js:633-638 obj2String）
 */
function setFilterValue(key: DetectionFilterKey, value: unknown) {
  param[key] = normalizeDetectionFilterValue(value)
}

const loading = ref(false)
const exporting = ref(false)
const records = ref<LabCcListItem[]>([])
const total = ref(0)

/** 分页查询（旧 :222-238 getProjectList；LI-109④：loading 由 try/finally 控制） */
async function getProjectList() {
  loading.value = true
  try {
    const res = await getLabListApi(buildDetectionListQuery(param))
    records.value = toRecordList(res.list)
    total.value = toPageTotal(res.total)
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（旧 :251-255 onSearch） */
function handleSearch() {
  param.pageNo = 1
  void getProjectList()
}

/** 重置：恢复默认查询条件并重查（旧 :256-260 onReset） */
function handleReset() {
  Object.assign(param, DEFAULT_DETECTION_LIST_QUERY)
  void getProjectList()
}

function handlePaginationChange(payload: { pageNo: number; pageSize: number }) {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  void getProjectList()
}

/** 查看详情（旧 :262-267 toDetail） */
function handleDetail(row: LabCcListItem) {
  router.push(`/detectionServiceManagement/detail?wfInstId=${row.wfInstId}`)
}

/** 结束项目（旧 :269-278 finishProject） */
async function handleFinishProject(row: LabCcListItem) {
  // 主键判空：后端 Jackson2Object 把 null 序列化为空串，空值不下发完结请求
  const projectId = pickIdValue(row.wfInstId)
  if (projectId === null) return
  const message = buildFinishProjectConfirmMessage()
  try {
    await ElMessageBox.confirm(message, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await finishLabProjectApi(projectId)
    await getProjectList()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 导出明细表（LI-109④：Blob 鉴权下载，URL 无明文 token） */
async function handleExport() {
  exporting.value = true
  try {
    await exportLabDetailApi(buildDetectionExportParams(param))
  } finally {
    exporting.value = false
  }
}

/** 合同签订时间展示（旧 :230-234 非空时格式化） */
function dateContractDisplay(row: LabCcListItem): string {
  const text = detectionDateContractText(row.dateContract)
  if (text === '/') return text
  return formatDateText(row.dateContract) || text
}

onMounted(() => {
  void getProjectList()
})
</script>

<template>
  <div class="detection-list-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <template #extra>
        <el-button type="primary" plain :loading="exporting" @click="handleExport">
          导出明细表
        </el-button>
      </template>
      <el-form-item label="项目名称：">
        <el-input
          v-model="param.projectName"
          placeholder="请填写项目名称..."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="业务负责人：">
        <el-input
          v-model="param.projectLeader"
          placeholder="请填写业务负责人..."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="合同类别：">
        <el-select
          :model-value="param.contractType"
          placeholder="请选择合同类别..."
          clearable
          class="query-select"
          @update:model-value="(value) => setFilterValue('contractType', value)"
        >
          <el-option
            v-for="item in DETECTION_CONTRACT_TYPE_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="业务状态：">
        <el-select
          :model-value="param.projectFinishState"
          placeholder="请选择业务状态..."
          clearable
          class="query-select"
          @update:model-value="(value) => setFilterValue('projectFinishState', value)"
        >
          <el-option
            v-for="item in DETECTION_STATUS_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同签订时间范围：">
        <el-date-picker
          :model-value="param.dateContractBegin"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="起始"
          class="query-date"
          @update:model-value="(value) => setFilterValue('dateContractBegin', value)"
        />
      </el-form-item>
      <el-form-item label="结束：">
        <el-date-picker
          :model-value="param.dateContractEnd"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="结束"
          class="query-date"
          @update:model-value="(value) => setFilterValue('dateContractEnd', value)"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="records"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="wfInstId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="projectName" label="项目名称" min-width="180" show-overflow-tooltip />
      <el-table-column label="合同类别" min-width="100" align="center">
        <template #default="{ row }">
          <span>{{ detectionContractTypeText(row.contractType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="合同签订时间" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ dateContractDisplay(row) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="totalServiceFee"
        label="项目金额"
        min-width="110"
        show-overflow-tooltip
      />
      <el-table-column label="业务负责人" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ detectionLeaderText(row.projectLeader) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="项目状态" min-width="100" align="center">
        <template #default="{ row }">
          <span>{{ detectionProjectFinishStateText(row.projectFinishState) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleDetail(row)">查看详情</el-button>
            <el-button
              link
              type="danger"
              :disabled="isDetectionProjectFinished(row.projectFinishState)"
              @click="handleFinishProject(row)"
            >
              结束项目
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 180px;
}

.query-date {
  width: 140px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
</style>
