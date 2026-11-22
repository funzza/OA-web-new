<script setup lang="ts">
/**
 * 法务台账主视图（T-0033，/project/legal）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/LegalStanding.vue:307-512（列表态）、:940-956（分页查询）、
 *   :1079-1118（单行/批量删除）、:987-994（导出）、:832-838（模板下载）、
 *   :863-878（init 读 $route.query.projectId/projectName）
 * LI-112②：旧 buildQueryParams（:818-830）读不存在的 this.paramData 致导出崩溃，
 * 新仓经 buildLegalExportParams 从查询对象读取；LI-112④：导出/模板下载改 Blob 鉴权下载。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  delLegalApi,
  downloadLegalTemplateApi,
  getLegalApi,
  getLegalAttachsApi,
  outPutLegalApi
} from '@/api/project/ledger'
import type { LegalItem } from '@/api/project/ledgerTypes'
import { DEFAULT_LEGAL_QUERY } from '../types'
import LegalEditDialog from '../components/legal/LegalEditDialog.vue'
import LedgerAttachDialog from '../components/LedgerAttachDialog.vue'
import {
  buildLegalExportParams,
  formatDateSafe,
  pickLegalCaseCloseName
} from '../composables/useProjectLedgerPure'

const route = useRoute()
const router = useRouter()

/** 筛选条件（旧 accountParam 的 UI 绑定字段） */
const search = reactive({
  plaintiff: '',
  projectName: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 LegalStanding.vue:522-530 的 paramData，seqId/plaintiff 为冗余字段） */
const page = reactive({ ...DEFAULT_LEGAL_QUERY })

/** 路由带入的项目 ID（旧 init：$route.query.projectId，作为查询过滤条件） */
const routeProjectId = ref<string | number>('')

const loading = ref(false)
const legalList = ref<LegalItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 新增/编辑/详情弹窗 */
const dialogVisible = ref(false)
const editingLegal = ref<LegalItem | null>(null)
const detailReadonly = ref(false)

/** 附件弹窗（旧附件弹窗为纯查看，无删除入口） */
const attachDialogVisible = ref(false)
const attachRowId = ref<string | number>('')

function buildQuery() {
  return {
    ...page,
    plaintiff: search.plaintiff,
    projectName: search.projectName,
    projectId: routeProjectId.value === '' ? '' : String(routeProjectId.value),
    startTime: search.startTime,
    endTime: search.endTime
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await getLegalApi(buildQuery())
    legalList.value = res.list || []
    total.value = res.total || 0
    selectedIds.value = []
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  page.pageNo = 1
  void loadData()
}

function handleReset() {
  Object.assign(search, { plaintiff: '', projectName: '', startTime: '', endTime: '' })
  Object.assign(page, DEFAULT_LEGAL_QUERY)
  routeProjectId.value = ''
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as LegalItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingLegal.value = null
  detailReadonly.value = false
  dialogVisible.value = true
}

function handleEdit(row: LegalItem) {
  editingLegal.value = row
  detailReadonly.value = false
  dialogVisible.value = true
}

/** 详情（旧 onDetail：isEdit=false 只读态） */
function handleDetail(row: LegalItem) {
  editingLegal.value = row
  detailReadonly.value = true
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete：确认文案「确定要删除选择的合同台账吗？」） */
async function handleDelete(row: LegalItem) {
  try {
    await ElMessageBox.confirm('确定要删除选择的合同台账吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delLegalApi([row.seqId ?? ''])
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/** 批量删除（旧 onBatchDelete） */
async function handleBatchDelete() {
  if (selectedIds.value.length === 0) return
  try {
    await ElMessageBox.confirm('确定要删除选择的合同台账吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delLegalApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/**
 * 导出（LI-112②④）
 * 旧 onOutputAccount：buildQueryParams 崩溃点修复后，经 obj2String 将查询参数
 * 原样随请求传递（后端仅使用 projectName/legalNo 过滤，其余参数按旧契约保留），
 * 并由 window.open 拼 token 改为 Blob 鉴权下载
 */
async function handleExport() {
  const params = buildLegalExportParams(buildQuery())
  await outPutLegalApi(params)
}

/** 下载模板（旧 onDownloadContract：legallDownload 保留双 l 拼写，Blob 下载） */
async function handleDownloadTemplate() {
  await downloadLegalTemplateApi()
}

/** 附件弹窗（旧 onAddAttach：getLegalAttachs 纯查看） */
function handleAttach(row: LegalItem) {
  attachRowId.value = row.seqId ?? ''
  attachDialogVisible.value = true
}

function onScan(projectId: string | number | undefined) {
  if (projectId === '' || projectId === null || projectId === undefined) return
  void router.push({
    path: '/project/detail',
    query: { projectId: String(projectId), isScan: '1' }
  })
}

onMounted(() => {
  const queryProjectId = route.query.projectId
  routeProjectId.value = queryProjectId == null ? '' : String(queryProjectId)
  void loadData()
})

// 缺陷 5：路由 query.projectId 切换（项目详情跳转/返回）时同步查询过滤并回到第一页
// 写法对齐 src/modules/project-contract/views/ProjectConbookView.vue:178-184
watch(
  () => route.query.projectId,
  () => {
    const queryProjectId = route.query.projectId
    routeProjectId.value = queryProjectId == null ? '' : String(queryProjectId)
    page.pageNo = 1
    void loadData()
  }
)
</script>

<template>
  <div class="legal-standing-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="原告：">
        <el-input
          v-model="search.plaintiff"
          placeholder="请输入原告"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="项目名称：">
        <el-input
          v-model="search.projectName"
          placeholder="请输入项目名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="登记日期：">
        <el-date-picker
          v-model="search.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择开始日期"
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="search.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="请选择结束日期"
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="legalList"
      :total="total"
      :loading="loading"
      :page-no="page.pageNo"
      :page-size="page.pageSize"
      :page-sizes="[10]"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button @click="handleExport">导出</el-button>
          <el-button @click="handleDownloadTemplate">下载模板</el-button>
          <el-button type="primary" @click="handleAdd">新增</el-button>
          <el-button type="danger" :disabled="selectedIds.length === 0" @click="handleBatchDelete">
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="45" reserve-selection />
      <el-table-column
        type="index"
        :index="(idx: number) => (page.pageNo - 1) * page.pageSize + idx + 1"
        label="序号"
        width="60"
        align="center"
      />
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            <el-button link type="primary" @click="handleAttach(row)">附件</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="案号" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="handleDetail(row)">{{ row.legalNo }}</el-button>
        </template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column prop="contractor" label="承包人" min-width="100" show-overflow-tooltip />
      <el-table-column prop="contractName" label="合同名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="plaintiff" label="原告" min-width="100" show-overflow-tooltip />
      <el-table-column prop="defendant" label="被告" min-width="100" show-overflow-tooltip />
      <el-table-column prop="dirtter" label="第三人" min-width="100" show-overflow-tooltip />
      <el-table-column prop="legalReason" label="案由" min-width="140" show-overflow-tooltip />
      <el-table-column label="开庭时间" width="120" align="center">
        <template #default="{ row }">{{ formatDateSafe(row.courtDate) }}</template>
      </el-table-column>
      <el-table-column
        prop="claims"
        label="诉讼请求（或仲裁请求)"
        min-width="200"
        show-overflow-tooltip
      />
      <el-table-column prop="acceptOrg" label="受理机构" min-width="100" show-overflow-tooltip />
      <el-table-column prop="caseProceess" label="案件进程" min-width="180" show-overflow-tooltip />
      <el-table-column label="案件结案情况" min-width="100" show-overflow-tooltip>
        <template #default="{ row }">{{ pickLegalCaseCloseName(row) }}</template>
      </el-table-column>
      <el-table-column
        prop="propertyPreservation"
        label="财产保全情况"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column prop="executiveName" label="执行情况" min-width="80" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="180" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" min-width="90" />
    </OaTable>

    <LegalEditDialog
      v-model="dialogVisible"
      :legal="editingLegal"
      :readonly="detailReadonly"
      @saved="loadData"
    />

    <LedgerAttachDialog
      v-model="attachDialogVisible"
      title="法务台账附件"
      :row-id="attachRowId"
      readonly
      :load-attachs="getLegalAttachsApi"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-date,
:deep(.query-date.el-date-editor.el-input) {
  width: 150px;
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
