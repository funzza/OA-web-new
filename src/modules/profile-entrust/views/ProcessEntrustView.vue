<script setup lang="ts">
/**
 * 流程委托主视图（T-0021，/processEntrust/index，路由名 ProcessEntrustIndex，标题「流程委托」）
 * 对照旧前端：src/views/processEntrust/Index.vue:1-649（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * LI-090 修复：
 * 1. 批量删除确认改用 ElMessageBox.confirm，修复旧 :530 调用未定义的 SWAPP.msg.confirm；
 * 2. 批量删除先判空并提示「请选择需要操作的信息！」，不再依赖旧 util.checkBatchOption；
 * 3. 新增弹窗（EntrustEditDialog）受托人输入框 readonly、选人回填 trusteeUserId/trusteeUserName，
 *    提交前校验 trusteeUserId / trusteeUserName / beginDate / endDate（结束不早于开始）/ wfIds 非空；
 * 4. 选人分页统一绑定 pageNo（修复旧 UserGrid.vue:30 误绑 pageNum 导致翻页失效）。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { Delete, Plus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import EntrustEditDialog from '../components/EntrustEditDialog.vue'
import {
  delEntrustApi,
  listEntrustWfApi,
  pageEntrustApi,
  type EntrustItem,
  type EntrustWfItem
} from '@/api/profile-entrust'
import {
  buildEntrustDeleteConfirmTip,
  buildEntrustPageQuery,
  buildEntrustWfQuery,
  collectEntrustIds,
  formatEntrustDate,
  isDateRangeValid
} from '../composables/profileEntrustPure'
import { DEFAULT_ENTRUST_QUERY } from '../types'

const query = reactive({ ...DEFAULT_ENTRUST_QUERY })
const loading = ref(false)
const entrustList = ref<EntrustItem[]>([])
const total = ref(0)
const selectedRows = ref<EntrustItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 可委托流程列表：填充「审批流程」筛选下拉（旧 Index.vue:399-409 进页面即拉取） */
const listWf = ref<EntrustWfItem[]>([])

/** 新增委托弹窗 */
const dialogVisible = ref(false)

async function loadData() {
  // 每次请求前清空选中行（对齐旧 Index.vue:457 的 selectLists = []）
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageEntrustApi(buildEntrustPageQuery(query))
    entrustList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

async function loadWfList() {
  try {
    const res = await listEntrustWfApi(buildEntrustWfQuery())
    listWf.value = Array.isArray(res) ? res : []
  } catch {
    // 可委托流程拉取失败不阻塞列表展示
  }
}

/** 查询：回到第 1 页 */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复初始查询参数并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_ENTRUST_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as EntrustItem[]
}

/** 委托开始时间：起止均非空且区间非法时清空并提示（对齐旧 Index.vue:248-257） */
watch(
  () => query.beginDate,
  (value) => {
    if (value && query.endDate && !isDateRangeValid(value, query.endDate)) {
      query.beginDate = ''
      ElMessage.warning('开始日期不能大于结束日期！')
    }
  }
)

/** 委托结束时间：起止均非空且区间非法时清空并提示（对齐旧 Index.vue:258-267） */
watch(
  () => query.endDate,
  (value) => {
    if (value && query.beginDate && !isDateRangeValid(query.beginDate, value)) {
      query.endDate = ''
      ElMessage.warning('结束日期不能小于开始日期！')
    }
  }
)

/** 添加：打开新增委托弹窗 */
function handleAdd() {
  dialogVisible.value = true
}

/** 弹窗保存成功：刷新当前页 */
function handleSaved() {
  void loadData()
}

/** 单行删除（对齐旧 Index.vue:501-505,587-595） */
async function handleDelete(row: EntrustItem) {
  try {
    await ElMessageBox.confirm(buildEntrustDeleteConfirmTip(false), '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await delEntrustApi(collectEntrustIds([row]))
  ElMessage.success('删除成功！')
  query.pageNo = 1
  void loadData()
}

/** 批量删除（对齐旧 Index.vue:511-547 经 util.checkBatchOption 的空选校验与确认） */
async function handleBatchDelete() {
  const ids = collectEntrustIds(selectedRows.value)
  if (ids.length === 0) {
    ElMessage.warning('请选择需要操作的信息！')
    return
  }
  try {
    await ElMessageBox.confirm(buildEntrustDeleteConfirmTip(true), '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await delEntrustApi(ids)
  ElMessage.success('删除成功！')
  query.pageNo = 1
  void loadData()
}

onMounted(() => {
  void loadData()
  void loadWfList()
})
</script>

<template>
  <div class="process-entrust-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="委托时间：" class="date-range-item">
        <div class="date-range-group">
          <el-date-picker
            v-model="query.beginDate"
            type="date"
            placeholder="请选择开始时间"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            clearable
            class="query-date"
          />
          <span class="date-range-sep">至</span>
          <el-date-picker
            v-model="query.endDate"
            type="date"
            placeholder="请选择结束时间"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            clearable
            class="query-date"
          />
        </div>
      </el-form-item>

      <el-form-item label="审批流程：">
        <el-select
          v-model="query.wfId"
          placeholder="请选择"
          clearable
          filterable
          class="query-select"
        >
          <el-option
            v-for="item in listWf"
            :key="String(item.wfId)"
            :label="item.wfName"
            :value="item.wfId ?? ''"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="委托人姓名：">
        <el-input
          v-model="query.trusteeUserName"
          placeholder="请输入委托人姓名"
          clearable
          class="query-input"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="entrustList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="entrustId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            type="danger"
            plain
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
        prop="entrustUserName"
        label="委托人姓名"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column prop="wfName" label="代办模块" min-width="150" show-overflow-tooltip />
      <el-table-column
        prop="trusteeUserName"
        label="受托人姓名"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column label="开始时间" min-width="130">
        <template #default="{ row }">
          <span>{{ formatEntrustDate(row.beginDate) || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="结束时间" min-width="130">
        <template #default="{ row }">
          <span>{{ formatEntrustDate(row.endDate) || '—' }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" min-width="100" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <EntrustEditDialog v-model="dialogVisible" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 168px;
}

.query-select {
  width: 176px;
}

.date-range-group {
  display: inline-flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
}

.date-range-sep {
  flex-shrink: 0;
  font-size: var(--font-size-caption);
  color: var(--date-range-sep);
}

.query-date {
  width: 152px;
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
