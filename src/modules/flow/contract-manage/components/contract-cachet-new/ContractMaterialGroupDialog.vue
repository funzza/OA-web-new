<script setup lang="ts">
/**
 * 项目材料清单归总弹窗（POST /billOfCostExcel/billOfMaterialGroup）
 * 复用 src/api/flow/contract-manage 重导出的 pageProjectBillMaterialGroupApi（含 SEC-400 白名单守卫）
 * 严格 append-to-body，每次打开全量重置查询条件。
 */
import { ref, watch } from 'vue'
import { pageProjectBillMaterialGroupApi } from '@/api/flow/contract-manage'
import type { ProjectBillMaterialRow } from '../../types'
import { formatSafeNumericText, hasNonEmptyValue } from '../../utils/contractManagePure'

interface MaterialQueryState {
  searchMaterialName: string
  pageNo: number
  pageSize: number
}

function createInitialQuery(): MaterialQueryState {
  return {
    searchMaterialName: '',
    pageNo: 1,
    pageSize: 10
  }
}

const props = withDefaults(
  defineProps<{
    visible: boolean
    projectId?: string | number | null
    selectable?: boolean
  }>(),
  {
    projectId: '',
    selectable: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', row: ProjectBillMaterialRow): void
}>()

const loading = ref(false)
const query = ref<MaterialQueryState>(createInitialQuery())
const list = ref<ProjectBillMaterialRow[]>([])
const total = ref(0)

let reqSeq = 0

async function fetchMaterials(): Promise<void> {
  if (!hasNonEmptyValue(props.projectId)) {
    list.value = []
    total.value = 0
    return
  }
  const seq = ++reqSeq
  loading.value = true
  try {
    const res = await pageProjectBillMaterialGroupApi({
      projectId: props.projectId,
      pageNo: query.value.pageNo,
      pageSize: query.value.pageSize,
      searchMaterialName: query.value.searchMaterialName.trim() || undefined
    })
    if (seq !== reqSeq) return
    list.value = Array.isArray(res?.list) ? res.list : []
    const rawTotal = res?.total
    total.value =
      hasNonEmptyValue(rawTotal) && Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : 0
  } catch {
    if (seq !== reqSeq) return
    list.value = []
    total.value = 0
  } finally {
    if (seq === reqSeq) {
      loading.value = false
    }
  }
}

function handleSearch(): void {
  query.value.pageNo = 1
  void fetchMaterials()
}

function handleReset(): void {
  query.value = createInitialQuery()
  void fetchMaterials()
}

function handlePageChange(page: number): void {
  query.value.pageNo = page
  void fetchMaterials()
}

function handlePick(row: ProjectBillMaterialRow): void {
  emit('select', row)
  emit('update:visible', false)
}

function handleClose(): void {
  emit('update:visible', false)
}

watch(
  () => props.visible,
  (open) => {
    if (!open) {
      reqSeq += 1
      loading.value = false
      return
    }
    query.value = createInitialQuery()
    list.value = []
    total.value = 0
    void fetchMaterials()
  },
  { immediate: true }
)
</script>

<template>
  <el-dialog
    :model-value="props.visible"
    title="项目材料清单归总"
    width="820px"
    append-to-body
    destroy-on-close
    @update:model-value="(val: boolean) => emit('update:visible', val)"
  >
    <div class="material-search-bar">
      <el-input
        v-model="query.searchMaterialName"
        placeholder="输入材料名称检索"
        clearable
        class="search-input"
        @keyup.enter="handleSearch"
      />
      <el-button type="primary" @click="handleSearch">查询</el-button>
      <el-button @click="handleReset">重置</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="list"
      stripe
      border
      size="small"
      empty-text="暂无材料清单归总数据"
    >
      <el-table-column prop="materialName" label="材料名称" min-width="200" show-overflow-tooltip />
      <el-table-column prop="unitMaterial" label="单位" width="80" align="center" />
      <el-table-column label="归总数量" width="120" align="right">
        <template #default="{ row }">
          <span class="oa-num">{{ formatSafeNumericText(row.quantityMaterial, '—') }}</span>
        </template>
      </el-table-column>
      <el-table-column label="不含税单价(元)" width="130" align="right">
        <template #default="{ row }">
          <span class="oa-num">{{ formatSafeNumericText(row.preTaxUnitPriceMaterial, '—') }}</span>
        </template>
      </el-table-column>
      <el-table-column label="合价(元)" width="130" align="right">
        <template #default="{ row }">
          <span class="oa-num">{{ formatSafeNumericText(row.totalAmountMaterial, '—') }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="props.selectable" label="操作" width="84" align="center">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="handlePick(row)">选用</el-button>
        </template>
      </el-table-column>
    </el-table>

    <div class="material-pagination">
      <el-pagination
        v-model:current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="handlePageChange"
      />
    </div>

    <template #footer>
      <el-button @click="handleClose">关闭</el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.material-search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;

  .search-input {
    max-width: 280px;
  }
}

.material-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
