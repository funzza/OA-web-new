<script setup lang="ts">
/**
 * 分项管理 - 合同列表（T-0032）
 * 对照旧 manageSubItem/Contract.vue:1-428。
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { pageProjectSubItemContractApi } from '@/api/project/core'
import { useDict } from '@/components/dict/useDict'
import { useProjectFileActions } from '../../composables/useProjectFileActions'
import { normalizePageResult } from '../../composables/useProjectCorePure'
import {
  CONTRACT_BIG_CATEGORY_OPTIONS,
  CONTRACT_EXECUTION_STATUS_OPTIONS,
  SUBITEM_CONTRACT_COLUMNS
} from '../../constants'
import type { ProjectSubItemContractRow } from '@/api/project/coreTypes'
import type { ProjectNormalizedPage } from '../../types'

const props = withDefaults(defineProps<{ projectId?: string; readonly?: boolean }>(), {
  projectId: '',
  readonly: false
})
const { preview, download } = useProjectFileActions()
const { items: humanItems } = useDict('sm', () => 'humanContract')
const { items: materialItems } = useDict('sm', () => 'materialContract')
const { items: mechanicalItems } = useDict('sm', () => 'mechanicalContract')
const { items: otherItems } = useDict('sm', () => 'otherContract')
const searchForm = reactive({
  contractNumber: '',
  contractName: '',
  signer: '',
  contractBigCategory: '',
  contractCategory: '',
  contractExecutionStatus: ''
})
const params = reactive({ pageNo: 1, pageSize: 10 })
const tablePage = reactive<ProjectNormalizedPage<ProjectSubItemContractRow>>({
  list: [],
  total: 0,
  pageNo: 1,
  pageSize: 10,
  pages: 0
})
const loading = ref(false)
const sortBy = ref<string | null>(null)
const sortDesc = ref(false)
const contractTypeItems = computed(() => {
  const map: Record<string, typeof humanItems.value> = {
    '1': humanItems.value,
    '2': materialItems.value,
    '3': mechanicalItems.value,
    '4': otherItems.value
  }
  return map[searchForm.contractBigCategory] ?? []
})

function getData(): Promise<void> {
  if (!props.projectId) return Promise.resolve()
  loading.value = true
  return pageProjectSubItemContractApi({
    pageNo: params.pageNo,
    pageSize: params.pageSize,
    projectId: props.projectId,
    contractNumber: searchForm.contractNumber,
    contractName: searchForm.contractName,
    signer: searchForm.signer,
    contractBigCategory: searchForm.contractBigCategory,
    contractCategory: searchForm.contractCategory,
    contractExecutionStatus: searchForm.contractExecutionStatus,
    sortBy: sortBy.value,
    sortOrder: sortDesc.value ? 'desc' : 'asc'
  })
    .then((res) => {
      Object.assign(tablePage, normalizePageResult<ProjectSubItemContractRow>(res))
    })
    .finally(() => {
      loading.value = false
    })
}

function handleSearch(): void {
  params.pageNo = 1
  void getData()
}

function handleReset(): void {
  params.pageNo = 1
  Object.assign(searchForm, {
    contractNumber: '',
    contractName: '',
    signer: '',
    contractBigCategory: '',
    contractCategory: '',
    contractExecutionStatus: ''
  })
  void getData()
}

function handleSortChange(event: { prop: string | null; order: string | null }): void {
  sortBy.value = event.prop
  sortDesc.value = event.order === 'descending'
  params.pageNo = 1
  void getData()
}

function onPageChange(pageNo: number): void {
  params.pageNo = pageNo
  void getData()
}

function truncateMiddle(text: string | undefined, maxLength: number): string {
  const value = text ?? ''
  if (value.length <= maxLength) return value
  const chars = maxLength - 3
  if (chars < 2) return value.slice(0, maxLength) + '...'
  const front = Math.ceil(chars / 2)
  const back = Math.floor(chars / 2)
  return value.slice(0, front) + '...' + value.slice(-back)
}

function attachmentList(row: ProjectSubItemContractRow) {
  return Array.isArray(row.contractAttachment) ? row.contractAttachment : []
}

onMounted(() => {
  void getData()
})
</script>

<template>
  <div class="subitem-contract">
    <el-form :inline="true" :model="searchForm" class="contract-search">
      <el-form-item label="合同编号："
        ><el-input v-model="searchForm.contractNumber" placeholder="请输入合同编号" clearable
      /></el-form-item>
      <el-form-item label="合同名称："
        ><el-input v-model="searchForm.contractName" placeholder="请输入合同名称" clearable
      /></el-form-item>
      <el-form-item label="合同签约方："
        ><el-input v-model="searchForm.signer" placeholder="请输入签约方或负责人姓名" clearable
      /></el-form-item>
      <el-form-item label="费用归集：">
        <el-select v-model="searchForm.contractBigCategory" placeholder="请选择" clearable>
          <el-option
            v-for="item in CONTRACT_BIG_CATEGORY_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同类别：">
        <el-select v-model="searchForm.contractCategory" placeholder="请选择" clearable>
          <el-option
            v-for="item in contractTypeItems"
            :key="String(item.keyValue)"
            :label="String(item.valueName)"
            :value="String(item.keyValue)"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="执行状态：">
        <el-select v-model="searchForm.contractExecutionStatus" placeholder="请选择" clearable>
          <el-option
            v-for="item in CONTRACT_EXECUTION_STATUS_OPTIONS"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item
        ><el-button type="primary" @click="handleSearch">查询</el-button
        ><el-button @click="handleReset">重置</el-button></el-form-item
      >
    </el-form>
    <el-table
      v-loading="loading"
      :data="tablePage.list"
      border
      stripe
      empty-text="没有数据"
      @sort-change="handleSortChange"
    >
      <el-table-column label="合同附件" width="320">
        <template #default="{ row }">
          <div v-if="attachmentList(row).length > 0">
            <div v-for="(file, index) in attachmentList(row)" :key="index" class="attachment-line">
              <el-button type="primary" link @click="preview(file.fileId)">{{
                truncateMiddle(file.fileName, 25)
              }}</el-button>
              <el-button type="primary" link size="small" @click="download(file.fileId)"
                >下载</el-button
              >
            </div>
          </div>
          <span v-else>--</span>
        </template>
      </el-table-column>
      <el-table-column
        v-for="column in SUBITEM_CONTRACT_COLUMNS"
        :key="column.key"
        :prop="column.key"
        :label="column.label"
        :width="column.width"
        show-overflow-tooltip
      />
    </el-table>
    <div class="contract-pagination">
      <el-pagination
        :current-page="tablePage.pageNo"
        :page-size="tablePage.pageSize"
        :total="tablePage.total"
        layout="prev, pager, next, jumper, total"
        prev-text="上页"
        next-text="下页"
        @current-change="onPageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.contract-search {
  margin-bottom: 12px;
}
.contract-search :deep(.el-form-item) {
  margin-bottom: 8px;
}
.attachment-line {
  display: flex;
  align-items: center;
  gap: 8px;
}
.contract-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
