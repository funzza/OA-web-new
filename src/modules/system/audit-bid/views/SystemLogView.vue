<script setup lang="ts">
/**
 * 系统日志主视图（T-0017，/system/log）
 * 对照旧前端：src/views/system/log/Log.vue:75-85,137-144,162-171,181-242
 * 说明：旧 caption 属性与 rowClicked/rowDblClicked 行事件均不迁移
 * （新仓页面标题统一由路由 meta 提供，行事件无业务语义）
 */
import { onMounted, reactive, ref } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  getLogTypeDictApi,
  pageSysLogApi,
  type LogTypeDictItem,
  type SysLogItem
} from '@/api/system/auditBid'
import { buildSysLogQuery, formatLogTypeName } from '../composables/auditBidPure'
import { DEFAULT_SYS_LOG_QUERY } from '../types'

/** 查询参数（对齐旧 Log.vue:75-85 的 paramData，含 entId/state 冗余字段） */
const query = reactive({ ...DEFAULT_SYS_LOG_QUERY })

const loading = ref(false)
const logList = ref<SysLogItem[]>([])
const total = ref(0)
/** 日志类型字典（对齐旧 Log.vue:163-168，进入页面即拉取） */
const logTypeDict = ref<LogTypeDictItem[]>([])

async function loadData() {
  loading.value = true
  try {
    const res = await pageSysLogApi(buildSysLogQuery(query))
    logList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 拉取日志类型字典，失败时保持空字典（列展示为空串） */
async function loadLogTypeDict() {
  try {
    const res = await getLogTypeDictApi()
    logTypeDict.value = Array.isArray(res) ? res : []
  } catch {
    logTypeDict.value = []
  }
}

/** 查询：回到第 1 页 */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_SYS_LOG_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

onMounted(() => {
  void loadLogTypeDict()
  void loadData()
})
</script>

<template>
  <div class="system-log-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="日志类型：">
        <el-select v-model="query.logType" placeholder="请选择日志类型" class="query-select">
          <el-option label="请选择日志类型" value="" />
          <el-option
            v-for="item in logTypeDict"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="操作人：">
        <el-input
          v-model="query.userName"
          placeholder="请输入操作人名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="开始时间：">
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

      <el-form-item label="结束时间：">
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
    </OaSearchBar>

    <OaTable
      :list="logList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column label="日志类型" min-width="120">
        <template #default="{ row }">
          <span>{{ formatLogTypeName(logTypeDict, row.logType) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="operation" label="日志内容" min-width="240" show-overflow-tooltip />
      <el-table-column prop="createTime" label="操作时间" min-width="170" show-overflow-tooltip />
      <el-table-column prop="userName" label="操作人" min-width="120" show-overflow-tooltip />
      <el-table-column prop="loginCode" label="登录账号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="ip" label="IP地址" min-width="140" show-overflow-tooltip />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 160px;
}

.query-select {
  width: 150px;
}

.query-datetime {
  width: 190px;
}
</style>
