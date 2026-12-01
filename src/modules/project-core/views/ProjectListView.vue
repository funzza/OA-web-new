<script setup lang="ts">
/**
 * 项目查询 / 项目维护（/project/index、/project/maintain，任务卡 T-0032）
 * 对照旧前端 Index.vue:1-643；模式判定按任务卡修复为 query 优先 + 路径兜底。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { pageBuildProjectApi } from '@/api/project/build'
import { exportProjectApi, removeBatchProjectApi, removeProjectApi } from '@/api/project/core'
import { usePermission } from '@/core/permission'
import {
  buildProjectListQuery,
  createProjectListFilter,
  normalizePageResult,
  readProjectPageCache,
  readProjectQueryCache,
  resolveProjectListMode,
  writeProjectPageCache,
  writeProjectQueryCache
} from '../composables/useProjectCorePure'
import type { ProjectListRow } from '@/api/project/coreTypes'
import type { ProjectListFilterModel, ProjectNormalizedPage } from '../types'
import { formatProjectSummaryMoney } from '../composables/projectArchivePure'
import ProjectListFilterBar from '../components/list/ProjectListFilterBar.vue'
import ProjectListTable from '../components/list/ProjectListTable.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()
const mode = computed(() => resolveProjectListMode(route.query.type, route.path))
const maintain = computed(() => mode.value === '2')
const canDelete = computed(() => hasPermission(['project:build:remove', 'project:maintain:delete']))

function createFilterFromCache(type: string): ProjectListFilterModel {
  const base = createProjectListFilter()
  const cache = readProjectQueryCache(type)
  return {
    ...base,
    projectName: cache.projectName ?? base.projectName,
    manager: cache.manager ?? base.manager,
    engineer: cache.engineer ?? base.engineer,
    contractor: cache.contractor ?? base.contractor,
    isProvince: cache.isProvince ?? base.isProvince,
    areaName: cache.areaName ?? base.areaName,
    bidDate: cache.bidDate ?? base.bidDate,
    projectState: cache.projectState ?? base.projectState,
    startTime: cache.startTime ?? base.startTime,
    endTime: cache.endTime ?? base.endTime,
    pageNo: cache.pageNo ?? base.pageNo,
    pageSize: cache.pageSize ?? base.pageSize
  }
}

function createInitialPage(type: string): ProjectNormalizedPage<ProjectListRow> {
  return (
    readProjectPageCache<ProjectListRow>(type) ?? {
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    }
  )
}

const filter = reactive<ProjectListFilterModel>(createFilterFromCache(mode.value))
const selectedCates = ref<Array<string | number>>(
  String(readProjectQueryCache(mode.value).projectCates ?? '')
    .split(',')
    .filter(Boolean)
)
const pageInfo = reactive<ProjectNormalizedPage<ProjectListRow>>(createInitialPage(mode.value))
const sumBidPrice = ref<number | string>(0)
const selectedRows = ref<ProjectListRow[]>([])
const loading = ref(false)
const loadError = ref<string | boolean>(false)
const formattedSumBidPrice = computed(() => formatProjectSummaryMoney(sumBidPrice.value))
/**
 * 列表请求序号（T-0067 返工）：查询/维护模式切换时，旧模式慢响应必须整体丢弃，
 * 严禁覆盖新模式已渲染的列表、合计与 projectPageData_project${type} 缓存。
 */
let loadSeq = 0

async function loadList(): Promise<void> {
  // 请求发出瞬间锚定模式，后续 await 期间 route/mode 变化不影响本次写入的目标缓存键
  const requestMode = mode.value
  const seq = ++loadSeq
  loading.value = true
  loadError.value = false
  try {
    const query = buildProjectListQuery(filter, selectedCates.value)
    writeProjectQueryCache(requestMode, query)
    const result = await pageBuildProjectApi(query)
    // 过期响应（期间发生了更新的请求）不得再触碰页面状态与缓存
    if (seq !== loadSeq) return
    const normalized = normalizePageResult<ProjectListRow>(result)
    normalized.list.forEach((item, index) => {
      item.orderNum = (normalized.pageNo - 1) * normalized.pageSize + index + 1
    })
    Object.assign(pageInfo, normalized)
    // Jackson2Object 全局 null->""：顶层 sumBidPrice 可能为空串，显式判空后回落 0（严禁 ?? 裸链）
    const rawSum = result?.sumBidPrice
    sumBidPrice.value = rawSum !== '' && rawSum != null ? rawSum : 0
    writeProjectPageCache(requestMode, normalized)
    selectedRows.value = []
  } catch (error) {
    if (seq !== loadSeq) return
    pageInfo.list = []
    pageInfo.total = 0
    selectedRows.value = []
    loadError.value =
      error instanceof Error && error.message.trim()
        ? error.message.trim()
        : '项目列表加载失败，请稍后重试'
  } finally {
    // 仅最新请求负责结束 loading，避免过期响应提前关闭加载态
    if (seq === loadSeq) loading.value = false
  }
}

function applyModeChange(): void {
  Object.assign(filter, createFilterFromCache(mode.value))
  selectedCates.value = String(readProjectQueryCache(mode.value).projectCates ?? '')
    .split(',')
    .filter(Boolean)
  Object.assign(pageInfo, createInitialPage(mode.value))
  sumBidPrice.value = 0
  void loadList()
}

function onSearch(): void {
  filter.pageNo = 1
  void loadList()
}

function onReset(): void {
  Object.assign(filter, createProjectListFilter())
  selectedCates.value = []
  void loadList()
}

function onPageChange(pageNo: number): void {
  filter.pageNo = pageNo
  void loadList()
}

function onSelectionChange(rows: ProjectListRow[]): void {
  selectedRows.value = rows
}

function onView(projectId: number | string | undefined): void {
  if (projectId === undefined || projectId === null || projectId === '') return
  router.push({
    path: '/project/detail',
    query: { projectId: String(projectId), isScan: maintain.value ? '0' : '1' }
  })
}

async function onDelete(projectId: number | string | undefined): Promise<void> {
  if (projectId === undefined || projectId === null || projectId === '') return
  try {
    await ElMessageBox.confirm('您确认要删除该条数据?', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeProjectApi(projectId)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  filter.pageNo = 1
  await loadList()
}

async function onBatchDelete(): Promise<void> {
  if (selectedRows.value.length === 0) return
  try {
    await ElMessageBox.confirm('您确认要删除选中的数据?', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeBatchProjectApi(selectedRows.value.map((row) => row.projectId ?? ''))
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  filter.pageNo = 1
  await loadList()
}

async function onExport(): Promise<void> {
  try {
    await exportProjectApi(buildProjectListQuery(filter, selectedCates.value))
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '导出失败')
  }
}

function onAdd(): void {
  router.push({ path: '/project/edit' })
}

watch(mode, () => applyModeChange())
onMounted(() => {
  void loadList()
})
</script>

<template>
  <div class="project-list-view">
    <ProjectListFilterBar
      v-model:selected-cates="selectedCates"
      :model-value="filter"
      @update:model-value="(value) => Object.assign(filter, value)"
      @search="onSearch"
      @reset="onReset"
    />
    <div class="project-list-toolbar card">
      <div class="toolbar-actions">
        <el-button @click="onExport">导出</el-button>
        <el-button v-if="maintain" v-permission="'project:build:save'" type="primary" @click="onAdd"
          >新增</el-button
        >
        <el-button
          v-if="maintain"
          v-permission="['project:build:remove', 'project:maintain:delete']"
          type="danger"
          :disabled="selectedRows.length === 0"
          @click="onBatchDelete"
          >批量删除</el-button
        >
      </div>
      <div class="toolbar-summary">
        <span>
          中标金额合计：<el-tooltip
            :content="`全精度：${formattedSumBidPrice.full} 万元`"
            placement="top"
          >
            <strong class="oa-tnum">{{ formattedSumBidPrice.display }}</strong>
          </el-tooltip>
          万元
        </span>
        <span
          >项目数量合计：<strong class="oa-tnum">{{ pageInfo.total }}</strong> 项</span
        >
      </div>
    </div>
    <ProjectListTable
      :list="pageInfo.list"
      :loading="loading"
      :error="loadError"
      :maintain="maintain"
      :can-delete="canDelete"
      :total="pageInfo.total"
      :page-no="pageInfo.pageNo"
      :page-size="pageInfo.pageSize"
      @view="onView"
      @delete="onDelete"
      @selection-change="onSelectionChange"
      @page-change="onPageChange"
      @retry="loadList"
    />
  </div>
</template>

<style scoped lang="scss">
.project-list-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.toolbar-actions {
  display: flex;
  gap: 8px;
}

.toolbar-summary {
  display: flex;
  gap: 24px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.toolbar-summary strong {
  color: var(--red);
}
</style>
