<script setup lang="ts">
/**
 * 合同台账项目索引（T-0034，/project/contractIndex）
 * 对照旧 src/views/project/ContractIndex.vue（572 行）：
 * - 筛选/高级筛选与日期联动（旧 :5-113,334-351）
 * - 项目分页 POST /project/build/page（只读复用 build.ts，旧 :426-464）
 * - 项目名称跳转 /project/contract?projectId=&projectName=（旧 :502-510）
 * - 导出 GET /project/build/outPutProject 改 Blob 鉴权下载（旧 :485-496 方法存在但按钮被注释，
 *   任务卡 §6.1 要求补齐，见核对表 §十四-1）
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { pageBuildProjectApi } from '@/api/project/build'
import { exportProjectListApi } from '@/api/project/contract'
import type { BuildProjectItem } from '@/api/project/build'
import { useDict } from '@/components/dict/useDict'
import ProjectIndexFilterBar from '../components/ProjectIndexFilterBar.vue'
import ProjectIndexTable from '../components/ProjectIndexTable.vue'
import {
  buildProjectExportParams,
  buildProjectQueryParams,
  createProjectIndexForm
} from '../composables/contractQueryPure'
import { toNumber } from '../composables/useProjectContractPure'
import type { ProjectIndexForm } from '../types'

const router = useRouter()
const form = ref<ProjectIndexForm>(createProjectIndexForm())
const list = ref<BuildProjectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const exporting = ref(false)
const sumBidPrice = ref<string | number>('')

const { items: cateDictItems } = useDict('custom', 'projectProperty')
const cateOptions = computed(() =>
  (Array.isArray(cateDictItems.value) ? cateDictItems.value : []).map((item) => ({
    label: String(item.valueName ?? ''),
    value: String(item.keyValue ?? '')
  }))
)

const yearOptions = computed(() => {
  const current = new Date().getFullYear()
  const years: string[] = []
  for (let year = current; year >= 1999; year -= 1) years.push(`${year}年`)
  return years
})

async function loadList() {
  loading.value = true
  try {
    const res = await pageBuildProjectApi(
      buildProjectQueryParams(form.value, pageNo.value, pageSize.value)
    )
    const pageInfo = res?.pageInfo
    list.value = (Array.isArray(pageInfo?.list) ? pageInfo.list : []).map((item, index) => ({
      ...item,
      orderNum: (pageNo.value - 1) * pageSize.value + index + 1
    }))
    total.value = toNumber(pageInfo?.total)
    sumBidPrice.value = res?.sumBidPrice ?? ''
  } catch {
    list.value = []
    total.value = 0
    ElMessage.error('项目列表加载失败，请稍后重试')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  void loadList()
}

function onReset() {
  Object.assign(form.value, createProjectIndexForm())
  pageNo.value = 1
  void loadList()
}

function onPageChange(page: number) {
  pageNo.value = page
  void loadList()
}

function onPageSizeChange(size: number) {
  pageSize.value = size
  pageNo.value = 1
  void loadList()
}

function openProject(row: BuildProjectItem) {
  void router.push({
    path: '/project/contract',
    query: { projectId: String(row.projectId), projectName: String(row.projectName ?? '') }
  })
}

async function onExport() {
  exporting.value = true
  try {
    await exportProjectListApi(buildProjectExportParams(form.value))
    ElMessage.success('导出成功')
  } finally {
    exporting.value = false
  }
}

onMounted(() => {
  void loadList()
})
</script>

<template>
  <div class="project-index-view">
    <ProjectIndexFilterBar
      v-model="form"
      :cate-options="cateOptions"
      :year-options="yearOptions"
      @search="onSearch"
      @reset="onReset"
    />
    <div class="toolbar">
      <el-button type="success" :loading="exporting" @click="onExport">导出</el-button>
      <span class="toolbar-summary">
        中标金额合计：<strong>{{ sumBidPrice || '—' }}</strong> 万元
      </span>
    </div>
    <ProjectIndexTable
      :list="list"
      :total="total"
      :page-no="pageNo"
      :page-size="pageSize"
      :loading="loading"
      @update:page-no="onPageChange"
      @update:page-size="onPageSizeChange"
      @open-project="openProject"
    />
  </div>
</template>

<style scoped lang="scss">
.project-index-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 14px;
}

.toolbar-summary {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
