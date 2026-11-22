<script setup lang="ts">
/**
 * 未打卡记录主视图（/crm/attenRecord）
 * 对照旧前端：src/views/crm/staff/AttenRecord.vue:1-276（基准 commit 87d191f7...）
 *
 * LI-095 清理范围仅限裁定项：空 operation 操作列（旧 :156 声明列但无插槽）、复制残留的
 * formData 死代码（旧 :87-112，来自蔬菜管理页）。行点击跳流程详情（旧 :237-265 rowClicked）
 * 经后端实证为活功能：getDetail 为 select * 全实体查询（StmAttenRecordMapper.xml:21-22），
 * recordType（1 外出/2 考勤异常/3 出差/4 休假）与 wfInstId 均真实返回，故予恢复。
 *
 * 接口注意：POST /staff/atten/info 响应体为 { pageInfo: PageInfo } 嵌套
 * （后端 StmAttenRecordServiceImpl.java:36-38），与其它分页接口不同。
 */
import { Download } from '@element-plus/icons-vue'
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  downloadAttenRecordApi,
  pageAttenRecordApi,
  type AttenRecordItem
} from '@/api/crm/attendance'
import { clampPageNo, formatDateYmd, toSafeNumber } from '../composables/crmAttendancePure'

const router = useRouter()

/** 行点击跳转流程详情路径映射（旧 AttenRecord.vue:237-254 rowClicked switch） */
const RECORD_TYPE_FLOW_PATH: Record<number, string> = {
  1: '/flow/outapply',
  2: '/flow/unusual',
  3: '/flow/worktravel',
  4: '/flow/holiday'
}

/** 初始查询参数（旧 paramData :78-85） */
const INITIAL_PARAMS = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  attenType: '',
  startTime: '',
  endTime: ''
}

const param = reactive({ ...INITIAL_PARAMS })
const loading = ref(false)
const exporting = ref(false)
const list = ref<AttenRecordItem[]>([])
const total = ref(0)

/** 加载分页（旧 :227-235；响应为 { pageInfo } 嵌套） */
async function loadData() {
  loading.value = true
  try {
    const res = await pageAttenRecordApi({ ...param })
    const pageInfo = res?.pageInfo
    const rows = Array.isArray(pageInfo?.list) ? pageInfo.list : []
    // 页内序号回填（旧 :229-231）
    list.value = rows.map((row, idx) => ({ ...row, ordNum: idx + 1 }))
    total.value = toSafeNumber(pageInfo?.total)
    const pages = toSafeNumber(pageInfo?.pages)
    if (param.pageNo > 1 && pages > 0 && param.pageNo > pages) {
      param.pageNo = clampPageNo(param.pageNo, pages)
      await loadData()
    }
  } catch {
    // 请求失败由拦截器统一提示
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（旧 onSearch :215-219） */
function handleSearch() {
  param.pageNo = 1
  loadData()
}

/** 重置：恢复初始参数（旧 onReset :220-224） */
function handleReset() {
  Object.assign(param, INITIAL_PARAMS)
  loadData()
}

/** OaTable 分页变化（含页码与页容量；页容量变化时回第 1 页） */
function handlePaginationChange(next: { pageNo: number; pageSize: number }) {
  const sizeChanged = next.pageSize !== param.pageSize
  param.pageSize = next.pageSize
  param.pageNo = sizeChanged ? 1 : next.pageNo
  loadData()
}

/** 导出（旧 :266-273 window.open+token；改 Blob 下载，参数含 pageNo/pageSize 原样保留） */
async function handleExport() {
  exporting.value = true
  try {
    await downloadAttenRecordApi({ ...param })
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导出失败')
  } finally {
    exporting.value = false
  }
}

/**
 * 行点击跳转流程详情（旧 :237-265 rowClicked）
 * recordType：1 外出 / 2 考勤异常 / 3 出差 / 4 休假；未匹配时路径为 /flow/（落入建设中兜底）
 * OaTable 的 row-click 入参为宽类型（src/components/table/OaTable.vue:49），
 * 此处经类型守卫收敛为 AttenRecordItem，并对 recordType 做空串防御
 */
function isAttenRecordRow(raw: unknown): raw is AttenRecordItem {
  return typeof raw === 'object' && raw !== null
}

function handleRowClick(row: unknown) {
  if (!isAttenRecordRow(row)) return
  const recordType = row.recordType
  const basePath =
    recordType === '' || recordType === null || recordType === undefined
      ? '/flow/'
      : (RECORD_TYPE_FLOW_PATH[toSafeNumber(recordType)] ?? '/flow/')
  router.push(`${basePath}?wfInstId=${row.wfInstId ?? ''}`)
}

onMounted(loadData)
</script>

<template>
  <div class="crm-atten-record-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="员工姓名：">
        <el-input
          v-model="param.staffName"
          placeholder="请输入员工姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <!-- 旧 :14-16 未打卡类型为自由文本输入（非字典下拉），保持一致 -->
      <el-form-item label="未打卡类型：">
        <el-input
          v-model="param.attenType"
          placeholder="请输入未打卡类型"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="开始日期：">
        <el-date-picker
          v-model="param.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="截至日期：">
        <el-date-picker
          v-model="param.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          class="query-date"
        />
      </el-form-item>
      <template #extra>
        <el-button :icon="Download" :loading="exporting" @click="handleExport">导出</el-button>
      </template>
    </OaSearchBar>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
      @row-click="handleRowClick"
    >
      <el-table-column prop="ordNum" label="序号" width="70" align="center" />
      <el-table-column prop="staffName" label="员工姓名" min-width="110" show-overflow-tooltip />
      <el-table-column prop="orgName" label="员工机构" min-width="160" show-overflow-tooltip />
      <el-table-column prop="attenType" label="未打卡类型" min-width="120" show-overflow-tooltip />
      <!-- 旧 :43-45 dateFormat('yyyy-MM-dd') 格式化 -->
      <el-table-column label="开始日期" min-width="130">
        <template #default="{ row }">{{ formatDateYmd(row.startTime) }}</template>
      </el-table-column>
      <el-table-column label="截至日期" min-width="130">
        <template #default="{ row }">{{ formatDateYmd(row.endTime) }}</template>
      </el-table-column>
      <el-table-column
        prop="attenTime"
        label="未打卡时间点"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="remark" label="备注" min-width="160" show-overflow-tooltip />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 150px;
}

.query-date,
:deep(.query-date.el-date-editor.el-input) {
  --el-date-editor-width: 150px;
  width: 150px;
}
</style>
