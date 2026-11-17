<script setup lang="ts">
/**
 * 行政后勤流程表单共享项目选择弹窗（任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BuildModal 形态（flag 传值）：src/components/Business/BuildModal/BuildModal.vue:157,168-185,213-223
 *   （采购申请 PurchaseApply.vue:194 与请款单 FinancialInvitationApply.vue:328 均传 flag=2）
 * - ProjectList 形态（flag 不传）：src/views/project/show/ProjectList.vue:176-188,236-249,271-274
 *   （车辆调配 CarSpotting.vue:252-253 使用该形态，查询参数平铺额外空串字段）
 * 数据源只读复用 @/api/project/build（pageBuildProjectApi / listBuildRegistrantApi）。
 */
import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectApi,
  type BuildProjectItem,
  type BuildProjectQueryParams,
  type BuildRegistrantItem
} from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** BuildModal 形态标志；不传则为 ProjectList 形态（参数平铺额外空串字段） */
    flag?: number
  }>(),
  {
    flag: undefined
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

const selectedProject = ref<BuildProjectItem | null>(null)

/** 组装查询参数：BuildModal 形态带 flag；ProjectList 形态平铺旧 param 全量空串字段 */
function buildQueryParams(): BuildProjectQueryParams {
  const base: BuildProjectQueryParams = {
    registrant: registrant.value ?? '',
    keyword: keyword.value ?? '',
    pageNo: pageNo.value,
    pageSize: pageSize.value
  }
  if (props.flag !== undefined) {
    base.flag = props.flag
    return base
  }
  return {
    projectCate: '',
    ...base,
    manager: '',
    engineer: '',
    startTime: '',
    endTime: '',
    areaName: '',
    bidDate: ''
  }
}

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
    const res = await pageBuildProjectApi(buildQueryParams())
    const pageInfo = res?.pageInfo
    projectList.value = pageInfo?.list || []
    total.value = Number(pageInfo?.total) || 0
  } catch {
    projectList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  pageNo.value = 1
  void fetchProjects()
}

function onPageChange(page: number) {
  pageNo.value = page
  void fetchProjects()
}

function handleRowSelect(row: BuildProjectItem) {
  selectedProject.value = row
}

function handleConfirm() {
  if (selectedProject.value) {
    emit('confirm', selectedProject.value)
  }
}

function closeDialog() {
  emit('update:visible', false)
  emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (!val) return
    selectedProject.value = null
    pageNo.value = 1
    void fetchRegistrants()
    void fetchProjects()
  }
)
</script>

<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="project-select-dialog"
    @update:model-value="(val: boolean) => !val && closeDialog()"
  >
    <div class="filter-header-bar">
      <div class="filter-item keyword-filter">
        <span class="filter-label">项目名称/编号：</span>
        <el-input
          v-model="keyword"
          placeholder="项目名称/编号"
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
    </div>

    <el-table
      v-loading="loading"
      :data="projectList"
      stripe
      border
      size="small"
      highlight-current-row
      class="project-table"
      @row-click="(row: unknown) => handleRowSelect(row as BuildProjectItem)"
    >
      <el-table-column label="勾选" width="55" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="selectedProject?.projectId"
            :label="(row as BuildProjectItem).projectId"
            @change="handleRowSelect(row as BuildProjectItem)"
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="projectCode" label="项目编号" width="150" show-overflow-tooltip />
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
      <el-button @click="closeDialog">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="handleConfirm">确定</el-button>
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
