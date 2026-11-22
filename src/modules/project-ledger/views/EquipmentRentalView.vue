<script setup lang="ts">
/**
 * 设备租赁费结算单主视图（T-0033，/project/equipmentRental）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/EquipmentRental.vue:247-366（列表态）、:930-945（分页查询）、
 *   :1046-1085（单行/批量删除）、:701-715（init 读 $route.query.projectId）
 * LI-112④：旧导出按钮误指 /project/conbook/exportConbook 且后端无设备导出接口，新仓移除。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  delEqumentApi,
  getEquipmentAttachsApi,
  pageEqumentApi,
  removeEquipmentAttachApi
} from '@/api/project/ledger'
import type { EquipmentRentalItem } from '@/api/project/ledgerTypes'
import { DEFAULT_EQUIPMENT_QUERY } from '../types'
import EquipmentRentalEditDialog from '../components/equipment-rental/EquipmentRentalEditDialog.vue'
import LedgerAttachDialog from '../components/LedgerAttachDialog.vue'
import { isLedgerDraftState } from '../composables/ledgerFormPure'

const route = useRoute()
const router = useRouter()

/** 筛选条件（旧 accountParam 的 UI 绑定字段） */
const search = reactive({
  tenantryName: '',
  startTime: '',
  endTime: ''
})

/** 分页参数（旧 EquipmentRental.vue:408-416 的 paramData） */
const page = reactive({ ...DEFAULT_EQUIPMENT_QUERY })

const loading = ref(false)
const equipmentList = ref<EquipmentRentalItem[]>([])
const total = ref(0)
const selectedIds = ref<Array<string | number>>([])

/** 路由带入的项目 ID（旧 init：$route.query.projectId，用于合同弹窗过滤） */
const routeProjectId = ref<string | number>('')

/** 新增/编辑/详情弹窗 */
const dialogVisible = ref(false)
const editingEquipment = ref<EquipmentRentalItem | null>(null)
const detailReadonly = ref(false)

/** 附件弹窗 */
const attachDialogVisible = ref(false)
const attachRowId = ref<string | number>('')

function buildQuery() {
  return {
    ...page,
    projectName: '',
    projectId: '',
    tenantryName: search.tenantryName,
    startTime: search.startTime,
    endTime: search.endTime
  }
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageEqumentApi(buildQuery())
    equipmentList.value = res.list || []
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
  Object.assign(search, { tenantryName: '', startTime: '', endTime: '' })
  Object.assign(page, DEFAULT_EQUIPMENT_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  page.pageNo = params.pageNo
  page.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = (rows as EquipmentRentalItem[]).map((row) => row.seqId ?? '')
}

function handleAdd() {
  editingEquipment.value = null
  detailReadonly.value = false
  dialogVisible.value = true
}

function handleEdit(row: EquipmentRentalItem) {
  editingEquipment.value = row
  detailReadonly.value = false
  dialogVisible.value = true
}

/** 详情（旧 onDetail：isEdit=false 只读态） */
function handleDetail(row: EquipmentRentalItem) {
  editingEquipment.value = row
  detailReadonly.value = true
  dialogVisible.value = true
}

/** 单行删除（旧 onDelete：确认文案「确定要删除吗？」） */
async function handleDelete(row: EquipmentRentalItem) {
  try {
    await ElMessageBox.confirm('确定要删除吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await delEqumentApi([row.seqId ?? ''])
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/** 批量删除（旧 onBatchDelete：确认文案「确定要删除选择的合同台账吗？」） */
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
  await delEqumentApi(selectedIds.value)
  ElMessage.success({ message: '删除成功！', duration: 800 })
  page.pageNo = 1
  void loadData()
}

/** 附件弹窗（旧 onAddAttach：查询 + 勾选批量删除） */
function handleAttach(row: EquipmentRentalItem) {
  attachRowId.value = row.seqId ?? ''
  attachDialogVisible.value = true
}

function onScan(projectId: string | number | undefined) {
  if (projectId === '' || projectId === null || projectId === undefined) return
  void router.push({ path: '/project/detail', query: { projectId: String(projectId) } })
}

onMounted(() => {
  const queryProjectId = route.query.projectId
  routeProjectId.value = queryProjectId == null ? '' : String(queryProjectId)
  void loadData()
})

// 缺陷 5：路由 query.projectId 切换（项目详情跳转/返回）时同步项目过滤并回到第一页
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
  <div class="equipment-rental-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="承租方名称：">
        <el-input
          v-model="search.tenantryName"
          placeholder="承租方名称"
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
      :list="equipmentList"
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
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <!--
              缺陷 4：后端新增保存不给 isState 赋值，库表 NULL 经 Jackson2Object
              全局 null -> "" 序列化为 isState: ""；旧前端 isState == 0 因
              "" == 0 松散比较为真而正常显示，原 String(row.isState ?? 0) === '0'
              得 "" 判否致按钮消失。改用 isLedgerDraftState 显式判空。
            -->
            <el-button
              v-if="isLedgerDraftState(row.isState)"
              link
              type="primary"
              @click="handleEdit(row)"
            >
              修改
            </el-button>
            <el-button
              v-if="isLedgerDraftState(row.isState)"
              link
              type="danger"
              @click="handleDelete(row)"
            >
              删除
            </el-button>
            <el-button link type="primary" @click="handleAttach(row)">附件</el-button>
            <el-button link type="primary" @click="handleDetail(row)">详情</el-button>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="legalNo" label="案号" min-width="100" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="onScan(row.projectId)">
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column
        prop="tenantryName"
        label="承租方名称"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column prop="contractName" label="合同名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="contractNo" label="合同编号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="lessorName" label="出租方名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="invoiceNo" label="发票号码" min-width="110" show-overflow-tooltip />
      <el-table-column prop="currentSettlementAmount" label="本次结算金额" min-width="110" />
      <el-table-column prop="accruedSettlementAmount" label="开累结算金额)" min-width="110" />
      <el-table-column prop="bySettlementAmount" label="截至本次结算已付金额" min-width="130" />
      <el-table-column prop="byOweAmount" label="截止本次结算欠付金额" min-width="130" />
      <el-table-column prop="byInvoiceAmount" label="截止本次结算发票到位金额" min-width="150" />
      <el-table-column
        prop="detail"
        label="本期结算扣款事由明细"
        min-width="180"
        show-overflow-tooltip
      />
      <el-table-column prop="registerName" label="登记人" min-width="90" />
    </OaTable>

    <EquipmentRentalEditDialog
      v-model="dialogVisible"
      :equipment="editingEquipment"
      :readonly="detailReadonly"
      :initial-project-id="routeProjectId"
      @saved="loadData"
    />

    <LedgerAttachDialog
      v-model="attachDialogVisible"
      title="设备台账附件"
      :row-id="attachRowId"
      :load-attachs="getEquipmentAttachsApi"
      :remove-attachs="removeEquipmentAttachApi"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.query-date {
  width: 170px;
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
