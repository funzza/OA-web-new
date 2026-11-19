<script setup lang="ts">
/**
 * 项目详情首页（/project/detailIndex，任务卡 T-0032）
 * 对照旧前端 ProjectDetail.vue:1-452。
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pageBuildProjectApi } from '@/api/project/build'
import { PROJECT_DETAIL_INDEX_COLUMNS } from '../constants'
import {
  buildProjectListQuery,
  createProjectListFilter,
  normalizePageResult,
  readProjectQueryCache,
  writeProjectQueryCache
} from '../composables/useProjectCorePure'
import type { ProjectListRow } from '@/api/project/coreTypes'
import type { ProjectListFilterModel, ProjectNormalizedPage } from '../types'
import ProjectListFilterBar from '../components/list/ProjectListFilterBar.vue'

/** 按列配置取单元格文本（列 key 与 ProjectListRow 同源，收敛为 keyof 保证类型安全） */
function cellText(row: ProjectListRow, key: string): string {
  const value = row[key as keyof ProjectListRow]
  return value === null || value === undefined ? '' : String(value)
}

const router = useRouter()
const filter = reactive<ProjectListFilterModel>(createProjectListFilter())
const selectedCates = ref<Array<string | number>>([])
const pageInfo = reactive<ProjectNormalizedPage<ProjectListRow>>({
  list: [],
  total: 0,
  pageNo: 1,
  pageSize: 10,
  pages: 0
})
const loading = ref(false)

async function loadList(): Promise<void> {
  loading.value = true
  try {
    const query = buildProjectListQuery(filter, selectedCates.value)
    writeProjectQueryCache('1', query)
    const result = await pageBuildProjectApi(query)
    Object.assign(pageInfo, normalizePageResult<ProjectListRow>(result))
  } finally {
    loading.value = false
  }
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

function onAdd(): void {
  router.push('/project/detailProjectEdit')
}

function onView(projectId: number | string | undefined, readMode: '0' | '1'): void {
  if (projectId === undefined || projectId === null || projectId === '') return
  router.push({
    path: '/project/detailProjectEdit',
    query: { projectId: String(projectId), readMode }
  })
}

onMounted(() => {
  Object.assign(filter, readProjectQueryCache('1'))
  void loadList()
})
</script>

<template>
  <div class="project-detail-index-view">
    <ProjectListFilterBar
      v-model:selected-cates="selectedCates"
      :model-value="filter"
      :show-cate="false"
      @update:model-value="(value) => Object.assign(filter, value)"
      @search="onSearch"
      @reset="onReset"
    />
    <div class="detail-index-toolbar card">
      <el-button type="primary" @click="onAdd">新增项目</el-button>
    </div>
    <div class="detail-index-table card">
      <el-table v-loading="loading" :data="pageInfo.list" border stripe empty-text="没有数据">
        <el-table-column
          v-for="column in PROJECT_DETAIL_INDEX_COLUMNS"
          :key="column.key"
          :prop="column.key"
          :label="column.label"
          :width="column.width"
        >
          <template #default="{ row }">
            <template v-if="column.key === 'projectName'">
              <el-button type="primary" link @click="onView(row.projectId, '0')">{{
                row.projectName
              }}</el-button>
            </template>
            <template v-else-if="column.key === 'operation'">
              <el-button type="success" link size="small" @click="onView(row.projectId, '0')"
                >查看项目</el-button
              >
              <el-button type="primary" link size="small" @click="onView(row.projectId, '1')"
                >编辑项目</el-button
              >
            </template>
            <template v-else-if="column.key === 'regDate'">{{
              row.regDate ? String(row.regDate).slice(0, 10) : ''
            }}</template>
            <template v-else>{{ cellText(row, column.key) }}</template>
          </template>
        </el-table-column>
      </el-table>
      <div class="detail-index-pagination">
        <el-pagination
          :current-page="pageInfo.pageNo"
          :page-size="pageInfo.pageSize"
          :total="pageInfo.total"
          layout="prev, pager, next, jumper, total"
          prev-text="上页"
          next-text="下页"
          @current-change="onPageChange"
        />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.detail-index-toolbar,
.detail-index-table {
  margin-bottom: 12px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}

.detail-index-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
