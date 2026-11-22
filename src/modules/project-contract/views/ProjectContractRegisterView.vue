<script setup lang="ts">
/**
 * 合同登记（T-0034，/project/contractRegister）
 * 对照旧 src/views/project/ContractRegister.vue（860 行）：
 * - 项目筛选与分页（旧 :5-218,573-628）
 * - 查看/编辑合同弹窗拆分为 ContractRegisterViewDialog / ContractRegisterEditDialog
 * - 旧 type=2 维护列与 onDetail/onUpdateOk 死代码按 D17 不迁移（核对表 §十四-9）
 */
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pageBuildProjectApi } from '@/api/project/build'
import type { BuildProjectItem } from '@/api/project/build'
import { getRegisterContractApi, type RegisterContractItem } from '@/api/project/contract'
import RegisterFilterBar from '../components/RegisterFilterBar.vue'
import RegisterProjectTable from '../components/RegisterProjectTable.vue'
import ContractRegisterViewDialog from '../components/ContractRegisterViewDialog.vue'
import ContractRegisterEditDialog from '../components/ContractRegisterEditDialog.vue'
import { buildProjectQueryParams, createProjectIndexForm } from '../composables/contractQueryPure'
import { toNumber } from '../composables/useProjectContractPure'
import type { ProjectIndexForm } from '../types'

const router = useRouter()
const queryForm = ref<ProjectIndexForm>(createProjectIndexForm())
const list = ref<BuildProjectItem[]>([])
const total = ref(0)
const pageNo = ref(1)
const pageSize = ref(10)
const loading = ref(false)
const viewVisible = ref(false)
const editVisible = ref(false)
const selectedProject = ref<BuildProjectItem | null>(null)
const contracts = ref<RegisterContractItem[]>([])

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
      buildProjectQueryParams(queryForm.value, pageNo.value, pageSize.value)
    )
    list.value = Array.isArray(res?.pageInfo?.list) ? res.pageInfo.list : []
    total.value = toNumber(res?.pageInfo?.total)
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onSearch() {
  pageNo.value = 1
  void loadList()
}

function onReset() {
  Object.assign(queryForm.value, createProjectIndexForm())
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
    path: '/project/detailProjectEdit',
    query: { projectId: String(row.projectId), switchType: '2', readMode: '0' }
  })
}

async function loadContracts(row: BuildProjectItem) {
  const res = await getRegisterContractApi({ projectId: row.projectId })
  contracts.value = Array.isArray(res) ? res : []
}

async function openView(row: BuildProjectItem) {
  selectedProject.value = row
  await loadContracts(row)
  viewVisible.value = true
}

function openEdit(row: BuildProjectItem) {
  selectedProject.value = row
  editVisible.value = true
}

onMounted(() => {
  void loadList()
})
</script>

<template>
  <div class="register-view">
    <RegisterFilterBar
      v-model="queryForm"
      :year-options="yearOptions"
      @search="onSearch"
      @reset="onReset"
    />
    <RegisterProjectTable
      :list="list"
      :total="total"
      :page-no="pageNo"
      :page-size="pageSize"
      :loading="loading"
      @update:page-no="onPageChange"
      @update:page-size="onPageSizeChange"
      @open-project="openProject"
      @view-contract="openView"
      @edit-contract="openEdit"
    />
    <ContractRegisterViewDialog
      v-model="viewVisible"
      :project-name="String(selectedProject?.projectName ?? '')"
      :contracts="contracts"
    />
    <ContractRegisterEditDialog
      v-model="editVisible"
      :project-id="selectedProject?.projectId ?? ''"
      :project-name="String(selectedProject?.projectName ?? '')"
      @refresh="selectedProject && loadContracts(selectedProject)"
    />
  </div>
</template>

<style scoped lang="scss">
.register-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
