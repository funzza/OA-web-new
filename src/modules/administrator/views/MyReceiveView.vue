<script setup lang="ts">
/**
 * 个人收件主视图（T-0026，/administrator/MyReceive）
 * 对照旧前端：src/views/adminitstrator/MyReceive.vue:1-397
 *
 * LI-101-③ 落实：日期控件统一 el-date-picker（旧 :26,31,42,47 为 type="date" 原生输入）；
 * 查询与页签切换均重置 pageNo = 1。
 *
 * 行为差异（已在核对表登记）：
 * - 旧 :309-316 getCurPage/goToCurrPage 在历史页签下仍调用 getParcelList()（待收接口），
 *   翻页会跳回待收列表；新实现按当前页签取数（纯前端缺陷，按 D17 修好）。
 */
import { onMounted, reactive, ref } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  fetchReceivedHistoryApi,
  fetchUnTakeParcelApi,
  type ParcelReceiveItem
} from '@/api/administrator'
import {
  assignSerialNumbers,
  buildMyReceiveQuery,
  formatCellText,
  formatParcelTypeText,
  formatPayTypeText,
  formatReceiveStateText
} from '../composables/administratorPure'
import { DEFAULT_MY_RECEIVE_QUERY, MY_RECEIVE_TABS, PARCEL_TYPE_OPTIONS } from '../types'
import type { MyReceiveQueryState } from '../types'
import MyReceiveSignDialog from '../components/MyReceiveSignDialog.vue'

/** 页签：0 待收包裹 / 1 历史收取（对齐旧 :243 注释与 :318-325） */
const activeTab = ref(0)

const expressNumber = ref('')
const type = ref<string | number>('')
const inDateStart = ref('')
const inDateEnd = ref('')
const outDateStart = ref('')
const outDateEnd = ref('')

/** 查询参数（对齐旧 :176-187 的 paramData） */
const query = reactive<MyReceiveQueryState>({ ...DEFAULT_MY_RECEIVE_QUERY })

const loading = ref(false)
const parcelList = ref<ParcelReceiveItem[]>([])
const total = ref(0)

/** 确认取件弹窗 */
const signDialogVisible = ref(false)
const signRow = ref<ParcelReceiveItem | null>(null)

/** 待收包裹（POST /express/transceiver/unTake，旧 :342-356） */
async function loadUnTake() {
  const res = await fetchUnTakeParcelApi(buildMyReceiveQuery(query))
  parcelList.value = assignSerialNumbers(res?.list)
  total.value = res?.total ?? 0
}

/** 历史收取（POST /express/transceiver/history/received，旧 :327-340） */
async function loadHistory() {
  const res = await fetchReceivedHistoryApi(buildMyReceiveQuery(query))
  parcelList.value = assignSerialNumbers(res?.list)
  total.value = res?.total ?? 0
}

/** 按当前页签取数（修复旧版翻页恒走待收接口的问题） */
async function loadData() {
  loading.value = true
  try {
    if (activeTab.value === 1) {
      await loadHistory()
    } else {
      await loadUnTake()
    }
  } finally {
    loading.value = false
  }
}

/** 查询：同步筛选条件并回第 1 页（对齐旧 :292-298 onSearch 的页签分支） */
function handleSearch() {
  query.pageNo = 1
  query.expressNumber = expressNumber.value
  query.type = type.value
  query.inDateStart = inDateStart.value
  query.inDateEnd = inDateEnd.value
  query.outDateStart = outDateStart.value
  query.outDateEnd = outDateEnd.value
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :300-307 onReset 的页签分支） */
function handleReset() {
  expressNumber.value = ''
  type.value = ''
  inDateStart.value = ''
  inDateEnd.value = ''
  outDateStart.value = ''
  outDateEnd.value = ''
  Object.assign(query, DEFAULT_MY_RECEIVE_QUERY)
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

/** 打开确认取件弹窗（对齐旧 :358-362 receiveSubmit，弹窗内由用户填写付费模式/费用归属/备注） */
function handleSign(row: ParcelReceiveItem) {
  signRow.value = row
  signDialogVisible.value = true
}

onMounted(loadData)
</script>

<template>
  <div class="my-receive-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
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
      <el-form-item v-if="activeTab === 1" label="确认时间范围：">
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
        <el-radio-button v-for="tab in MY_RECEIVE_TABS" :key="tab.key" :value="tab.key">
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
      <el-table-column prop="serialNumber" label="序号" width="56" align="center" />
      <el-table-column prop="department" label="部门" min-width="105" show-overflow-tooltip />
      <el-table-column prop="owner" label="姓名" min-width="76" show-overflow-tooltip />
      <el-table-column
        prop="expressNumber"
        label="快递单号"
        min-width="118"
        show-overflow-tooltip
      />
      <el-table-column label="包裹类型" min-width="84">
        <template #default="{ row }">
          <span>{{ formatParcelTypeText(row.type) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="inMan" label="录入人" min-width="76" show-overflow-tooltip />
      <el-table-column prop="inDate" label="录入时间" min-width="140" show-overflow-tooltip />
      <el-table-column label="包裹状态" min-width="84">
        <template #default="{ row }">
          <span>{{ formatReceiveStateText(row.state) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件人" min-width="76" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.outMan) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件时间" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.outDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="寄付/到付" min-width="88">
        <template #default="{ row }">
          <span>{{ formatPayTypeText(row.payType) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="费用归属" min-width="84" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.payer) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注(寄件目的地)" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.remark) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="96" align="center" fixed="right">
        <template #default="{ row }">
          <el-button v-if="activeTab === 0" link type="primary" @click="handleSign(row)">
            确认取出
          </el-button>
          <span v-else>/</span>
        </template>
      </el-table-column>
    </OaTable>

    <MyReceiveSignDialog v-model="signDialogVisible" :row="signRow" @saved="loadData()" />
  </div>
</template>

<style scoped lang="scss">
.page-tabs {
  margin-bottom: 16px;
}

.query-input {
  width: 200px;
}

.query-select {
  width: 180px;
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
