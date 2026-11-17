<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="bid-project-select-modal"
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
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="handleConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 投标项目选择对话框（中标反馈 / 保证金支付返还 / 工程款支付等表单共用）
 * 对照旧前端 ProjectModal.vue（237 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - :160 GET project/build/listRegistrant 取登记人下拉
 * - :177 POST busi/bid/page（registrant/keyword/pageNo/pageSize，pageSize 恒 5）
 * - :30 单选勾选列 bidId；:213-216 行点击即选中；:218-228 确定回抛选中行
 * 注意：旧组件 props 中有被注释的 flag（:106-109），实际不参与请求，新组件不保留。
 */

import { ref, watch } from 'vue'
import {
  listBuildRegistrantApi,
  pageBidProjectSelectApi,
  type BidProjectSelectItem,
  type ProjectBidRegistrantItem
} from '@/api/flow/project-bid'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BidProjectSelectItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<ProjectBidRegistrantItem[]>([])
const projectList = ref<BidProjectSelectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)

const selectedBidId = ref<string | number>('')
const selectedProject = ref<BidProjectSelectItem | null>(null)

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
    const res = await pageBidProjectSelectApi({
      registrant: registrant.value ?? '',
      keyword: keyword.value ?? '',
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    const list = res?.list || []
    projectList.value = list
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
  const item = row as BidProjectSelectItem
  selectedBidId.value = item.bidId ?? ''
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

function onCancel() {
  emit('update:visible', false)
  emit('cancel')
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
