<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="cachet-project-select-dialog"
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
 * 项目与投标联查选择对话框（项目章使用申请专用）
 * 对照旧前端 CachetProjectModal.vue（237 行）：POST /project/build/pageProjectAndBid、
 * GET /project/build/listRegistrant 取登记人下拉；勾选列以 bidId 为主键
 * 接口来自共享层 @/api/flow/admin-seal-licence（pageProjectAndBidApi），严禁改动
 */
import { ref, watch } from 'vue'
import { pageProjectAndBidApi, type ProjectAndBidItem } from '@/api/flow/admin-seal-licence'
import { listBuildRegistrantApi, type BuildRegistrantItem } from '@/api/project/build'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: ProjectAndBidItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<BuildRegistrantItem[]>([])
const projectList = ref<ProjectAndBidItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedBidId = ref<string | number>('')
const selectedProject = ref<ProjectAndBidItem | null>(null)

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
    const res = await pageProjectAndBidApi({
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

function onPageChange(page: number) {
  pageNo.value = page
  fetchProjects()
}

function handleRowSelect(row: unknown) {
  const item = row as ProjectAndBidItem
  selectedBidId.value = item.bidId as string | number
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

function onVisibleChange(val: boolean) {
  if (!val) emit('cancel')
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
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
