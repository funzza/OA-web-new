<script setup lang="ts">
/**
 * 开标人员管理主视图（T-0017，/system/bidopen）
 * 对照旧前端：src/views/system/bid_open_user/BidOpen.vue:1-429
 * 删除后统一回第 1 页（对齐旧 BidOpen.vue:324-325,377）
 */
import { onMounted, reactive, ref } from 'vue'
import { Delete, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageBidOpenManApi, removeBidOpenManApi, type BidOpenManItem } from '@/api/system/auditBid'
import {
  buildBidOpenManQuery,
  checkBidOpenBatchOption,
  collectBidOpenSeqIds,
  formatIsHeadOrg
} from '../composables/auditBidPure'
import { DEFAULT_BID_OPEN_QUERY, IS_HEAD_ORG_FILTER_OPTIONS } from '../types'
import BidOpenStaffDialog from '../components/BidOpenStaffDialog.vue'

/** 查询参数（对齐旧 BidOpen.vue:163-166,246-266） */
const query = reactive({ ...DEFAULT_BID_OPEN_QUERY })

const loading = ref(false)
const bidOpenList = ref<BidOpenManItem[]>([])
const total = ref(0)
const selectedRows = ref<BidOpenManItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 新增开标人员弹窗 */
const dialogVisible = ref(false)

async function loadData() {
  loading.value = true
  try {
    const res = await pageBidOpenManApi(buildBidOpenManQuery(query))
    bidOpenList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：回到第 1 页 */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：姓名回空、是否总公司回 null（全部）并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_BID_OPEN_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as BidOpenManItem[]
}

/** 新增：打开选人弹窗 */
function handleAdd() {
  dialogVisible.value = true
}

/** 弹窗保存成功：保留当前页刷新 */
function handleSaved() {
  void loadData()
}

/** 单行删除（对齐旧 BidOpen.vue:287-291,372-380；row 为 el-table 槽位 DefaultRow，按行契约断言取值） */
async function handleDelete(row: BidOpenManItem | Record<string, unknown>) {
  const item = row as BidOpenManItem
  try {
    await ElMessageBox.confirm('您确认要删除该开标人员?', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeBidOpenManApi([item.seqId])
  ElMessage.success('删除成功！')
  query.pageNo = 1
  void loadData()
}

/** 批量删除（对齐旧 BidOpen.vue:297-334） */
async function handleBatchDelete() {
  const check = checkBidOpenBatchOption(selectedRows.value)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  try {
    await ElMessageBox.confirm('您确认删除选中的信息吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeBidOpenManApi(collectBidOpenSeqIds(selectedRows.value))
  ElMessage.success('删除成功！')
  query.pageNo = 1
  selectedRows.value = []
  tableRef.value?.clearSelection()
  void loadData()
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="bid-open-user-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="是否总公司：">
        <el-select v-model="query.isHeadOrg" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="item in IS_HEAD_ORG_FILTER_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="开标人员姓名：">
        <el-input
          v-model="query.staffName"
          placeholder="请输入开标人员姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="bidOpenList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            type="danger"
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column
        prop="staffName"
        label="开标人员姓名"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column label="是否为总公司" min-width="120">
        <template #default="{ row }">
          <span>{{ formatIsHeadOrg(row.isHeadOrg) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="部门" min-width="160" show-overflow-tooltip />
      <el-table-column prop="mobile" label="手机号" min-width="140" show-overflow-tooltip />
      <el-table-column label="操作" min-width="100" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <BidOpenStaffDialog v-model="dialogVisible" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-select {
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
  gap: 6px;
}
</style>
