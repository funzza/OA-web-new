<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="build-project-select-modal"
    @update:model-value="onVisibleChange"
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
      <el-table-column prop="projectCateName" label="项目类别" width="120" />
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
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 在建项目选择对话框（外经证开具/注销、工程款支付、工程项目请款、
 * 月底资金计划、项目合同担保、项目进度登记等表单共用）
 * 对照旧前端 BuildModal.vue（232 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - :157 GET project/build/listRegistrant 取登记人下拉
 * - :175 POST project/build/page（registrant/keyword/pageNo/pageSize/flag，pageSize 恒 5）
 * - :173 params.flag 场景标识：1 工程项目合同用章申报审批备案 / 2 工程款支付 /
 *   3 外地经营 / 4 工程请款（旧注释 :99-102，请求恒带，接口契约零改动）
 * - :30 单选勾选列 projectId；:208-211 行点击即选中；:213-223 确定回抛选中行
 */

import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBuildProjectSelectApi,
  type BuildProjectSelectItem,
  type ProjectBidRegistrantItem
} from '@/api/flow/project-bid'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 业务场景标识（旧 BuildModal flag，请求恒带） */
    flag?: number
  }>(),
  {
    flag: 1
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BuildProjectSelectItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<ProjectBidRegistrantItem[]>([])
const projectList = ref<BuildProjectSelectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedProjectId = ref<string | number>('')
const selectedProject = ref<BuildProjectSelectItem | null>(null)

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
    const res = await pageBuildProjectSelectApi({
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

function onPageChange(page: number) {
  pageNo.value = page
  fetchProjects()
}

function handleRowSelect(row: unknown) {
  const item = row as BuildProjectSelectItem
  selectedProjectId.value = item.projectId ?? ''
  selectedProject.value = item
}

function handleRowClick(row: unknown) {
  handleRowSelect(row)
}

function handleConfirm() {
  if (selectedProject.value) {
    emit('confirm', selectedProject.value)
  }
}

/**
 * 取消（DEFECT-07 修复，T-0058）：
 * 旧实现仅 emit('cancel')，对只绑 v-model:visible 未处理 @cancel 的 4 张流程表单
 * （ProjectPayApply / ProjectFundsApply / FinMonthPlan / ProjectContractApply）
 * 「取消」与右上角「X」均无法关闭弹窗，遮罩还会拦截后续「提交申请」点击。
 * 现同时派发 update:visible(false) 与 cancel：前者让 v-model 父组件关窗，
 * 后者保持与既有 7 个已处理 @cancel 的父组件契约兼容（其处理均为幂等置 false）。
 */
function onCancel() {
  emit('update:visible', false)
  emit('cancel')
}

/**
 * el-dialog 的 model-value 变更（右上角 X、遮罩点击、ESC 及关闭动画结束后的回吐）：
 * 旧实现仅在不传 false 时 emit('cancel')，未回写 update:visible，X 关窗对
 * v-model 父组件同样失效。现原样回写 update:visible(val)，val 为 false 时补发 cancel。
 */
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
