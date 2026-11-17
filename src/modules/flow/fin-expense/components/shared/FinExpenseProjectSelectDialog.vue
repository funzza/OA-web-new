<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="fin-expense-project-dialog"
    @update:model-value="onVisibleChange"
  >
    <div class="filter-header-bar">
      <div class="filter-item keyword-filter">
        <span class="filter-label">项目名称/编号：</span>
        <el-input
          v-model="keyword"
          placeholder="请输入项目名称或编号"
          clearable
          class="filter-input"
          @keyup.enter="handleSearch"
        />
      </div>
      <div class="filter-item registrant-filter">
        <span class="filter-label">登记人：</span>
        <el-select v-model="registrant" placeholder="全部登记人" clearable class="filter-select">
          <el-option
            v-for="item in registrantList"
            :key="item.registrant"
            :label="item.registrantName"
            :value="item.registrant"
          />
        </el-select>
      </div>
      <el-button type="primary" @click="handleSearch">搜索</el-button>
      <el-button @click="handleReset">重置</el-button>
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
        <template #default="{ $index }">
          <el-radio
            v-if="projectList[$index]"
            :model-value="selectedProjectId"
            :label="projectList[$index].projectId"
            @change="handleRowSelect(projectList[$index])"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="projectCode" label="项目编号" width="160" />
      <el-table-column prop="projectName" label="项目名称" min-width="220" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" width="100" />
    </el-table>

    <div class="pagination-footer-bar">
      <el-pagination
        v-model:current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next, jumper"
        size="small"
        @current-change="onPageChange"
      />
    </div>

    <template #footer>
      <el-button @click="$emit('cancel')">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 财务费用类流程表单 · 在建项目选择弹窗（共享组件，T-0052）
 * 对照旧前端：src/views/project/show/ProjectList.vue（住宿费月结/酒店签单/私车公用/
 * 建造师费用/建造师证照费用/履约出场/内转资金申请 7 个表单共用）
 * 接口：@/api/project/build 的 listBuildRegistrantApi 与 pageBuildProjectApi
 *      （既有文件，只读复用，严禁修改）
 */

import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectApi,
  type BuildProjectItem,
  type BuildRegistrantItem
} from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 项目查询 flag（旧 ProjectList 用法，默认 6） */
    flag?: number
  }>(),
  {
    flag: 6
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BuildProjectItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<BuildRegistrantItem[]>([])
const projectList = ref<BuildProjectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedProjectId = ref<string | number>('')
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
    const res = await pageBuildProjectApi({
      registrant: registrant.value ?? '',
      keyword: keyword.value ?? '',
      pageNo: pageNo.value,
      pageSize: pageSize.value,
      flag: props.flag
    })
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
  pageNo.value = 1
  fetchProjects()
}

function handleReset() {
  keyword.value = ''
  registrant.value = ''
  pageNo.value = 1
  fetchProjects()
}

function onPageChange(page: number) {
  pageNo.value = page
  fetchProjects()
}

function handleRowSelect(row: BuildProjectItem) {
  selectedProjectId.value = row.projectId
  selectedProject.value = row
}

function handleRowClick(row: BuildProjectItem) {
  handleRowSelect(row)
}

function handleConfirm() {
  if (selectedProject.value) {
    emit('confirm', selectedProject.value)
  }
}

function onVisibleChange(val: boolean) {
  emit('update:visible', val)
  if (!val) emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      keyword.value = ''
      registrant.value = ''
      selectedProjectId.value = ''
      selectedProject.value = null
      pageNo.value = 1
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
