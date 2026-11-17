<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="fin-expense-bid-project-dialog"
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
        <template #default="{ row }">
          <el-radio :model-value="selectedBidId" :label="row.bidId" @change="handleRowSelect(row)">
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
 * 财务费用类流程表单 · 投标与在建项目（含标段）选择弹窗（共享组件，T-0052）
 *
 * 仅费用审批单（ExpenseApproval.vue:224）使用：旧前端挂的是
 * `components/Business/CachetProjectModal/CachetProjectModal.vue`，
 * 与其余 7 个表单的 ProjectList.vue 是**两套不同组件与接口**：
 * - 接口：POST /project/build/pageProjectAndBid（CachetProjectModal.vue:177），
 *   响应为 PageInfo 平铺（不再套 pageInfo 外层），与 /project/build/page 不同；
 * - 回传：{ bidId, projectCode, projectName }（旧 onProjectOk :585-590）。
 *
 * 该接口在新仓无封装且 @/api/project/build 严禁修改，故经
 * @/api/flow/fin-expense 的 pageBidProjectApi 调取。
 */

import { ref, watch } from 'vue'
import { listBuildRegistrantApi, type BuildRegistrantItem } from '@/api/project/build'
import { pageBidProjectApi, type BidProjectItem } from '@/api/flow/fin-expense'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BidProjectItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<BuildRegistrantItem[]>([])
const projectList = ref<BidProjectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedBidId = ref<string | number>('')
const selectedProject = ref<BidProjectItem | null>(null)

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
    const res = await pageBidProjectApi({
      registrant: registrant.value ?? '',
      keyword: keyword.value ?? '',
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    projectList.value = res?.list || []
    total.value = res?.total || 0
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

function handleRowSelect(row: BidProjectItem) {
  selectedBidId.value = row.bidId ?? ''
  selectedProject.value = row
}

function handleRowClick(row: BidProjectItem) {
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
      selectedBidId.value = ''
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
