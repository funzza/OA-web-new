<script setup lang="ts">
/**
 * 合同变更原合同选择分页弹窗（任务卡 T-0099）
 * 数据源：POST /busi/pccrecord/getAllContract（经 listProjectContractsForChangeApi）
 * 支持按合同名称关键词前端检索与分页展示，每次打开全量重置查询条件、页码与选中态。
 */
import { computed, ref, watch } from 'vue'
import { listProjectContractsForChangeApi } from '@/api/flow/contract-manage'
import type { ContractChangeOptionItem } from '../../types'
import { hasNonEmptyValue, parseSafeNumber } from '../../utils/contractManagePure'

const DEFAULT_PAGE_SIZE = 8

interface ContractSearchState {
  keyword: string
  pageNo: number
  pageSize: number
}

function createInitialSearchState(): ContractSearchState {
  return {
    keyword: '',
    pageNo: 1,
    pageSize: DEFAULT_PAGE_SIZE
  }
}

const props = withDefaults(
  defineProps<{
    visible: boolean
    projectId?: number | string | null
    selectedContractId?: number | string | null
  }>(),
  {
    projectId: null,
    selectedContractId: null
  }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'confirm', contract: ContractChangeOptionItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const search = ref<ContractSearchState>(createInitialSearchState())
const allContracts = ref<ContractChangeOptionItem[]>([])
const selectedId = ref<string>('')
const selectedContract = ref<ContractChangeOptionItem | null>(null)

let requestSeq = 0

const filteredContracts = computed<ContractChangeOptionItem[]>(() => {
  const kw = search.value.keyword.trim().toLowerCase()
  if (!kw) return allContracts.value
  return allContracts.value.filter((item) => {
    const name = (item.contractName || '').toLowerCase()
    const idText = String(item.contractId ?? '').toLowerCase()
    return name.includes(kw) || idText.includes(kw)
  })
})

const pagedContracts = computed<ContractChangeOptionItem[]>(() => {
  const start = (search.value.pageNo - 1) * search.value.pageSize
  return filteredContracts.value.slice(start, start + search.value.pageSize)
})

function formatPriceText(price: number | string | null | undefined): string {
  const parsed = parseSafeNumber(price)
  if (parsed === null) return '—'
  return parsed.toFixed(2)
}

function syncSelectedFromList(list: ContractChangeOptionItem[]): void {
  if (!selectedId.value) return
  const matched = list.find((item) => String(item.contractId) === selectedId.value)
  selectedContract.value = matched ?? null
}

async function fetchContracts(): Promise<void> {
  if (!hasNonEmptyValue(props.projectId)) {
    allContracts.value = []
    selectedContract.value = null
    return
  }

  const currentSeq = ++requestSeq
  loading.value = true
  try {
    const list = await listProjectContractsForChangeApi(props.projectId)
    if (currentSeq !== requestSeq) return
    allContracts.value = Array.isArray(list) ? list : []
    syncSelectedFromList(allContracts.value)
  } catch {
    if (currentSeq !== requestSeq) return
    allContracts.value = []
    selectedContract.value = null
  } finally {
    if (currentSeq === requestSeq) {
      loading.value = false
    }
  }
}

function handleSearch(): void {
  search.value.pageNo = 1
}

function handleReset(): void {
  search.value = createInitialSearchState()
}

function handlePageChange(page: number): void {
  search.value.pageNo = page
}

function handleRowSelect(row: ContractChangeOptionItem | undefined): void {
  if (!row || !hasNonEmptyValue(row.contractId)) return
  selectedId.value = String(row.contractId)
  selectedContract.value = row
}

function handleConfirm(): void {
  if (!selectedContract.value) return
  emit('confirm', selectedContract.value)
  emit('update:visible', false)
}

function handleCancel(): void {
  emit('update:visible', false)
  emit('cancel')
}

function onDialogVisibleChange(val: boolean): void {
  if (!val) {
    handleCancel()
  }
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    search.value = createInitialSearchState()
    selectedContract.value = null
    selectedId.value = hasNonEmptyValue(props.selectedContractId)
      ? String(props.selectedContractId)
      : ''
    void fetchContracts()
  },
  { immediate: true }
)
</script>

<template>
  <el-dialog
    :model-value="props.visible"
    title="选择变更合同"
    width="820px"
    append-to-body
    destroy-on-close
    class="contract-change-select-dialog"
    @update:model-value="onDialogVisibleChange"
  >
    <div class="filter-bar">
      <el-input
        v-model="search.keyword"
        placeholder="输入合同名称、签约方或合同编号筛选"
        clearable
        class="keyword-input"
        @input="handleSearch"
        @keyup.enter="handleSearch"
      />
      <el-button type="primary" class="search-btn" @click="handleSearch">查询</el-button>
      <el-button class="reset-btn" @click="handleReset">重置</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="pagedContracts"
      stripe
      border
      size="small"
      highlight-current-row
      class="contract-table"
      empty-text="当前项目暂无可变更的有效合同"
      @row-click="handleRowSelect"
    >
      <el-table-column label="选择" width="58" align="center">
        <template #default="{ $index }">
          <el-radio
            v-if="pagedContracts[$index]"
            :model-value="selectedId"
            :value="String(pagedContracts[$index].contractId)"
            @change="handleRowSelect(pagedContracts[$index])"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="contractName" label="合同信息" min-width="380" show-overflow-tooltip />
      <el-table-column label="原合同金额(元)" width="150" align="right">
        <template #default="{ $index }">
          <span class="oa-num">{{ formatPriceText(pagedContracts[$index]?.contractPrice) }}</span>
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="search.pageNo"
        :page-size="search.pageSize"
        :total="filteredContracts.length"
        layout="total, prev, pager, next"
        size="small"
        @current-change="handlePageChange"
      />
    </div>

    <template #footer>
      <el-button class="cancel-btn" @click="handleCancel">取消</el-button>
      <el-button
        type="primary"
        class="confirm-btn"
        :disabled="!selectedContract"
        @click="handleConfirm"
      >
        确定
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.filter-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.keyword-input {
  flex: 1;
  min-width: 220px;
}

.contract-table {
  width: 100%;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
