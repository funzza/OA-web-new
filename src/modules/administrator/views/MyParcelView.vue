<script setup lang="ts">
/**
 * 我的快递主视图（T-0026，/administrator/myParcel）
 * 对照旧前端：src/views/adminitstrator/MyParcel.vue:1-276
 *
 * LI-101-③ 落实：日期控件统一 el-date-picker；查询与页签切换均重置 pageNo = 1
 * （旧版 onSearch/getCurPage 均不重置）。
 * LI-105 落实：待取列表行契约按 MyParcelItem 做新旧双字段兼容兜底——
 * 快递单号列优先 expressNumber、回退 trackNumber/deliveryNo；录入时间列优先 inDate、
 * 回退 arrivalTime/receiveDate；全部空值经 formatCellText 显示 '/'（空串防御）。
 *
 * 行为差异（已在核对表登记）：
 * - 表格列字段键按后端 ParcelReceiveVo 修正为 department/owner/type/inMan/state/outMan
 *   （旧 :177-186 使用 departmentName/ownerName/typeName/inManName/stateName/outManName，
 *   后端 VO 无这些字段，旧页整表为空）。
 * - 旧 :258 调用的 POST /express/transceiver/myParcel/history 在后端不存在
 *   （全量 grep 实证），按「接口契约零改动」原样实现，疑似后端缺陷已上报。
 */
import { onMounted, reactive, ref } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { fetchMyParcelHistoryApi, type MyParcelItem } from '@/api/administrator'
import {
  assignSerialNumbers,
  buildMyParcelQuery,
  formatCellText,
  formatParcelTypeText,
  formatReceiveStateText,
  pickMyParcelArrivalTime,
  pickMyParcelExpressNumber
} from '../composables/administratorPure'
import {
  DEFAULT_MY_PARCEL_QUERY,
  MY_PARCEL_IN_OR_OUT_OPTIONS,
  MY_PARCEL_TABS,
  PARCEL_TYPE_OPTIONS,
  type MyParcelQueryState
} from '../types'

/** 页签：0 待收包裹 / 1 历史记录（对齐旧 :189 注释与 :244-251） */
const activeTab = ref(0)

const expressNumber = ref('')
const type = ref<string | number>('')
const inOrOut = ref<string | number>('')
const inDateStart = ref('')
const inDateEnd = ref('')
const outDateStart = ref('')
const outDateEnd = ref('')

/** 查询参数（对齐旧 :126-137 的 paramData） */
const query = reactive<MyParcelQueryState>({ ...DEFAULT_MY_PARCEL_QUERY })

const loading = ref(false)
const parcelList = ref<MyParcelItem[]>([])
const total = ref(0)

async function loadData() {
  loading.value = true
  try {
    const res = await fetchMyParcelHistoryApi(
      buildMyParcelQuery({ ...query, flag: activeTab.value })
    )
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
  query.type = type.value
  query.inOrOut = inOrOut.value
  query.inDateStart = inDateStart.value
  query.inDateEnd = inDateEnd.value
  query.outDateStart = outDateStart.value
  query.outDateEnd = outDateEnd.value
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页（对齐旧 :230-233 onReset） */
function handleReset() {
  expressNumber.value = ''
  type.value = ''
  inOrOut.value = ''
  inDateStart.value = ''
  inDateEnd.value = ''
  outDateStart.value = ''
  outDateEnd.value = ''
  Object.assign(query, DEFAULT_MY_PARCEL_QUERY)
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

onMounted(loadData)
</script>

<template>
  <div class="my-parcel-view">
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
      <el-form-item v-if="activeTab === 1" label="包裹关系：">
        <el-select
          v-model="inOrOut"
          placeholder="请选择包裹与您的关系"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in MY_PARCEL_IN_OR_OUT_OPTIONS"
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
        <el-radio-button v-for="tab in MY_PARCEL_TABS" :key="tab.key" :value="tab.key">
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
      <el-table-column prop="department" label="部门" min-width="140" show-overflow-tooltip />
      <el-table-column prop="owner" label="姓名" min-width="100" show-overflow-tooltip />
      <el-table-column label="快递单号" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(pickMyParcelExpressNumber(row)) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="包裹类型" min-width="100">
        <template #default="{ row }">
          <span>{{ formatParcelTypeText(row.type) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="inMan" label="录入人" min-width="100" show-overflow-tooltip />
      <el-table-column label="录入时间" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(pickMyParcelArrivalTime(row)) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="包裹状态" min-width="100">
        <template #default="{ row }">
          <span>{{ formatReceiveStateText(row.state) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件人" min-width="100">
        <template #default="{ row }">
          <span>{{ formatCellText(row.outMan) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="取件时间" min-width="160">
        <template #default="{ row }">
          <span>{{ formatCellText(row.outDate) }}</span>
        </template>
      </el-table-column>
    </OaTable>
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
  width: 150px;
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
