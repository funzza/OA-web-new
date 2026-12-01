<script setup lang="ts">
/**
 * 行政收件管理主视图（T-0026，/administrator/Receive）
 * 对照旧前端：src/views/adminitstrator/Receive.vue:1-672
 *
 * LI-101 落实：
 * - ③ 日期控件统一 el-date-picker（旧 :44,49,60,65 为 type="date" 原生输入）；
 *   查询时重置 pageNo = 1（旧 :480-482 不重置）；
 * - ④ 导出记录由旧 :510-519 window.open URL 直拼 token 改为 Blob 鉴权下载
 *   （downloadReceiveApi），后端导出路径与查询参数原样不变。
 *
 * 行为差异（已在核对表登记）：
 * - 旧 paramData 的 ownerName/departmentName 为模板未绑定的冗余键（模板实际绑定
 *   param.owner / param.department），按接口契约零改动原样保留；
 * - 录入与代取件弹窗由 b-tabs 双页签内嵌员工网格改为 OaStaffPickerDialog 选人弹窗。
 */
import { onMounted, reactive, ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  downloadReceiveApi,
  fetchReceivePageApi,
  removeParcelApi,
  type ParcelReceiveItem
} from '@/api/administrator'
import {
  assignSerialNumbers,
  buildDownloadParams,
  buildParcelPageQuery,
  canOperateParcelRow,
  formatCellText,
  formatParcelTypeText,
  formatPayTypeText,
  formatReceiveStateText
} from '../composables/administratorPure'
import { DEFAULT_PARCEL_PAGE_QUERY, PARCEL_TYPE_OPTIONS, RECEIVE_STATE_OPTIONS } from '../types'
import type { ParcelPageQueryState } from '../types'
import ParcelEntryDialog from '../components/ParcelEntryDialog.vue'
import ParcelTakeOutDialog from '../components/ParcelTakeOutDialog.vue'

const expressNumber = ref('')
const owner = ref('')
const department = ref('')
const type = ref<string | number>('')
const state = ref<string | number>('')
const inDateStart = ref('')
const inDateEnd = ref('')
const outDateStart = ref('')
const outDateEnd = ref('')

/** 查询参数（对齐旧 :254-266 的 paramData，含模板绑定键 owner/department） */
const query = reactive<ParcelPageQueryState>({ ...DEFAULT_PARCEL_PAGE_QUERY })

const loading = ref(false)
const loadError = ref('')
const exporting = ref(false)
const parcelList = ref<ParcelReceiveItem[]>([])
const total = ref(0)

/** 收件录入弹窗 */
const entryDialogVisible = ref(false)
/** 代取件弹窗 */
const takeOutDialogVisible = ref(false)
const takeOutRow = ref<ParcelReceiveItem | null>(null)

function resolveLoadError(err: unknown): string {
  const message = err instanceof Error ? err.message.trim() : ''
  return message && !/^-?\d+$/.test(message) ? message : '行政收件列表加载失败，请稍后重试'
}

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await fetchReceivePageApi(buildParcelPageQuery(query))
    parcelList.value = assignSerialNumbers(res?.list)
    total.value = res?.total ?? 0
  } catch (err: unknown) {
    parcelList.value = []
    total.value = 0
    loadError.value = resolveLoadError(err)
  } finally {
    loading.value = false
  }
}

/** 查询：同步筛选条件并回第 1 页（LI-101-③） */
function handleSearch() {
  query.pageNo = 1
  query.expressNumber = expressNumber.value
  query.owner = owner.value
  query.department = department.value
  query.type = type.value
  query.state = state.value
  query.inDateStart = inDateStart.value
  query.inDateEnd = inDateEnd.value
  query.outDateStart = outDateStart.value
  query.outDateEnd = outDateEnd.value
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :483-486 onReset） */
function handleReset() {
  expressNumber.value = ''
  owner.value = ''
  department.value = ''
  type.value = ''
  state.value = ''
  inDateStart.value = ''
  inDateEnd.value = ''
  outDateStart.value = ''
  outDateEnd.value = ''
  Object.assign(query, DEFAULT_PARCEL_PAGE_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 添加快递包裹信息（对齐旧 :541-544 onAdd） */
function handleAdd() {
  entryDialogVisible.value = true
}

/**
 * 导出记录（LI-101-④：旧 :510-519 window.open 直拼 token；改 Blob 鉴权下载）
 * 参数与旧 util.obj2String(this.param) 等价（含 pageNo/pageSize 原样保留）
 */
async function handleExport() {
  exporting.value = true
  try {
    await downloadReceiveApi(buildDownloadParams(query))
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导出失败')
  } finally {
    exporting.value = false
  }
}

/** 打开代取件弹窗（对齐旧 :629-638 onTakeOut） */
function handleTakeOut(row: ParcelReceiveItem) {
  takeOutRow.value = row
  takeOutDialogVisible.value = true
}

/** 删除（对齐旧 :612-627 onDelete，确认文案「您确认删除该条信息吗？」） */
async function handleDelete(row: ParcelReceiveItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeParcelApi(row.parcelId ?? '')
  ElMessage.success('删除成功！')
  void loadData()
}

onMounted(loadData)
</script>

<template>
  <div class="admin-receive-view">
    <OaSearchBar collapsible :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="单号：">
        <el-input
          v-model="expressNumber"
          placeholder="请输入单号"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="姓名：">
        <el-input
          v-model="owner"
          placeholder="请输入姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="部门：">
        <el-input
          v-model="department"
          placeholder="请输入部门名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <template #advanced>
        <el-form-item label="类型：">
          <el-select v-model="type" placeholder="请选择包裹类型" clearable class="query-select">
            <el-option
              v-for="item in PARCEL_TYPE_OPTIONS"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="状态：">
          <el-select v-model="state" placeholder="请选择包裹状态" clearable class="query-select">
            <el-option
              v-for="item in RECEIVE_STATE_OPTIONS"
              :key="String(item.value)"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="录入时间范围：">
          <div class="date-range">
            <el-date-picker
              v-model="inDateStart"
              type="date"
              placeholder="起始日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              clearable
              class="query-date"
            />
            <span class="date-sep">至</span>
            <el-date-picker
              v-model="inDateEnd"
              type="date"
              placeholder="结束日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              clearable
              class="query-date"
            />
          </div>
        </el-form-item>
        <el-form-item label="取出时间范围：">
          <div class="date-range">
            <el-date-picker
              v-model="outDateStart"
              type="date"
              placeholder="起始日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              clearable
              class="query-date"
            />
            <span class="date-sep">至</span>
            <el-date-picker
              v-model="outDateEnd"
              type="date"
              placeholder="结束日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              clearable
              class="query-date"
            />
          </div>
        </el-form-item>
      </template>
    </OaSearchBar>

    <OaTable
      :list="parcelList"
      :total="total"
      :loading="loading"
      :error="loadError"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="parcelId"
      @pagination-change="handlePaginationChange"
      @retry="loadData"
    >
      <template #toolbar-left>
        <el-button type="primary" plain @click="handleAdd">添加</el-button>
        <el-button :icon="Download" :loading="exporting" @click="handleExport">
          导出记录
        </el-button>
      </template>
      <el-table-column prop="serialNumber" label="序号" width="68" align="center" />
      <el-table-column prop="department" label="部门" min-width="140" show-overflow-tooltip />
      <el-table-column prop="owner" label="姓名" min-width="96" show-overflow-tooltip />
      <el-table-column
        prop="expressNumber"
        label="快递单号"
        min-width="184"
        show-overflow-tooltip
      />
      <el-table-column label="包裹类型" min-width="104">
        <template #default="{ row }">
          <span>{{ formatParcelTypeText(row.type) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="inMan" label="录入人" min-width="96" show-overflow-tooltip />
      <el-table-column prop="inDate" label="录入时间" min-width="174" show-overflow-tooltip />
      <el-table-column label="包裹状态" min-width="104">
        <template #default="{ row }">
          <span>{{ formatReceiveStateText(row.state) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件人" min-width="96" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.outMan) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件时间" min-width="174" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.outDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="寄付/到付" min-width="108">
        <template #default="{ row }">
          <span>{{ formatPayTypeText(row.payType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="费用归属" min-width="108" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.payer) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注(寄件目的地)" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.remark) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="150" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            :disabled="!canOperateParcelRow(row)"
            @click="handleTakeOut(row)"
          >
            代取件
          </el-button>
          <el-button
            link
            type="danger"
            :disabled="!canOperateParcelRow(row)"
            @click="handleDelete(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </OaTable>

    <ParcelEntryDialog v-model="entryDialogVisible" kind="receive" @saved="loadData()" />
    <ParcelTakeOutDialog v-model="takeOutDialogVisible" :row="takeOutRow" @saved="loadData()" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 170px;
}

.query-date {
  width: 145px;
}

.date-range {
  display: flex;
  align-items: center;
  gap: 6px;
}

.date-sep {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
