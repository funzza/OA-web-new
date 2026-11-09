<script setup lang="ts">
/**
 * 个人寄件主视图（T-0026，/administrator/MYExpress，别名 /administrator/MyExpress）
 * 对照旧前端：src/views/adminitstrator/MyExpress.vue:1-575
 *
 * LI-101 落实：
 * - ② 旧 :106-109 将 <template slot="remark"> 误写为 <templage>，导致备注列插槽失效；
 *   新实现备注列正常渲染（空值经 formatCellText 显示 '/'）。
 * - ③ 日期控件统一 el-date-picker（旧 :33,38,49,54 为 type="date" 原生输入）；
 *   查询与页签切换均重置 pageNo = 1。
 *
 * 行为差异（已在核对表登记）：
 * - 旧 :424-427 onAdd / :495-507 onVerify / :526-543 takeOut 均无任何 UI 入口（死代码），
 *   且 onVerify 用 GET admin/verify 而后端仅有 @PostMapping；新实现不迁移这三段死代码。
 * - 任务卡 §4.1.5 要求实现「发起寄件」POST /express/transceiver/client/post，
 *   故待确认页签新增「发起寄件」按钮驱动 MyPostDialog（旧页无该按钮）。
 * - 「修改未确认寄件」在旧页面无任何 UI 与接口调用，不新增入口。
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  fetchExpressedHistoryApi,
  fetchUnConfirmedParcelApi,
  removeParcelApi,
  type ParcelExpressItem
} from '@/api/administrator'
import {
  assignSerialNumbers,
  buildMyExpressQuery,
  canOperateParcelRow,
  formatCellText,
  formatExpressStateText,
  formatParcelTypeText,
  formatPayTypeText
} from '../composables/administratorPure'
import { DEFAULT_MY_EXPRESS_QUERY, MY_EXPRESS_TABS, PARCEL_TYPE_OPTIONS } from '../types'
import type { MyExpressQueryState } from '../types'
import MyPostDialog from '../components/MyPostDialog.vue'

/** 页签：0 待确认包裹 / 1 历史寄出（对齐旧 :279 与 :545-553） */
const activeTab = ref(0)

const expressNumber = ref('')
const type = ref<string | number>('')
const remark = ref('')
const inDateStart = ref('')
const inDateEnd = ref('')
const outDateStart = ref('')
const outDateEnd = ref('')

/** 查询参数（对齐旧 :154-167 的 paramData，含 remark 关键词） */
const query = reactive<MyExpressQueryState>({ ...DEFAULT_MY_EXPRESS_QUERY })

const loading = ref(false)
const parcelList = ref<ParcelExpressItem[]>([])
const total = ref(0)

/** 发起寄件弹窗 */
const postDialogVisible = ref(false)

/** 待确认寄件（POST /express/transceiver/unConfirmed，旧 :378-389） */
async function loadUnConfirmed() {
  const res = await fetchUnConfirmedParcelApi(buildMyExpressQuery(query))
  parcelList.value = assignSerialNumbers(res?.list)
  total.value = res?.total ?? 0
}

/** 已寄出历史（POST /express/transceiver/history/expressed，旧 :391-402） */
async function loadHistory() {
  const res = await fetchExpressedHistoryApi(buildMyExpressQuery(query))
  parcelList.value = assignSerialNumbers(res?.list)
  total.value = res?.total ?? 0
}

/** 按当前页签取数 */
async function loadData() {
  loading.value = true
  try {
    if (activeTab.value === 1) {
      await loadHistory()
    } else {
      await loadUnConfirmed()
    }
  } finally {
    loading.value = false
  }
}

/** 查询：同步筛选条件并回第 1 页（对齐旧 :353-359 onSearch 的页签分支） */
function handleSearch() {
  query.pageNo = 1
  query.expressNumber = expressNumber.value
  query.type = type.value
  query.remark = remark.value
  query.inDateStart = inDateStart.value
  query.inDateEnd = inDateEnd.value
  query.outDateStart = outDateStart.value
  query.outDateEnd = outDateEnd.value
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :360-367 onReset 的页签分支） */
function handleReset() {
  expressNumber.value = ''
  type.value = ''
  remark.value = ''
  inDateStart.value = ''
  inDateEnd.value = ''
  outDateStart.value = ''
  outDateEnd.value = ''
  Object.assign(query, DEFAULT_MY_EXPRESS_QUERY)
  void loadData()
}

/** 页签切换：重置 pageNo 并按新页签取数（LI-101-③） */
function handleTabChange(value: unknown) {
  const tab = Number(value)
  activeTab.value = Number.isNaN(tab) ? 0 : tab
  query.pageNo = 1
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 打开发起寄件弹窗（任务卡 §4.1.5；旧页 onAdd 无 UI 入口） */
function handleAdd() {
  postDialogVisible.value = true
}

/** 取消寄件（对齐旧 :555-567 expressCancel，确认文案「您确认取消寄件吗？」） */
async function handleCancel(row: ParcelExpressItem) {
  try {
    await ElMessageBox.confirm('您确认取消寄件吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeParcelApi(row.parcelId as number | string)
  ElMessage.success('取消成功')
  void loadData()
}

onMounted(loadData)
</script>

<template>
  <div class="my-express-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <template v-if="activeTab === 0" #extra>
        <el-button type="success" @click="handleAdd">发起寄件</el-button>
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
      <el-form-item label="包裹类型：">
        <el-select v-model="type" placeholder="请选择包裹类型" clearable class="query-select">
          <el-option
            v-for="item in PARCEL_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="备注：">
        <el-input
          v-model="remark"
          placeholder="请输入备注关键词"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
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
      <el-form-item v-if="activeTab === 1" label="取出时间范围：">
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

    <div class="page-tabs">
      <el-radio-group v-model="activeTab" @change="handleTabChange">
        <el-radio-button v-for="tab in MY_EXPRESS_TABS" :key="tab.key" :value="tab.key">
          {{ tab.label }}
        </el-radio-button>
      </el-radio-group>
    </div>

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
      <!-- LI-101-②：旧 MyExpress.vue:106-109 误写 <templage> 致备注列插槽失效，此处正常渲染 -->
      <el-table-column label="备注(寄件目的地)" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.remark) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="110" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            v-if="activeTab === 0"
            link
            type="warning"
            :disabled="!canOperateParcelRow(row)"
            @click="handleCancel(row)"
          >
            取消寄件
          </el-button>
          <span v-else>/</span>
        </template>
      </el-table-column>
    </OaTable>

    <MyPostDialog v-model="postDialogVisible" @saved="loadData()" />
  </div>
</template>

<style scoped lang="scss">
.page-tabs {
  margin-bottom: 16px;
}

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
