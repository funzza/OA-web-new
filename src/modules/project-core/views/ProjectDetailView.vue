<script setup lang="ts">
/**
 * 项目详情（/project/detail，任务卡 T-0032，命中旧 ignoreAuthPage 白名单）
 * 对照旧前端 Detail.vue:1-3007：顶部保存/删除 + 6 个页签 + 项目详情全部字段区块 + 台账表格 + 弹窗。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { listProvinceApi } from '@/api/system/entConfig'
import { removeProjectApi } from '@/api/project/core'
import type {
  ProjectAttachmentRow,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow
} from '@/api/project/coreTypes'
import { ensureArray } from '@/core/utils/safeArray'
import { useAuthStore } from '@/stores/auth'
import {
  applyProjectBase,
  buildProjectSavePayload,
  createEmptyProjectForm,
  loadProjectDetailData,
  provideProjectFormContext,
  saveProjectData
} from '../composables/useProjectForm'
import {
  validateProjectForm,
  validateProjectPersonRows,
  validateProjectPriceRows
} from '../composables/useProjectCorePure'
import {
  createProjectLedgerFilter,
  loadSubAreaOptions,
  useProjectDetailData
} from '../composables/useProjectDetail'
import type { ProjectDetailTabKey, ProjectAreaItem } from '../types'
import ProjectBaseInfoFields from '../components/form/ProjectBaseInfoFields.vue'
import ProjectBidTeamFields from '../components/form/ProjectBidTeamFields.vue'
import ProjectContentFields from '../components/form/ProjectContentFields.vue'
import ProjectFinanceFields from '../components/form/ProjectFinanceFields.vue'
import ProjectBudgetFields from '../components/form/ProjectBudgetFields.vue'
import ProjectPersonTable from '../components/form/ProjectPersonTable.vue'
import ProjectPriceChangeTable from '../components/form/ProjectPriceChangeTable.vue'
import ProjectOutputTable from '../components/form/ProjectOutputTable.vue'
import ProjectMaterialCostTable from '../components/form/ProjectMaterialCostTable.vue'
import ProjectRemarkFields from '../components/form/ProjectRemarkFields.vue'
import ProjectAttachmentPanel from '../components/form/ProjectAttachmentPanel.vue'
import ProjectDetailSummaryCards from '../components/detail/ProjectDetailSummaryCards.vue'
import ProjectDetailLedgerFilter from '../components/detail/ProjectDetailLedgerFilter.vue'
import ProjectDetailSimpleTable from '../components/detail/ProjectDetailSimpleTable.vue'
import ProjectDetailContractTable from '../components/detail/ProjectDetailContractTable.vue'
import ProjectDetailLedgerTable from '../components/detail/ProjectDetailLedgerTable.vue'
import ProjectDetailWindowDialog from '../components/detail/ProjectDetailWindowDialog.vue'
import MaterialsWindowDialog from '../components/detail/MaterialsWindowDialog.vue'
import ProjectDetailRecordDialog from '../components/detail/ProjectDetailRecordDialog.vue'
import {
  PROJECT_ACCOUNT_COLUMNS,
  PROJECT_DEPOSIT_COLUMNS,
  PROJECT_INVOICE_COLUMNS
} from '../constants'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const form = reactive(createEmptyProjectForm())
provideProjectFormContext(form)

const provinces = ref<ProjectAreaItem[]>([])
const cities = ref<ProjectAreaItem[]>([])
const otherProjectCate = ref('')
const isOtherProject = ref(false)
const persons = ref<ProjectPersonRow[]>([])
const priceChanges = ref<ProjectPriceChangeRow[]>([])
const outputs = ref<ProjectOutputRow[]>([])
const materials = ref<ProjectMaterialRow[]>([])
const atts = ref<ProjectAttachmentRow[]>([])
const loading = ref(false)
const saving = ref(false)
const activeTab = ref<ProjectDetailTabKey>('detail')
const windowVisible = ref(false)
const windowCategory = ref<number | string>('')
const windowAccount = ref<number | string>(0)
const materialVisible = ref(false)
const recordVisible = ref(false)
const ledgerFilter = reactive(createProjectLedgerFilter())
const detailData = useProjectDetailData()

/** 载入序号：连续切换 projectId/isScan 时丢弃过期响应，防止上一项目快照反向覆盖 */
let loadToken = 0
/** 城市序号：连续切换省份时丢弃旧省份慢响应，防止旧列表覆盖最新选择 */
let citySeq = 0

const projectId = computed(() =>
  typeof route.query.projectId === 'string' ? route.query.projectId : ''
)
const isScan = computed(() => route.query.isScan === '1')
const readonly = computed(() => isScan.value)

/**
 * 全量重建详情页状态（加固铁律 5：同路由切换 projectId 或重新初始化时，
 * 必须整表重置，严禁 Object.assign 局部覆盖导致残留上一项目的主键、子表明细与附件）。
 * createEmptyProjectForm() 覆盖 ProjectFormModel 全部字段，故此处为完整重建而非局部叠加。
 */
function resetDetailState(): void {
  Object.assign(form, createEmptyProjectForm())
  otherProjectCate.value = ''
  isOtherProject.value = false
  persons.value = []
  priceChanges.value = []
  outputs.value = []
  materials.value = []
  atts.value = []
  cities.value = []
  citySeq += 1
  windowVisible.value = false
  materialVisible.value = false
  recordVisible.value = false
  windowCategory.value = ''
  windowAccount.value = 0
  Object.assign(ledgerFilter, createProjectLedgerFilter())
  detailData.resetAll()
}

async function loadCities(upAreaId: string | number | undefined, keepCity: boolean): Promise<void> {
  const seq = ++citySeq
  const list = await loadSubAreaOptions(upAreaId)
  if (seq !== citySeq) return
  cities.value = list
  if (!keepCity) form.city = ''
}

async function handleProvinceChange(value: string): Promise<void> {
  await loadCities(value, false)
}

async function init(): Promise<void> {
  const token = ++loadToken
  resetDetailState()
  loading.value = true
  try {
    const provinceList = await listProvinceApi()
    if (token !== loadToken) return
    provinces.value = provinceList as ProjectAreaItem[]
    if (projectId.value) {
      const data = await loadProjectDetailData(projectId.value)
      if (token !== loadToken) return
      const state = applyProjectBase(form, data.projectBase)
      if (!form.projectId) form.projectId = projectId.value
      otherProjectCate.value = state.otherProjectCate
      isOtherProject.value = state.isOtherProject
      persons.value = ensureArray<ProjectPersonRow>(data.projectManagePersons)
      priceChanges.value = ensureArray<ProjectPriceChangeRow>(data.projectPriceChanges)
      outputs.value = ensureArray<ProjectOutputRow>(data.outputLists)
      materials.value = ensureArray<ProjectMaterialRow>(data.materialCostLists)
      atts.value = ensureArray<ProjectAttachmentRow>(data.atts)
      if (form.province) await loadCities(form.province, true)
      if (token !== loadToken) return
      // 汇总卡片（冻结 + 开累产值统计）随项目加载，旧 Detail.vue:2225-2228、2622-2639
      await detailData.loadSummary(projectId.value, ledgerFilter)
      if (token !== loadToken) return
      await detailData.loadTab(activeTab.value, projectId.value, ledgerFilter)
    } else {
      const provinceId = String(authStore.userInfo?.provinceId ?? '')
      form.province = provinceId
      await loadCities(provinceId, true)
      if (token !== loadToken) return
    }
  } finally {
    if (token === loadToken) loading.value = false
  }
}

async function onTabChange(name: string | number): Promise<void> {
  activeTab.value = name as ProjectDetailTabKey
  if (!projectId.value) return
  await detailData.loadTab(activeTab.value, projectId.value, ledgerFilter)
}

function onLedgerSearch(): void {
  if (!projectId.value) return
  void detailData.searchLedger(projectId.value, ledgerFilter)
}

function onLedgerReset(): void {
  Object.assign(ledgerFilter, createProjectLedgerFilter())
  onLedgerSearch()
}

async function showWindow(category: number | string): Promise<void> {
  if (!projectId.value) return
  windowCategory.value = category
  windowAccount.value = await detailData.loadWindowAccount(projectId.value, category)
  windowVisible.value = true
}

async function onSave(): Promise<void> {
  const formResult = validateProjectForm(form)
  if (!formResult.valid) {
    ElMessage.warning({ message: formResult.message, duration: 3000 })
    return
  }
  const personResult = validateProjectPersonRows(persons.value)
  if (!personResult.valid) {
    ElMessage.warning({ message: personResult.message, duration: 3000 })
    return
  }
  const priceResult = validateProjectPriceRows(priceChanges.value)
  if (!priceResult.valid) {
    ElMessage.warning({ message: priceResult.message, duration: 3000 })
    return
  }
  if (isOtherProject.value && !otherProjectCate.value.trim()) {
    ElMessage.error('您选择的其他工程，请填写项目类别')
    return
  }
  saving.value = true
  try {
    const payload = buildProjectSavePayload(form, {
      projectManagePersons: persons.value,
      projectPriceChanges: priceChanges.value,
      outputLists: outputs.value,
      materialCostLists: materials.value,
      atts: atts.value,
      otherProjectCate: otherProjectCate.value,
      isOtherProject: isOtherProject.value
    })
    await saveProjectData(payload, Boolean(projectId.value))
    ElMessage.success({ message: '保存成功！', duration: 1500 })
    router.push({ path: '/project/index', query: { type: '1' } })
  } finally {
    saving.value = false
  }
}

async function onDelete(): Promise<void> {
  if (!projectId.value) return
  try {
    await ElMessageBox.confirm('您确认要删除该项目数据?', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await removeProjectApi(projectId.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  router.push({ path: '/project/index', query: { type: '1' } })
}

function go(path: string): void {
  if (!projectId.value) return
  router.push({ path, query: { projectId: projectId.value } })
}

/** 同路由仅 query.projectId / isScan 变化时组件不会重建，必须监听并全量重载（铁律 5） */
watch([projectId, isScan], () => {
  void init()
})

onMounted(() => {
  void init()
})
</script>

<template>
  <div v-loading="loading" class="project-detail-view">
    <el-card class="detail-header-card">
      <div class="detail-header">
        <span class="detail-title">项目详情</span>
        <div class="detail-actions">
          <el-button v-if="projectId" @click="recordVisible = true">修改记录</el-button>
          <el-button
            v-if="!readonly && activeTab === 'detail'"
            type="primary"
            :loading="saving"
            @click="onSave"
            >保存</el-button
          >
          <el-button v-if="projectId && !readonly" type="danger" @click="onDelete">删除</el-button>
        </div>
      </div>
    </el-card>

    <el-card class="detail-tab-card">
      <el-tabs :model-value="activeTab" @tab-change="onTabChange">
        <el-tab-pane label="项目台账" name="ledger">
          <ProjectDetailSummaryCards
            :output-stat="detailData.outputStat"
            :frozen="detailData.frozen"
            @show-window="showWindow"
            @open-material="materialVisible = true"
            @link-legal="go('/project/legal')"
          />
          <ProjectDetailLedgerFilter
            :model-value="ledgerFilter"
            @update:model-value="(value) => Object.assign(ledgerFilter, value)"
            @search="onLedgerSearch"
            @reset="onLedgerReset"
          />
          <ProjectDetailLedgerTable
            :rows="detailData.ledgerPage.list"
            :loading="detailData.ledgerLoading.value"
            :total="detailData.ledgerPage.total"
            :page-no="detailData.ledgerPage.pageNo"
            :page-size="detailData.ledgerPage.pageSize"
            @link-contract="go('/project/contractTest')"
            @link-tax="go('/project/invoicepay')"
            @link-supply="go('/project/materialPurchase')"
            @page-change="(page: number) => detailData.loadLedger(projectId, ledgerFilter, page)"
          />
        </el-tab-pane>

        <el-tab-pane label="项目详情" name="detail">
          <ProjectBaseInfoFields
            v-model:other-project-cate="otherProjectCate"
            v-model:is-other-project="isOtherProject"
            :readonly="readonly"
            :provinces="provinces"
            :cities="cities"
            @province-change="handleProvinceChange"
          />
          <ProjectBidTeamFields :readonly="readonly" />
          <ProjectContentFields :readonly="readonly" />
          <ProjectFinanceFields :readonly="readonly" />
          <ProjectBudgetFields :readonly="readonly" />
          <ProjectPersonTable v-model="persons" :readonly="readonly" />
          <ProjectPriceChangeTable v-model="priceChanges" :readonly="readonly" />
          <ProjectOutputTable v-model="outputs" :readonly="readonly" />
          <ProjectMaterialCostTable v-model="materials" :readonly="readonly" />
          <ProjectRemarkFields :readonly="readonly" />
          <ProjectAttachmentPanel :key="projectId" v-model="atts" :readonly="readonly" />
        </el-tab-pane>

        <el-tab-pane label="保证金查询" name="deposit">
          <div class="tab-toolbar">
            <el-button type="success" @click="detailData.exportDeposit()">导出</el-button>
          </div>
          <ProjectDetailSimpleTable
            :columns="PROJECT_DEPOSIT_COLUMNS"
            :rows="detailData.depositPage.list"
            :loading="detailData.depositLoading.value"
            :total="detailData.depositPage.total"
            :page-no="detailData.depositPage.pageNo"
            :page-size="detailData.depositPage.pageSize"
            @page-change="(page: number) => detailData.loadDeposit(projectId, page)"
          />
        </el-tab-pane>

        <el-tab-pane label="合同台账查询" name="contract">
          <div class="tab-toolbar">
            <el-button type="success" @click="detailData.exportContract(projectId)">导出</el-button>
          </div>
          <ProjectDetailContractTable
            :rows="detailData.contractPage.list"
            :loading="detailData.contractLoading.value"
            :total="detailData.contractPage.total"
            :page-no="detailData.contractPage.pageNo"
            :page-size="detailData.contractPage.pageSize"
            @page-change="(page: number) => detailData.loadContract(projectId, page)"
          />
        </el-tab-pane>

        <el-tab-pane label="发票台账查询" name="invoice">
          <ProjectDetailSimpleTable
            :columns="PROJECT_INVOICE_COLUMNS"
            :rows="detailData.invoicePage.list"
            :loading="detailData.invoiceLoading.value"
            :total="detailData.invoicePage.total"
            :page-no="detailData.invoicePage.pageNo"
            :page-size="detailData.invoicePage.pageSize"
            @page-change="(page: number) => detailData.loadInvoice(projectId, page)"
          />
        </el-tab-pane>

        <el-tab-pane label="项目资金台账查询" name="account">
          <div class="tab-toolbar">
            <el-button type="success" @click="detailData.exportAccount()">导出</el-button>
          </div>
          <ProjectDetailSimpleTable
            :columns="PROJECT_ACCOUNT_COLUMNS"
            :rows="detailData.accountPage.list"
            :loading="detailData.accountLoading.value"
            :total="detailData.accountPage.total"
            :page-no="detailData.accountPage.pageNo"
            :page-size="detailData.accountPage.pageSize"
            @page-change="(page: number) => detailData.loadAccount(projectId, page)"
          />
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <ProjectDetailWindowDialog
      v-model="windowVisible"
      :category="windowCategory"
      :account="windowAccount"
    />
    <MaterialsWindowDialog
      v-model="materialVisible"
      :project-id="projectId"
      @select="materialVisible = false"
    />
    <ProjectDetailRecordDialog v-model="recordVisible" :project-id="projectId" />
  </div>
</template>

<style scoped lang="scss">
.project-detail-view {
  padding: 4px;
}
.detail-header-card,
.detail-tab-card {
  margin-bottom: 12px;
}
.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.detail-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
.detail-actions {
  display: flex;
  gap: 8px;
}
.ledger-filter :deep(.el-form-item) {
  margin: 0;
}
.tab-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 8px;
}
</style>
