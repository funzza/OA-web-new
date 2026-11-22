<script setup lang="ts">
/**
 * 合同归档（T-0034，/project/ContractArchive）
 * 对照旧 src/views/project/ContractArchive.vue（182 行）：
 * - 4 个状态页签，默认读取 sessionStorage.state（旧 :124-134,161-169）
 * - 分页 POST /busi/pccrecord/pageList（旧 :137-149）
 * - 导出 GET /busi/pccrecord/downExcel 改 Blob 鉴权下载（旧 :170-175，LI-113 ③）
 * - 别名 /project/contractArchive 由路由 alias 提供
 */
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  exportContractArchiveApi,
  pageContractArchiveApi,
  type ContractArchiveItem
} from '@/api/project/contract'
import ArchiveStateTabs from '../components/ArchiveStateTabs.vue'
import ArchiveTable from '../components/ArchiveTable.vue'
import { buildArchiveQueryParams } from '../composables/contractQueryPure'
import { resolveArchiveFlowPath } from '../composables/contractPayloadPure'
import { toNumber } from '../composables/useProjectContractPure'

const router = useRouter()
const state = ref(0)
const list = ref<ContractArchiveItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const exporting = ref(false)

function readStoredState(): number {
  try {
    const stored = sessionStorage.getItem('state')
    if (stored !== null && stored !== '') {
      const parsed = Number(stored)
      if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 3) return parsed
    }
  } catch {
    return 0
  }
  return 0
}

function decorateRows(rows: ContractArchiveItem[]): ContractArchiveItem[] {
  return rows.map((row, index) => ({
    ...row,
    index: (pageNo.value - 1) * pageSize.value + index + 1
  }))
}

async function loadList() {
  loading.value = true
  try {
    const res = await pageContractArchiveApi(
      buildArchiveQueryParams(state.value, pageNo.value, pageSize.value)
    )
    list.value = decorateRows(Array.isArray(res?.list) ? res.list : [])
    total.value = toNumber(res?.total)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onStateChange(value: number) {
  state.value = value
  pageNo.value = 1
  try {
    sessionStorage.setItem('state', String(value))
  } catch {
    // 忽略隐私模式下的存储异常
  }
  void loadList()
}

function onPageChange(page: number) {
  pageNo.value = page
  void loadList()
}

function onPageSizeChange(size: number) {
  pageSize.value = size
  pageNo.value = 1
  void loadList()
}

function openFlow(row: ContractArchiveItem) {
  void router.push(resolveArchiveFlowPath(row.wfInstId))
}

async function onExport() {
  exporting.value = true
  try {
    await exportContractArchiveApi()
    ElMessage.success('导出成功')
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  state.value = readStoredState()
  void loadList()
})
</script>

<template>
  <div class="archive-view">
    <div class="toolbar">
      <ArchiveStateTabs :model-value="state" @update:model-value="onStateChange" />
      <el-button type="primary" class="export-button" :loading="exporting" @click="onExport">
        导出所有数据
      </el-button>
    </div>
    <ArchiveTable
      :list="list"
      :total="total"
      :page-no="pageNo"
      :page-size="pageSize"
      :loading="loading"
      @update:page-no="onPageChange"
      @update:page-size="onPageSizeChange"
      @open-flow="openFlow"
    />
  </div>
</template>

<style scoped lang="scss">
.archive-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
}

.export-button {
  margin-left: auto;
}
</style>
