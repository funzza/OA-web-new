<script setup lang="ts">
/**
 * 文件访问请求记录主视图（T-0017，/system/FileAccessReqRecord）
 * 对照旧前端：src/views/system/fileAccessReqRecord/FileAccessReqRecord.vue:117-127,180-208,239-311
 * LI-077（已裁定修复）：
 * 1) 页面标题改为「文件访问请求记录」（旧代码 :136 默认 caption 误复制为「文件操作日志」）
 * 2) 轮询定时器先清理再重设，防止查询/翻页/审批时重复创建导致请求叠加风暴
 * 3) 组件卸载必须 clearInterval 释放定时器
 */
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  allowFileAccessApi,
  listFileAccessReqRecordApi,
  rejectFileAccessApi,
  type FileAccessReqRecordItem
} from '@/api/system/auditBid'
import {
  buildFileAccessReqQuery,
  canHandleFileAccess,
  formatFileAccessStatus,
  formatFileAccessType
} from '../composables/auditBidPure'
import {
  DEFAULT_FILE_ACCESS_QUERY,
  FILE_ACCESS_STATUS_OPTIONS,
  FILE_ACCESS_TYPE_OPTIONS
} from '../types'

/** 查询参数（对齐旧 FileAccessReqRecord.vue:117-127 的 paramData） */
const query = reactive({ ...DEFAULT_FILE_ACCESS_QUERY })

const loading = ref(false)
const recordList = ref<FileAccessReqRecordItem[]>([])
const total = ref(0)

/** LI-077：轮询间隔 3000ms */
const POLL_INTERVAL_MS = 3000
let pollTimer: ReturnType<typeof setInterval> | null = null
let inFlight = false

/** 停止轮询：先清理再重设的前置动作，防止定时器叠加 */
function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/** 启动轮询：每次重设前必须先清理已有定时器（LI-077） */
function startPolling(): void {
  stopPolling()
  pollTimer = setInterval(() => {
    void silentRefresh()
  }, POLL_INTERVAL_MS)
}

/**
 * 拉取列表
 * showLoading=false 时不展示 loading（静默刷新）；showError=false 时不弹错误提示
 */
async function fetchList(options?: { showLoading?: boolean; showError?: boolean }): Promise<void> {
  const showLoading = options?.showLoading !== false
  if (showLoading) {
    loading.value = true
  }
  try {
    const res = await listFileAccessReqRecordApi(buildFileAccessReqQuery(query), options)
    recordList.value = res.list || []
    total.value = res.total || 0
  } finally {
    if (showLoading) {
      loading.value = false
    }
  }
}

/** 主动加载（查询/重置/翻页/审批）：加载完成即重启单一轮询定时器 */
async function loadData(): Promise<void> {
  await fetchList()
  startPolling()
}

/** 静默刷新：轮询专用，串行保护避免请求叠加 */
async function silentRefresh(): Promise<void> {
  if (inFlight) return
  inFlight = true
  try {
    await fetchList({ showLoading: false, showError: false })
  } finally {
    inFlight = false
  }
}

/** 查询：回到第 1 页 */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_FILE_ACCESS_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 同意：与旧版一致，无二次确认弹窗（row 为 el-table 槽位 DefaultRow，按行契约断言取值） */
async function handleAllow(row: FileAccessReqRecordItem | Record<string, unknown>) {
  const record = row as FileAccessReqRecordItem
  await allowFileAccessApi(record.requestId)
  ElMessage.success('处理成功！')
  await loadData()
}

/** 拒绝：与旧版一致，无二次确认弹窗 */
async function handleReject(row: FileAccessReqRecordItem | Record<string, unknown>) {
  const record = row as FileAccessReqRecordItem
  await rejectFileAccessApi(record.requestId)
  ElMessage.success('处理成功！')
  await loadData()
}

onMounted(() => {
  void loadData()
})

onUnmounted(() => {
  stopPolling()
})
</script>

<template>
  <div class="file-access-req-record-view">
    <!-- LI-077：旧代码默认 caption 误复制为「文件操作日志」，此处修正 -->
    <h2 class="page-title">文件访问请求记录</h2>

    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="请求人姓名：">
        <el-input
          v-model="query.requesterName"
          placeholder="请输入请求人姓名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="请求时间-开始：">
        <el-date-picker
          v-model="query.startTime"
          type="datetime"
          placeholder="请选择开始时间"
          format="YYYY-MM-DD HH:mm:ss"
          value-format="YYYY-MM-DD HH:mm:ss"
          clearable
          class="query-datetime"
        />
      </el-form-item>

      <el-form-item label="请求时间-结束：">
        <el-date-picker
          v-model="query.endTime"
          type="datetime"
          placeholder="请选择结束时间"
          format="YYYY-MM-DD HH:mm:ss"
          value-format="YYYY-MM-DD HH:mm:ss"
          clearable
          class="query-datetime"
        />
      </el-form-item>

      <el-form-item label="文件名：">
        <el-input
          v-model="query.fileName"
          placeholder="请输入文件名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="请求类型：">
        <el-select v-model="query.accessType" placeholder="请选择请求类型" class="query-select">
          <el-option label="请选择请求类型" value="" />
          <el-option
            v-for="item in FILE_ACCESS_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="请求状态：">
        <el-select v-model="query.authorized" placeholder="请选择请求状态" class="query-select">
          <el-option label="请选择请求状态" value="" />
          <el-option
            v-for="item in FILE_ACCESS_STATUS_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="recordList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="requestId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column
        prop="requesterName"
        label="请求人姓名"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column
        prop="requestPhoneNumber"
        label="请求人电话号"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="fileName" label="文件名" min-width="200" show-overflow-tooltip />
      <el-table-column label="请求类型" min-width="110">
        <template #default="{ row }">
          <span>{{ formatFileAccessType(row.accessType) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="reason" label="申请事由" min-width="200" show-overflow-tooltip />
      <el-table-column prop="createTime" label="请求时间" min-width="170" show-overflow-tooltip />
      <el-table-column label="请求状态" min-width="110">
        <template #default="{ row }">
          <span>{{ formatFileAccessStatus(row.authorized) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="handlerName" label="处理人" min-width="120" show-overflow-tooltip />
      <el-table-column prop="handleTime" label="处理时间" min-width="170" show-overflow-tooltip />
      <el-table-column label="处理" min-width="140" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button
              type="success"
              :disabled="!canHandleFileAccess(row.authorized)"
              @click="handleAllow(row)"
            >
              同意
            </el-button>
            <el-button
              type="danger"
              :disabled="!canHandleFileAccess(row.authorized)"
              @click="handleReject(row)"
            >
              拒绝
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.page-title {
  margin: 0 0 16px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.query-input {
  width: 200px;
}

.query-select {
  width: 160px;
}

.query-datetime {
  width: 220px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
