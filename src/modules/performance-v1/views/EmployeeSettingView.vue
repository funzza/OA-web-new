<script setup lang="ts">
/**
 * 员工考核设置（T-0037 settings 组，/performance/EmployeeSetting）
 * 对照旧前端：src/views/performance/setting/EmployeeSetting.vue:1-499（基准 76d3468）
 * - 筛选默认值 paramData（旧 :192-203）；七个下拉 change 即重查（旧 :437-464）
 * - 部分权限（绩效考核表配置角色）：orgId 强制本人部门且全部筛选/操作禁用（旧 :333-335）
 * - 启用守卫：基层与管理层均未启用→提示 + 3 秒倒计时返回（旧 :178-181/:338-341）
 * - 列表接口分支：管理员 pageList 分页 / 部分权限 pageListByOrgId 数组直展（旧 :397-413）
 * - 「配置」：写行缓存后跳 /performance/EmployeeConfigDetail?staffId&curPage（旧 :466-473）
 * - bakPage：详情页返回时恢复页码，用后即清（旧 :342-347/:387-392）
 */
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import OaTable from '@/components/table/OaTable.vue'
import {
  getSettingsExtend,
  listOrg,
  pageList,
  pageListByOrgId,
  type EmployeeAssessmentConfigItem,
  type FormBuilderPageParams,
  type OrgSimpleItem
} from '@/api/performance-v1'
import {
  CONTENT_TYPE,
  CONTENT_TYPE_TEXT,
  EVALUATION_TYPE,
  EVALUATION_TYPE_TEXT
} from '@/modules/performance-shared'
import { useAuthStore } from '@/stores/auth'
import { isPartialAuthority } from '../composables/isPartialAuthority'
import { useCountdownGuard } from '../composables/useCountdownGuard'
import {
  EMPLOYEE_SETTING_FILTER_DEFAULTS,
  assessmentFormCellState,
  assessmentFormCellText,
  carryForwardCellText,
  contentTypeCellText,
  evaluationTypeCellText,
  jobLevelCellText,
  performanceCycleCellText
} from '../composables/settingListPure'
import { saveEmployeeConfigRow, takeEmployeeSettingFilterPage } from '../composables/settingStorage'

interface EmployeeSettingFilter {
  pageNo: number
  pageSize: number
  userName: string
  orgId: string | number
  configured: string
  disableAssessment: string
  performanceCycle: string
  contentType: string | number
  evaluationType: string | number
  jobLevel: string
}

const router = useRouter()
const authStore = useAuthStore()

/** 筛选条件（旧 :267 param） */
const param = reactive<EmployeeSettingFilter>({ ...EMPLOYEE_SETTING_FILTER_DEFAULTS })
const orgList = ref<OrgSimpleItem[]>([])
const users = ref<EmployeeAssessmentConfigItem[]>([])
const loading = ref(false)

/** 分页信息（旧 :271 formPage，取自 pageList 响应） */
const formPage = reactive<{
  total: number
  pageSize: number
  pages: number
  pageNum: number | undefined
}>({ total: 0, pageSize: EMPLOYEE_SETTING_FILTER_DEFAULTS.pageSize, pages: 0, pageNum: undefined })

/** 详情页返回时待恢复的页码（旧 :275 bakPage） */
const bakPage = ref<string | number>('')

/** 全局启用开关（旧 :277-279 data 默认 true，加载后覆盖） */
const enableEmployeePerformance = ref(true)
const enableManagerPerformance = ref(true)
const showPerformanceSettings = ref(true)

/** 部分权限标志（旧 :285 isPartialAuthority） */
const partialAuthority = ref(false)

const { countdown, startCountdown } = useCountdownGuard('请先到考核总体设置中启用员工绩效考核')

/** 内容结构 / 评价方式筛选选项（旧 :287-296，取值为数值枚举） */
const contentTypeFilterOptions = [
  { value: CONTENT_TYPE.SCORE_TABLE, label: CONTENT_TYPE_TEXT[CONTENT_TYPE.SCORE_TABLE] },
  { value: CONTENT_TYPE.WORK_PLAN, label: CONTENT_TYPE_TEXT[CONTENT_TYPE.WORK_PLAN] }
]
const evaluationTypeFilterOptions = [
  { value: EVALUATION_TYPE.SCORE, label: EVALUATION_TYPE_TEXT[EVALUATION_TYPE.SCORE] },
  { value: EVALUATION_TYPE.GRADE, label: EVALUATION_TYPE_TEXT[EVALUATION_TYPE.GRADE] }
]

/** 下拉 '' 为合法「请选择」取值（请求体须原样发送 ''，旧 paramData 口径） */
const KEEP_EMPTY_STRING = [null, undefined]

/** 分页器每页条数：管理员固定 10；部分权限分支为数组长度（旧 :401） */
const pageSizes = computed(() => [formPage.pageSize || EMPLOYEE_SETTING_FILTER_DEFAULTS.pageSize])

/** 读取全局启用开关（旧 :353-357 getPerformanceSettings） */
async function getPerformanceSettings() {
  const data = await getSettingsExtend()
  enableEmployeePerformance.value = Boolean(data?.enableEmployeePerformance)
  enableManagerPerformance.value = Boolean(data?.enableManagerPerformance)
}

/** 列表查询（旧 :387-414 loadData） */
async function loadData() {
  const request: FormBuilderPageParams = { ...param }
  if (bakPage.value) {
    request.pageNo = Number(bakPage.value)
  }
  loading.value = true
  try {
    if (partialAuthority.value) {
      // 部分权限：接口返回全量数组，直展不分页（旧 :398-404，可观察行为等价保留）
      const list = await pageListByOrgId(request)
      const rows = Array.isArray(list) ? list : []
      users.value = rows
      formPage.pageSize = rows.length
      formPage.total = rows.length
    } else {
      const page = await pageList(request)
      users.value = page?.list || []
      formPage.total = page?.total ?? 0
      formPage.pageSize = page?.pageSize ?? EMPLOYEE_SETTING_FILTER_DEFAULTS.pageSize
      formPage.pages = page?.pages ?? 0
      formPage.pageNum = page?.pageNum
    }
    bakPage.value = ''
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    loading.value = false
  }
}

/** 重置：恢复默认筛选后重查（旧 :416-419 reLoad） */
function reLoad() {
  Object.assign(param, EMPLOYEE_SETTING_FILTER_DEFAULTS)
  void loadData()
}

/** 翻页 / 跳页（旧 :421-429 getCurPage / goToCurrPage） */
function handlePaginationChange(payload: { pageNo: number; pageSize: number }) {
  param.pageNo = payload.pageNo
  void loadData()
}

/** 机构下拉（旧 :431-435 getOrgList） */
async function getOrgList() {
  try {
    orgList.value = (await listOrg()) || []
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 进入配置详情（旧 :466-473 openConfigDetail） */
function openConfigDetail(item: EmployeeAssessmentConfigItem) {
  saveEmployeeConfigRow(item.staffId, item)
  void router.push({
    path: '/performance/EmployeeConfigDetail',
    query: { staffId: item.staffId, curPage: formPage.pageNum }
  })
}

/** 初始化（旧 :329-351 init） */
async function init() {
  partialAuthority.value = isPartialAuthority()
  if (partialAuthority.value) {
    param.orgId = authStore.userInfo?.orgId ?? ''
  }
  try {
    await getPerformanceSettings()
  } catch {
    // 设置读取失败：错误由拦截器提示，页面保持初始态（旧 init 在此中断）
    return
  }
  if (!enableEmployeePerformance.value && !enableManagerPerformance.value) {
    showPerformanceSettings.value = false
    startCountdown()
    return
  }
  // 从详情页返回时恢复页码
  bakPage.value = takeEmployeeSettingFilterPage()
  void loadData()
  void getOrgList()
}

void init()
</script>

<template>
  <div v-if="showPerformanceSettings" class="employee-setting-view">
    <div class="setting-card">
      <el-form inline class="filter-form" @submit.prevent>
        <el-form-item label="是否配置考核表：">
          <el-select
            v-model="param.configured"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="是否配置考核表"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option label="已配置" value="1" />
            <el-option label="未配置" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="是否启用考核：">
          <el-select
            v-model="param.disableAssessment"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="是否启用考核"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option label="已启用" value="1" />
            <el-option label="未启用" value="0" />
          </el-select>
        </el-form-item>
        <el-form-item label="考核周期：">
          <el-select
            v-model="param.performanceCycle"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="考核周期"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option label="按月度考核" value="0" />
            <el-option label="按季度考核" value="1" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属部门：">
          <el-select
            v-model="param.orgId"
            :disabled="partialAuthority"
            placeholder="所属部门"
            filterable
            class="filter-select"
            @change="loadData"
          >
            <el-option
              v-for="item in orgList"
              :key="item.orgId"
              :label="item.orgName"
              :value="item.orgId ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="内容结构：">
          <el-select
            v-model="param.contentType"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="内容结构"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option
              v-for="item in contentTypeFilterOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="评价方式：">
          <el-select
            v-model="param.evaluationType"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="评价方式"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option
              v-for="item in evaluationTypeFilterOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="员工职级：">
          <el-select
            v-model="param.jobLevel"
            :disabled="partialAuthority"
            :empty-values="KEEP_EMPTY_STRING"
            placeholder="员工职级"
            class="filter-select"
            @change="loadData"
          >
            <el-option label="请选择" value="" />
            <el-option label="基层员工" value="0" />
            <el-option label="管理层员工" value="1" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-input
            v-model="param.userName"
            :disabled="partialAuthority"
            placeholder="用户名称"
            class="filter-input"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :disabled="partialAuthority" @click="loadData">搜索</el-button>
          <el-button type="warning" :disabled="partialAuthority" @click="reLoad">重置</el-button>
        </el-form-item>
      </el-form>

      <div class="status-line">
        <span>基层（月度考核）员工考核：</span>
        <span v-if="enableEmployeePerformance" class="status-enabled">已启用</span>
        <span v-else class="status-disabled">已禁用</span>
      </div>
      <div class="status-line">
        <span>管理层（季度考核）员工考核：</span>
        <span v-if="enableManagerPerformance" class="status-enabled">已启用</span>
        <span v-else class="status-disabled">已禁用</span>
      </div>
    </div>

    <OaTable
      :list="users"
      :total="formPage.total"
      :loading="loading"
      :page-no="formPage.pageNum ?? param.pageNo"
      :page-size="formPage.pageSize"
      :page-sizes="pageSizes"
      empty-text="没有数据"
      row-key="staffId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="orgName" label="机构" min-width="130" show-overflow-tooltip />
      <el-table-column prop="stationName" label="岗位" min-width="110" show-overflow-tooltip />
      <el-table-column prop="staffName" label="用户名称" min-width="100" />
      <el-table-column label="员工职级" min-width="100">
        <template #default="{ row }">
          <span>{{ jobLevelCellText(row.jobLevel) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="考核周期" min-width="90">
        <template #default="{ row }">
          <span>{{ performanceCycleCellText(row.performanceCycle) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="内容结构" min-width="100">
        <template #default="{ row }">
          <span>{{ contentTypeCellText(row.contentType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="评价方式" min-width="90">
        <template #default="{ row }">
          <span>{{ evaluationTypeCellText(row.evaluationType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="上期计划续入" min-width="110">
        <template #default="{ row }">
          <span>{{ carryForwardCellText(row.carryForwardEnabled) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="考核表" min-width="80">
        <template #default="{ row }">
          <span :class="'form-state-' + assessmentFormCellState(row)">
            {{ assessmentFormCellText(row) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="evaluatorStaff" label="考核人" min-width="100" show-overflow-tooltip />
      <el-table-column label="操作" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            type="primary"
            size="small"
            :disabled="partialAuthority"
            @click="openConfigDetail(row)"
          >
            配置
          </el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>

  <div v-else class="guard-container">
    <p>{{ countdown }}</p>
  </div>
</template>

<style scoped lang="scss">
.setting-card {
  margin-bottom: 16px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.filter-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }
}

.filter-select {
  width: 150px;
}

.filter-input {
  width: 160px;
}

.status-line {
  line-height: 1.9;
  font-size: var(--font-size-small);
  color: var(--text);
}

.status-enabled {
  color: var(--green);
}

.status-disabled,
.form-state-missing {
  color: var(--red);
}

.form-state-disabled {
  color: var(--perf-warning-hint);
}

.guard-container {
  padding: 20px;
  text-align: center;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}
</style>
