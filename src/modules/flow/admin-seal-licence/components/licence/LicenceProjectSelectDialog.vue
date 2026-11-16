<template>
  <el-dialog
    :model-value="visible"
    title="选择项目"
    width="800px"
    destroy-on-close
    class="licence-project-select-dialog"
    @update:model-value="onVisibleChange"
  >
    <!-- 查询区（旧 ProjectModal.vue:6-25） -->
    <div class="filter-header-bar">
      <div class="filter-item keyword-filter">
        <span class="filter-label">项目名称/编号：</span>
        <el-input v-model="keyword" placeholder="项目名称/编号" clearable @keyup.enter="onSearch" />
      </div>
      <div class="filter-item registrant-filter">
        <span class="filter-label">登记人：</span>
        <el-select v-model="registrant" placeholder="全部登记人" clearable>
          <el-option
            v-for="registrantItem in registrantList"
            :key="registrantItem.registrant"
            :label="registrantItem.registrantName"
            :value="registrantItem.registrant"
          />
        </el-select>
      </div>
      <el-button type="primary" @click="onSearch">搜索</el-button>
    </div>

    <!-- 项目表格（旧 ProjectModal.vue:27-35 + 123-128 fields） -->
    <el-table
      v-loading="loading"
      :data="item"
      row-key="bidId"
      border
      size="small"
      highlight-current-row
      @row-click="onRowClick"
    >
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="selectedBidId"
            :label="row.bidId ?? ''"
            @change="onSelect(row)"
            @click.stop
          >
            &nbsp;
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="projectCode" label="项目编号" width="180" show-overflow-tooltip />
      <el-table-column prop="projectName" label="项目名称" min-width="240" show-overflow-tooltip />
      <el-table-column prop="registrantName" label="登记人" width="110" />
    </el-table>

    <div class="pagination-footer-bar">
      <el-pagination
        v-model:current-page="pageNo"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="getCurPage"
      />
    </div>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" :disabled="!selectedProject" @click="onOk">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 关联项目选单（证照使用申请「关联项目名称」用）
 * 对照旧前端 components/Business/ProjectModal/ProjectModal.vue（237 行）：
 * - 159-163（listStaff：project/build/listRegistrant）
 * - 169-191（pageProjects：POST busi/bid/page，参数 registrant/keyword/pageNo/pageSize）
 * - 195-233（单选 checkedChange/rowClicked/onOk 回传选中项）
 * 回传字段：bidId/projectCode/projectName/registrantName（旧 onProjectOk 消费）
 */

import { onMounted, ref, watch } from 'vue'
import { pageBidApi, type BidPageItem } from '@/api/bid-detection'
import { listBuildRegistrantApi, type BuildRegistrantItem } from '@/api/project/build'

const props = withDefaults(
  defineProps<{
    visible: boolean
  }>(),
  {
    visible: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', project: BidPageItem): void
  (e: 'cancel'): void
}>()

const loading = ref(false)
const keyword = ref('')
const registrant = ref<string | number>('')
const registrantList = ref<BuildRegistrantItem[]>([])
const item = ref<BidPageItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(5)
const selectedBidId = ref<string | number>('')
const selectedProject = ref<BidPageItem | null>(null)

async function listStaff() {
  try {
    const res = await listBuildRegistrantApi()
    registrantList.value = res || []
  } catch {
    registrantList.value = []
  }
}

async function pageProjects() {
  loading.value = true
  try {
    const res = await pageBidApi({
      registrant: registrant.value ?? '',
      keyword: keyword.value ?? '',
      pageNo: pageNo.value,
      pageSize: pageSize.value
    })
    const projects = res?.list || []
    item.value = projects.map((project) => ({ ...project, checked: false }))
    total.value = res?.total || 0
  } catch {
    item.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSelect(project: BidPageItem) {
  selectedBidId.value = project.bidId ?? ''
  selectedProject.value = project
}

function onRowClick(row: BidPageItem) {
  onSelect(row)
}

function onSearch() {
  pageNo.value = 1
  pageProjects()
}

function getCurPage(curPage: number) {
  pageNo.value = curPage
  selectedBidId.value = ''
  selectedProject.value = null
  pageProjects()
}

function onOk() {
  if (selectedProject.value) {
    emit('confirm', selectedProject.value)
  }
}

function onCancel() {
  emit('cancel')
}

function onVisibleChange(val: boolean) {
  if (!val) {
    emit('cancel')
  }
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      keyword.value = ''
      registrant.value = ''
      pageNo.value = 1
      selectedBidId.value = ''
      selectedProject.value = null
      listStaff()
      pageProjects()
    }
  }
)

onMounted(() => {
  if (props.visible) {
    listStaff()
    pageProjects()
  }
})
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

.pagination-footer-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
