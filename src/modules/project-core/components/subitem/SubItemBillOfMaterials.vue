<script setup lang="ts">
/**
 * 分项管理 - 材料清单（T-0032）
 * 对照旧 manageSubItem/BillOfMaterials.vue:1-269：材料名称查询/重置、详单/归总切换、排序、分页。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import {
  isAllowedBillMaterialSortBy,
  pageProjectBillMaterialApi,
  pageProjectBillMaterialGroupApi
} from '@/api/project/core'
import { normalizePageResult } from '../../composables/useProjectCorePure'
import type { ProjectBillMaterialRow, ProjectBillMaterialSortBy } from '@/api/project/coreTypes'
import type { ProjectNormalizedPage } from '../../types'

const props = withDefaults(defineProps<{ projectId?: string; readonly?: boolean }>(), {
  projectId: '',
  readonly: false
})
const searchMaterialName = ref('')
const params = reactive({ pageNo: 1, pageSize: 10 })
const tablePage = reactive<ProjectNormalizedPage<ProjectBillMaterialRow>>({
  list: [],
  total: 0,
  pageNo: 1,
  pageSize: 10,
  pages: 0
})
const loading = ref(false)
const isGroup = ref(false)
const sortBy = ref<ProjectBillMaterialSortBy | null>(null)
const sortDesc = ref(false)
/** 请求序号：连续切换 projectId 或翻页时丢弃过期响应，防止上一项目数据反向覆盖 */
let loadSeq = 0
const detailColumns = [
  { key: 'materialName', label: '材料名称' },
  { key: 'unitMaterial', label: '单位' },
  { key: 'quantityMaterial', label: '数量', sortable: true },
  { key: 'preTaxUnitPriceMaterial', label: '不含税综合单价', sortable: true },
  { key: 'totalAmountMaterial', label: '合价', sortable: true },
  { key: 'chapterCategory', label: '章节' },
  { key: 'subItemDescription', label: '子目' }
]
const groupColumns = detailColumns.slice(0, 5)

function getData(): Promise<void> {
  if (!props.projectId) return Promise.resolve()
  const seq = ++loadSeq
  loading.value = true
  const query = {
    pageNo: params.pageNo,
    pageSize: params.pageSize,
    projectId: props.projectId,
    searchMaterialName: searchMaterialName.value,
    sortBy: sortBy.value,
    sortOrder: (sortDesc.value ? 'DESC' : 'ASC') as 'ASC' | 'DESC'
  }
  const request = isGroup.value
    ? pageProjectBillMaterialGroupApi(query)
    : pageProjectBillMaterialApi(query)
  return request
    .then((res) => {
      if (seq !== loadSeq) return
      Object.assign(tablePage, normalizePageResult<ProjectBillMaterialRow>(res))
    })
    .finally(() => {
      if (seq === loadSeq) loading.value = false
    })
}

function toggleMode(): void {
  isGroup.value = !isGroup.value
  params.pageNo = 1
  searchMaterialName.value = ''
  void getData()
}

function handleSortChange(event: { prop: string | null; order: string | null }): void {
  sortBy.value = event.order && isAllowedBillMaterialSortBy(event.prop) ? event.prop : null
  sortDesc.value = event.order === 'descending'
  params.pageNo = 1
  void getData()
}

function handleSearch(): void {
  params.pageNo = 1
  void getData()
}

function handleReset(): void {
  params.pageNo = 1
  searchMaterialName.value = ''
  void getData()
}

function onPageChange(pageNo: number): void {
  params.pageNo = pageNo
  void getData()
}

/**
 * 切换 projectId 时全量重置查询/排序/归总态并重载，严禁残留上一项目数据（铁律 5）。
 * projectId 为空（同路由切到无项目）时全量清空表格分页骨架与本地状态且不再发请求。
 */
async function resetAndLoad(): Promise<void> {
  params.pageNo = 1
  searchMaterialName.value = ''
  sortBy.value = null
  sortDesc.value = false
  isGroup.value = false
  Object.assign(tablePage, { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 })
  if (!props.projectId) {
    loadSeq += 1
    loading.value = false
    return
  }
  await getData()
}

watch(
  () => props.projectId,
  (next, previous) => {
    // 从有 projectId 切到空 projectId 也必须全量重置，严禁残留上一项目数据
    if (next !== previous) void resetAndLoad()
  }
)

onMounted(() => {
  void getData()
})
</script>

<template>
  <div class="subitem-bill-materials">
    <div class="material-toolbar">
      <el-button type="primary" @click="toggleMode">{{
        isGroup ? '切换材料详单' : '切换归总数据'
      }}</el-button>
      <div class="material-search">
        <el-input
          v-model="searchMaterialName"
          placeholder="请输入材料名称"
          clearable
          @keyup.enter="handleSearch"
        />
        <el-button type="primary" @click="handleSearch">查询</el-button>
        <el-button @click="handleReset">重置</el-button>
      </div>
    </div>
    <el-table
      v-loading="loading"
      :data="tablePage.list"
      border
      stripe
      empty-text="没有数据"
      @sort-change="handleSortChange"
    >
      <el-table-column
        v-for="column in isGroup ? groupColumns : detailColumns"
        :key="column.key"
        :prop="column.key"
        :label="column.label"
        :sortable="column.sortable ? 'custom' : false"
        show-overflow-tooltip
      />
    </el-table>
    <div class="material-pagination">
      <el-pagination
        :current-page="tablePage.pageNo"
        :page-size="tablePage.pageSize"
        :total="tablePage.total"
        layout="total, prev, pager, next, jumper"
        @current-change="onPageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.material-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.material-search {
  display: flex;
  gap: 8px;
  align-items: center;
}
.material-search :deep(.el-input) {
  width: 220px;
}
.material-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
