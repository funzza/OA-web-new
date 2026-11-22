<script setup lang="ts">
/**
 * 投标项目管理主视图（T-0030，/bid/manage）
 * 对照旧前端：src/views/bid/Manage.vue:1-355
 * - 查询栏：项目名称、项目编号、项目类别（自定义字典 projectCate）、登记人、登记起止时间
 *   （起止互校验，旧 :195-208）；查询参数恒带 finishState:1（旧 paramData）
 * - 工具栏：批量删除（旧 :52，旧页无按钮权限码，本仓不引入 v-permission）
 * - 表格列与行内操作（旧 :172-184,66-70）：修改 / 查看关联流程 / 删除
 * - 关联流程弹窗复用 @/flow 的 RelaProcDialog（GET /busi/bid/listBidProc，任务卡 §6.1.1 允许复用）
 * - 查询条件与列表数据缓存（旧 projectUtil 'manage'），从详情/修改返回时恢复
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { RelaProcDialog } from '@/flow'
import { getCustomDictValByKeyCodeApi, type DictValueItem } from '@/api/sys/dict'
import { pageBidApi, removeBidApi, type BidPageItem } from '@/api/bid-detection'
import { DEFAULT_BID_MANAGE_QUERY, type BidManageQuery } from '../types'
import {
  buildBidManageQuery,
  checkBidBeginDate,
  checkBidEndDate,
  formatDateText,
  toDictOptions
} from '../composables/useBidDetectionPure'
import {
  mergeBidQueryWithCache,
  readBidPageDataCache,
  updateBidPageDataCache,
  updateBidQueryCache
} from '../composables/useBidProjectPageCache'

const router = useRouter()

/** 查询条件（进入页时合并旧缓存，旧 Manage.vue:162-170） */
const param = reactive<BidManageQuery>(mergeBidQueryWithCache())

/** 项目类别字典（旧 :231-233 getDictValByKeyCode('projectCate')） */
const projectCateOptions = ref<ReturnType<typeof toDictOptions>>([])

const loading = ref(false)
const bidList = ref<BidPageItem[]>(readBidPageDataCache())
const total = ref(0)
const selectedIds = ref<Array<number | string>>([])

/** 关联流程弹窗状态（旧 :186-191,340-344） */
const relaProc = reactive<{ visible: boolean; bidId: number | string; title: string }>({
  visible: false,
  bidId: '',
  title: ''
})

/** 分页查询（旧 :240-263 getList） */
async function getList() {
  selectedIds.value = []
  updateBidQueryCache(param)
  loading.value = true
  try {
    const res = await pageBidApi(buildBidManageQuery(param))
    bidList.value = res.list || []
    total.value = res.total || 0
    updateBidPageDataCache(bidList.value)
  } finally {
    loading.value = false
  }
}

/** 查询：回第 1 页（旧 :264-268 onSearch） */
function handleSearch() {
  param.pageNo = 1
  void getList()
}

/** 重置：恢复默认查询条件并重查（旧 :269-273 onReset） */
function handleReset() {
  Object.assign(param, DEFAULT_BID_MANAGE_QUERY)
  void getList()
}

function handlePaginationChange(payload: { pageNo: number; pageSize: number }) {
  param.pageNo = payload.pageNo
  param.pageSize = payload.pageSize
  void getList()
}

/** 勾选变化（旧 :302-317 checkedChange/isChecked；OaTable 回传 unknown[]，经类型守卫收敛） */
function handleSelectionChange(rows: unknown[]) {
  selectedIds.value = rows
    .filter((row): row is BidPageItem => typeof row === 'object' && row !== null && 'bidId' in row)
    .map((row) => row.bidId ?? '')
}

/** 删除（旧 :319-337 onDelete：id==0 走批量，否则单条） */
async function handleDelete(ids: Array<number | string>) {
  if (!ids.length) return
  const tipMsg = ids.length > 1 ? '您确认要删除选中的数据?' : '您确认要删除该条数据?'
  try {
    await ElMessageBox.confirm(tipMsg, '提示', { type: 'warning' })
  } catch {
    // 用户取消，保持旧行为不后续处理
    return
  }
  try {
    await removeBidApi(ids)
    selectedIds.value = []
    handleReset()
    ElMessage.success({ message: '删除成功！', duration: 1500 })
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 项目名称跳详情（旧 :279-283 onScan） */
function handleScan(bidId: number | string) {
  router.push(`/bid/detail?bidId=${bidId}`)
}

/** 行内修改（旧 :284-288 onEdit） */
function handleEdit(bidId: number | string) {
  router.push(`/bid/edit?bidId=${bidId}`)
}

/** 查看关联流程（旧 :340-344 onScanRelaFlow） */
function handleScanRelaFlow(row: BidPageItem) {
  relaProc.visible = true
  relaProc.bidId = row.bidId ?? ''
  relaProc.title = row.projectName || ''
}

/** 开始时间变更（复刻旧 :195-200 watch） */
function handleBeginChange(value: string | number | undefined | null) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkBidBeginDate(val, param.endTime)
  if (!check.valid) {
    param.startTime = ''
    ElMessage.warning(check.message)
  }
}

/** 结束时间变更（复刻旧 :202-208 watch） */
function handleEndChange(value: string | number | undefined | null) {
  const val = value === null || value === undefined ? '' : String(value)
  const check = checkBidEndDate(param.startTime, val)
  if (!check.valid) {
    param.endTime = ''
    ElMessage.warning(check.message)
  }
}

onMounted(() => {
  void getCustomDictValByKeyCodeApi('projectCate')
    .then((items: DictValueItem[]) => {
      projectCateOptions.value = toDictOptions(items || [])
    })
    .catch(() => {
      projectCateOptions.value = []
    })
  void getList()
})
</script>

<template>
  <div class="bid-manage-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="项目名称：">
        <el-input
          v-model="param.projectName"
          placeholder="请输入"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="项目编号：">
        <el-input
          v-model="param.projectCode"
          placeholder="请输入"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="项目类别：">
        <el-select v-model="param.projectCate" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="(item, index) in projectCateOptions"
            :key="index"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="登记人：">
        <el-input
          v-model="param.registrantName"
          placeholder="请输入"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="登记时间：">
        <el-date-picker
          v-model="param.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="请选择开始时间"
          class="query-date"
          @change="handleBeginChange"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="param.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="请选择结束时间"
          class="query-date"
          @change="handleEndChange"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="bidList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="bidId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button
            type="danger"
            :disabled="selectedIds.length === 0"
            @click="handleDelete(selectedIds)"
          >
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column
        prop="projectCateName"
        label="项目类别"
        min-width="110"
        show-overflow-tooltip
      />
      <el-table-column prop="projectCode" label="项目编号" min-width="150" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button type="primary" link @click="handleScan(row.bidId)">{{
            row.projectName
          }}</el-button>
        </template>
      </el-table-column>
      <el-table-column prop="tenderee" label="招标人" min-width="140" show-overflow-tooltip />
      <el-table-column prop="provinceName" label="省份" min-width="100" show-overflow-tooltip />
      <el-table-column prop="cityName" label="所在地" min-width="100" show-overflow-tooltip />
      <el-table-column prop="projectCost" label="工程造价" min-width="110" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" min-width="100" show-overflow-tooltip />
      <el-table-column label="登记时间" width="130" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatDateText(row.createTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row.bidId)">修改</el-button>
            <el-button link type="primary" @click="handleScanRelaFlow(row)">查看关联流程</el-button>
            <el-button link type="danger" @click="handleDelete([row.bidId])">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <RelaProcDialog v-model="relaProc.visible" :bid-id="relaProc.bidId" :title="relaProc.title" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 160px;
}

.query-date {
  width: 160px;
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
