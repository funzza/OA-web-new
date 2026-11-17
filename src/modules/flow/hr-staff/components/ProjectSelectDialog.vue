<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="860px"
    destroy-on-close
    class="hr-staff-project-select-dialog"
    @update:model-value="onVisibleChange"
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
      <el-button type="primary" @click="handleSearch">搜索</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="projectList"
      stripe
      border
      size="small"
      highlight-current-row
      class="project-table"
      @row-click="handleRowClick"
    >
      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="selectedProjectId"
            :label="row.projectId"
            @change="handleRowSelect(row)"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="projectCode" label="项目编号" width="150" />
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
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 项目选择弹窗（人事类流程表单共用）
 * 对照旧前端 src/views/project/show/ProjectList.vue（283 行），被 JobApply / RecruitApply /
 * RegularWorkerApply / ResignApply 四个表单复用；数据源为本仓既有 @/api/project/build
 * （GET /project/build/listRegistrant、POST /project/build/page），接口契约零改动。
 *
 * 注意：旧 ProjectList.vue:176-188 的 param 不含 flag，七个恒空筛选项原样保留。
 */

import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectApi,
  type BuildProjectItem,
  type BuildRegistrantItem
} from '@/api/project/build'
import {
  createHrStaffProjectQuery,
  type HrStaffProjectItem,
  type HrStaffProjectQuery
} from '../types'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 已选项目 ID，用于打开时回显勾选 */
    projectId?: number | string
  }>(),
  {
    projectId: ''
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: HrStaffProjectItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const query = ref<HrStaffProjectQuery>(createHrStaffProjectQuery())
const registrantList = ref<BuildRegistrantItem[]>([])
const projectList = ref<BuildProjectItem[]>([])
const total = ref(0)

const selectedProjectId = ref<number | string>('')
const selectedProject = ref<BuildProjectItem | null>(null)

async function fetchRegistrants() {
  try {
    const list = await listBuildRegistrantApi()
    registrantList.value = list || []
  } catch {
    registrantList.value = []
  }
}

async function fetchProjects() {
  loading.value = true
  try {
    const res = await pageBuildProjectApi({ ...query.value })
    const pageInfo = res?.pageInfo
    projectList.value = pageInfo?.list || []
    total.value = pageInfo?.total || 0
  } catch {
    projectList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  query.value.pageNo = 1
  fetchProjects()
}

function onPageChange(page: number) {
  query.value.pageNo = page
  fetchProjects()
}

function handleRowSelect(row: {
  projectId?: number | string
  projectCode?: string
  projectName?: string
  projectCate?: number | string
  projectCateName?: string
  registrant?: number | string
  registrantName?: string
}) {
  if (row.projectId === undefined || row.projectId === null) return
  selectedProjectId.value = row.projectId
  selectedProject.value = {
    projectId: row.projectId,
    projectCode: row.projectCode,
    projectName: row.projectName ?? '',
    projectCate: row.projectCate,
    projectCateName: row.projectCateName,
    registrant: row.registrant,
    registrantName: row.registrantName
  }
}

function handleRowClick(row: {
  projectId?: number | string
  projectCode?: string
  projectName?: string
  projectCate?: number | string
  projectCateName?: string
  registrant?: number | string
  registrantName?: string
}) {
  handleRowSelect(row)
}

function handleConfirm() {
  if (selectedProject.value) {
    emit('confirm', selectedProject.value)
  }
}

function onCancel() {
  emit('cancel')
}

function onVisibleChange(val: boolean) {
  if (!val) onCancel()
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      query.value = createHrStaffProjectQuery()
      selectedProjectId.value = props.projectId ?? ''
      selectedProject.value = null
      fetchRegistrants()
      fetchProjects()
    }
  }
)
</script>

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
  min-width: 200px;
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
