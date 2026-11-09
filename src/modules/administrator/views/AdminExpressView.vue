<script setup lang="ts">
/**
 * 行政寄件管理主视图（T-0026，/administrator/Express）
 * 对照旧前端：src/views/adminitstrator/Express.vue:1-671
 *
 * LI-101 落实：
 * - ③ 日期控件统一 el-date-picker（旧 :44,49,60,65 为 type="date" 原生输入）；
 *   查询时重置 pageNo = 1（旧 :445-447 不重置）；
 * - ④ 导出记录由旧 :475-484 window.open URL 直拼 token 改为 Blob 鉴权下载
 *   （downloadExpressApi），后端导出路径与查询参数原样不变。
 *
 * 行为差异（已在核对表登记）：
 * - 旧 paramData 的 ownerName/departmentName 为模板未绑定的冗余键（模板实际绑定
 *   param.owner / param.department），按接口契约零改动原样保留；
 * - 「确认」按钮由旧 :123 的 disabled 语义保持为 state === 1 时禁用；
 * - 旧 :284-305 的 takeOutData / tabIndexOut / onOutManSelect / onClickOutMan / takeOut
 *   为无 UI 入口的死代码，不迁移（D17 死代码剔除）。
 */
import { onMounted, reactive, ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  downloadExpressApi,
  fetchExpressPageApi,
  removeParcelApi,
  type ParcelExpressItem
} from '@/api/administrator'
import {
  assignSerialNumbers,
  buildDownloadParams,
  buildParcelPageQuery,
  canOperateParcelRow,
  formatCellText,
  formatExpressStateText,
  formatParcelTypeText,
  formatPayTypeText
} from '../composables/administratorPure'
import { DEFAULT_PARCEL_PAGE_QUERY, EXPRESS_STATE_OPTIONS, PARCEL_TYPE_OPTIONS } from '../types'
import type { ParcelPageQueryState } from '../types'
import ParcelEntryDialog from '../components/ParcelEntryDialog.vue'
import ParcelVerifyDialog from '../components/ParcelVerifyDialog.vue'

const expressNumber = ref('')
const owner = ref('')
const department = ref('')
const type = ref<string | number>('')
const state = ref<string | number>('')
const inDateStart = ref('')
const inDateEnd = ref('')
const outDateStart = ref('')
const outDateEnd = ref('')

/** 查询参数（对齐旧 :227-239 的 paramData，含模板绑定键 owner/department） */
const query = reactive<ParcelPageQueryState>({ ...DEFAULT_PARCEL_PAGE_QUERY })

const loading = ref(false)
const exporting = ref(false)
const parcelList = ref<ParcelExpressItem[]>([])
const total = ref(0)

/** 寄件录入弹窗 */
const entryDialogVisible = ref(false)
/** 确认寄出（核实）弹窗 */
const verifyDialogVisible = ref(false)
const verifyRow = ref<ParcelExpressItem | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await fetchExpressPageApi(buildParcelPageQuery(query))
    parcelList.value = assignSerialNumbers(res?.list)
    total.value = res?.total ?? 0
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

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :448-451 onReset） */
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

/** 添加快递包裹信息（对齐旧 :506-509 onAdd） */
function handleAdd() {
  entryDialogVisible.value = true
}

/**
 * 导出记录（LI-101-④：旧 :475-484 window.open 直拼 token；改 Blob 鉴权下载）
 * 参数与旧 util.obj2String(this.param) 等价（含 pageNo/pageSize 原样保留）
 */
async function handleExport() {
  exporting.value = true
  try {
    await downloadExpressApi(buildDownloadParams(query) as Record<string, string>)
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导出失败')
  } finally {
    exporting.value = false
  }
}

/** 打开确认寄出弹窗（对齐旧 :577-582 onVerify，回填 parcelId 与 payer） */
function handleVerify(row: ParcelExpressItem) {
  verifyRow.value = row
  verifyDialogVisible.value = true
}

/** 取消寄件（对齐旧 :625-639 onDelete，确认文案「您确认取消该寄件吗？」） */
async function handleDelete(row: ParcelExpressItem) {
  try {
    await ElMessageBox.confirm('您确认取消该寄件吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeParcelApi(row.parcelId as number | string)
  ElMessage.success('取消成功！')
  void loadData()
}

onMounted(loadData)
</script>

<template>
  <div class="admin-express-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <template #extra>
        <el-button type="success" @click="handleAdd">添加</el-button>
        <el-button type="success" :icon="Download" :loading="exporting" @click="handleExport">
          导出记录
        </el-button>
      </template>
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
            v-for="item in EXPRESS_STATE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="寄件时间范围：">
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
      <el-form-item label="确认时间范围：">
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
    </OaSearchBar>

    <OaTable
      :list="parcelList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="parcelId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="serialNumber" label="序号" width="70" align="center" />
      <el-table-column prop="department" label="部门" min-width="130" show-overflow-tooltip />
      <el-table-column prop="sender" label="寄件人" min-width="95" show-overflow-tooltip />
      <el-table-column
        prop="expressNumber"
        label="快递单号"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column label="包裹类型" min-width="95">
        <template #default="{ row }">
          <span>{{ formatParcelTypeText(row.type) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="sendTime" label="寄件时间" min-width="155" show-overflow-tooltip />
      <el-table-column label="包裹状态" min-width="95">
        <template #default="{ row }">
          <span>{{ formatExpressStateText(row.state) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="确认人" min-width="95">
        <template #default="{ row }">
          <span>{{ formatCellText(row.verifyMan) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="确认时间" min-width="155">
        <template #default="{ row }">
          <span>{{ formatCellText(row.verifyDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="寄付/到付" min-width="100">
        <template #default="{ row }">
          <span>{{ formatPayTypeText(row.payType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="费用归属" min-width="100">
        <template #default="{ row }">
          <span>{{ formatCellText(row.payer) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注(寄件目的地)" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.remark) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="130" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            :disabled="!canOperateParcelRow(row)"
            @click="handleVerify(row)"
          >
            确认
          </el-button>
          <el-button
            link
            type="danger"
            :disabled="!canOperateParcelRow(row)"
            @click="handleDelete(row)"
          >
            取消
          </el-button>
        </template>
      </el-table-column>
    </OaTable>

    <ParcelEntryDialog v-model="entryDialogVisible" kind="express" @saved="loadData()" />
    <ParcelVerifyDialog v-model="verifyDialogVisible" :row="verifyRow" @saved="loadData()" />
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
