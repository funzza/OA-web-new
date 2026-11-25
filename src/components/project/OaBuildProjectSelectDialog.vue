<script setup lang="ts">
/**
 * 施工立项项目选择弹窗共享底座（仅阵营 I：POST /project/build/page + GET /project/build/listRegistrant）
 *
 * 对照旧前端：
 * - BuildModal 形态：src/components/Business/BuildModal/BuildModal.vue:120-228
 * - ProjectList 形态：src/views/project/show/ProjectList.vue:167-280
 * 后端对照：
 * - BuildProjectController.java:94-111（POST /project/build/page）
 * - BuildProjectController.java:277-281（GET /project/build/listRegistrant）
 * - StmProjectBaseServiceImpl.java:278-292, 387-388
 * - StmProjectBaseMapper.xml:79-230
 *
 * 严格限定施工立项阵营，严禁混入 /busi/bid/page 或 /project/build/pageProjectAndBid。
 */
import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectApi,
  type BuildProjectItem,
  type BuildProjectQueryParams,
  type BuildRegistrantItem
} from '@/api/project/build'

interface BuildProjectSelectQuery {
  keyword: string
  registrant: string | number
  pageNo: number
  pageSize: number
}

const DEFAULT_PAGE_SIZE = 5

const props = withDefaults(
  defineProps<{
    visible: boolean
    title?: string
    width?: string
    /** BuildModal 透传标志；未传且 queryMode='auto' 时走 11 键兼容模式，传值则走 5 键模式 */
    flag?: number
    /** 查询载荷模式：auto 按 flag 是否存在分流，compact 固定 5 键，full 固定 11 键 */
    queryMode?: 'auto' | 'compact' | 'full'
    /** 第二列表头字段：projectCode（项目编号）或 projectCateName（项目类别） */
    secondColumn?: 'projectCode' | 'projectCateName'
    /** 预选中项目 ID，列表加载后自动匹配并回填选中对象 */
    selectedProjectId?: string | number | null
    /** 是否展示「重置」按钮 */
    showReset?: boolean
  }>(),
  {
    title: '选择项目',
    width: '800px',
    flag: undefined,
    queryMode: 'auto',
    secondColumn: 'projectCode',
    selectedProjectId: null,
    showReset: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'confirm', row: BuildProjectItem): void
  (e: 'cancel'): void
}>()

function createInitialQuery(): BuildProjectSelectQuery {
  return {
    keyword: '',
    registrant: '',
    pageNo: 1,
    pageSize: DEFAULT_PAGE_SIZE
  }
}

function hasValidProjectId(id: string | number | null | undefined): id is string | number {
  return id !== null && id !== undefined && String(id).trim() !== ''
}

function parseTotalCount(rawTotal: number | string | null | undefined): number {
  if (rawTotal === null || rawTotal === undefined || rawTotal === '') {
    return 0
  }
  const numeric = Number(rawTotal)
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : 0
}

const loading = ref(false)
const query = ref<BuildProjectSelectQuery>(createInitialQuery())
const registrantList = ref<BuildRegistrantItem[]>([])
const projectList = ref<BuildProjectItem[]>([])
const total = ref(0)
const selectedId = ref<string | number>('')
const selectedProject = ref<BuildProjectItem | null>(null)

let projectRequestSeq = 0

function buildQueryParams(): BuildProjectQueryParams {
  const base: BuildProjectQueryParams = {
    registrant: query.value.registrant ?? '',
    keyword: query.value.keyword ?? '',
    pageNo: query.value.pageNo,
    pageSize: query.value.pageSize
  }
  const useCompact =
    props.queryMode === 'compact' || (props.queryMode === 'auto' && props.flag !== undefined)
  if (useCompact) {
    if (props.flag !== undefined) {
      base.flag = props.flag
    }
    return base
  }
  const full: BuildProjectQueryParams = {
    projectCate: '',
    ...base,
    manager: '',
    engineer: '',
    startTime: '',
    endTime: '',
    areaName: '',
    bidDate: ''
  }
  if (props.flag !== undefined) {
    full.flag = props.flag
  }
  return full
}

function syncSelectedProjectFromList(rows: BuildProjectItem[]): void {
  if (!hasValidProjectId(selectedId.value)) {
    return
  }
  const targetKey = String(selectedId.value)
  const matched = rows.find(
    (item) => hasValidProjectId(item.projectId) && String(item.projectId) === targetKey
  )
  if (matched) {
    selectedId.value = matched.projectId
    selectedProject.value = matched
  }
}

async function fetchRegistrants(): Promise<void> {
  try {
    const list = await listBuildRegistrantApi()
    registrantList.value = Array.isArray(list) ? list : []
  } catch {
    registrantList.value = []
  }
}

async function fetchProjects(): Promise<void> {
  const currentSeq = ++projectRequestSeq
  loading.value = true
  try {
    const res = await pageBuildProjectApi(buildQueryParams())
    if (currentSeq !== projectRequestSeq) {
      return
    }
    const pageInfo = res?.pageInfo
    const list = Array.isArray(pageInfo?.list) ? pageInfo.list : []
    projectList.value = list
    total.value = parseTotalCount(pageInfo?.total)
    syncSelectedProjectFromList(list)
  } catch {
    if (currentSeq !== projectRequestSeq) {
      return
    }
    projectList.value = []
    total.value = 0
  } finally {
    if (currentSeq === projectRequestSeq) {
      loading.value = false
    }
  }
}

function handleSearch(): void {
  query.value.pageNo = 1
  void fetchProjects()
}

function handleReset(): void {
  query.value = createInitialQuery()
  void fetchProjects()
}

function onPageChange(page: number): void {
  query.value.pageNo = page
  void fetchProjects()
}

function handleRowSelect(row: BuildProjectItem | undefined): void {
  if (!row || !hasValidProjectId(row.projectId)) {
    return
  }
  selectedId.value = row.projectId
  selectedProject.value = row
}

function handleConfirm(): void {
  if (!selectedProject.value) {
    return
  }
  emit('confirm', selectedProject.value)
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
    if (!val) {
      return
    }
    query.value = createInitialQuery()
    selectedProject.value = null
    selectedId.value = hasValidProjectId(props.selectedProjectId) ? props.selectedProjectId : ''
    void fetchRegistrants()
    void fetchProjects()
  },
  { immediate: true }
)
</script>

<template>
  <el-dialog
    :model-value="props.visible"
    :title="props.title"
    :width="props.width"
    append-to-body
    destroy-on-close
    class="oa-build-project-select-dialog"
    @update:model-value="onDialogVisibleChange"
  >
    <div class="filter-header-bar">
      <div class="filter-item keyword-filter">
        <span class="filter-label">项目名称/编号：</span>
        <el-input
          v-model="query.keyword"
          placeholder="项目名称/编号"
          clearable
          class="filter-input"
          @keyup.enter="handleSearch"
        />
      </div>
      <div class="filter-item registrant-filter">
        <span class="filter-label">登记人：</span>
        <el-select
          v-model="query.registrant"
          placeholder="全部登记人"
          clearable
          class="filter-select"
        >
          <el-option
            v-for="item in registrantList"
            :key="item.registrant"
            :label="item.registrantName"
            :value="item.registrant"
          />
        </el-select>
      </div>
      <el-button type="primary" class="search-btn" @click="handleSearch">搜索</el-button>
      <el-button v-if="props.showReset" class="reset-btn" @click="handleReset">重置</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="projectList"
      stripe
      border
      size="small"
      highlight-current-row
      class="project-table"
      @row-click="handleRowSelect"
    >
      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ $index }">
          <el-radio
            v-if="projectList[$index]"
            :model-value="selectedId"
            :value="projectList[$index].projectId"
            @change="handleRowSelect(projectList[$index])"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column
        v-if="props.secondColumn === 'projectCateName'"
        prop="projectCateName"
        label="项目类别"
        width="120"
        show-overflow-tooltip
      />
      <el-table-column
        v-else
        prop="projectCode"
        label="项目编号"
        width="150"
        show-overflow-tooltip
      />
      <el-table-column prop="projectName" label="项目名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" width="100" />
    </el-table>

    <div class="pagination-footer-bar">
      <el-pagination
        v-model:current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next, jumper"
        size="small"
        @current-change="onPageChange"
      />
    </div>

    <template #footer>
      <el-button class="cancel-btn" @click="handleCancel">取消</el-button>
      <el-button
        type="primary"
        class="confirm-btn"
        :disabled="!selectedProject"
        @click="handleConfirm"
      >
        确定
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.filter-header-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 6px;

  .filter-label {
    font-size: var(--font-size-small);
    color: var(--text);
    white-space: nowrap;
  }
}

.keyword-filter {
  flex: 1;
  min-width: 220px;
}

.registrant-filter {
  min-width: 180px;
}

.project-table {
  width: 100%;
}

.pagination-footer-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
