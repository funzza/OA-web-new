<script setup lang="ts">
/**
 * 文件操作记录主视图（T-0017，/system/FileOperationRecord）
 * 对照旧前端：src/views/system/fileOperationRecord/FileOperationRecord.vue:104-113,167-192,218-248
 * LI-078：默认查询参数必须含 clientType: ''，重置时完整清空筛选条件并回第 1 页
 * 旧代码 rowClicked/rowDblClicked 行事件未定义实现，本卡不迁移
 */
import { onMounted, reactive, ref } from 'vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { listFileOperationRecordApi, type FileOperationRecordItem } from '@/api/system/auditBid'
import { buildFileOperationRecordQuery, formatFileOperationType } from '../composables/auditBidPure'
import {
  CLIENT_TYPE_OPTIONS,
  DEFAULT_FILE_OPERATION_QUERY,
  FILE_OPERATION_TYPE_OPTIONS
} from '../types'

/** 查询参数（对齐旧 FileOperationRecord.vue:104-113 的 paramData，LI-078 补 clientType: ''） */
const query = reactive({ ...DEFAULT_FILE_OPERATION_QUERY })

const loading = ref(false)
const recordList = ref<FileOperationRecordItem[]>([])
const total = ref(0)

async function loadData() {
  loading.value = true
  try {
    const res = await listFileOperationRecordApi(buildFileOperationRecordQuery(query))
    recordList.value = res.list || []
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

/** 重置：LI-078 要求 staffName/fileName/operationType/clientType/startTime/endTime 全部回空并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_FILE_OPERATION_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="file-operation-record-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="操作类型：">
        <el-select v-model="query.operationType" placeholder="请选择操作类型" class="query-select">
          <el-option label="请选择操作类型" value="" />
          <el-option
            v-for="item in FILE_OPERATION_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="操作人：">
        <el-input
          v-model="query.staffName"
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

      <el-form-item label="文件名：">
        <el-input
          v-model="query.fileName"
          placeholder="请输入文件名"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="客户端：">
        <el-select v-model="query.clientType" placeholder="请选择客户端" class="query-select">
          <el-option label="请选择客户端" value="" />
          <el-option
            v-for="item in CLIENT_TYPE_OPTIONS"
            :key="String(item.value)"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <!-- LI-078：响应无主键，不传 row-key；严禁绑定任何行点击/行双击事件 -->
    <OaTable
      :list="recordList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="staffName" label="用户名" min-width="120" show-overflow-tooltip />
      <el-table-column prop="orgName" label="所属部门" min-width="140" show-overflow-tooltip />
      <el-table-column prop="ipAddr" label="IP地址" min-width="140" show-overflow-tooltip />
      <el-table-column prop="clientType" label="客户端" min-width="110" show-overflow-tooltip />
      <!-- UA 列：后端 DTO 属性为 uA，但 Jackson+LOWER_CAMEL_CASE 实际序列化键名为 ua（见 auditBid.ts 注释），故兼容读取 -->
      <el-table-column label="UA" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.ua ?? row.uA ?? '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="fileName" label="文件名" min-width="200" show-overflow-tooltip />
      <el-table-column label="操作类型" min-width="110">
        <template #default="{ row }">
          <span>{{ formatFileOperationType(row.operationType) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="operationTime"
        label="操作时间"
        min-width="170"
        show-overflow-tooltip
      />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-select {
  width: 160px;
}

.query-datetime {
  width: 220px;
}
</style>
