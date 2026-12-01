<script setup lang="ts">
/**
 * 项目详情（/project/detail，原 ignoreAuthPage 白名单已按 SEC-025 收口至父菜单守卫）
 * 顶部返回/修改记录/保存/删除 + 6 个页签（项目台账/项目详情/保证金/合同/发票/资金台账）+ 关联弹窗。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { navigateBack } from '@/core/platform'
import { createProjectLedgerFilter, useProjectDetailData } from '../composables/useProjectDetail'
import { useProjectDetailForm } from '../composables/useProjectDetailForm'
import type { ProjectDetailTabKey } from '../types'
import ProjectFormSections from '../components/form/ProjectFormSections.vue'
import ProjectHeroHeader from '../components/detail/ProjectHeroHeader.vue'
import ProjectReadonlyArchive from '../components/detail/ProjectReadonlyArchive.vue'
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

const activeTab = ref<ProjectDetailTabKey>('detail')
const windowVisible = ref(false)
const windowCategory = ref<number | string>('')
const windowAccount = ref<number | string>(0)
const materialVisible = ref(false)
const recordVisible = ref(false)
const ledgerFilter = reactive(createProjectLedgerFilter())
const detailData = useProjectDetailData()

const projectId = computed(() =>
  typeof route.query.projectId === 'string' ? route.query.projectId : ''
)
const isScan = computed(() => route.query.isScan === '1')
const readonly = computed(() => isScan.value)

const {
  form,
  provinces,
  cities,
  otherProjectCate,
  isOtherProject,
  persons,
  priceChanges,
  outputs,
  materials,
  atts,
  loading,
  saving,
  handleProvinceChange,
  init,
  onSave,
  onDelete
} = useProjectDetailForm({
  projectId,
  router,
  onResetExtra: () => {
    windowVisible.value = false
    materialVisible.value = false
    recordVisible.value = false
    windowCategory.value = ''
    windowAccount.value = 0
    Object.assign(ledgerFilter, createProjectLedgerFilter())
    detailData.resetAll()
  },
  onAfterDetailLoaded: async (currentProjectId, isCurrent) => {
    // 汇总卡片（冻结 + 开累产值统计）随项目加载
    await detailData.loadSummary(currentProjectId, ledgerFilter)
    if (!isCurrent()) return
    await detailData.loadTab(activeTab.value, currentProjectId, ledgerFilter)
  }
})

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

function go(path: string): void {
  if (!projectId.value) return
  router.push({ path, query: { projectId: projectId.value } })
}

async function onBack(): Promise<void> {
  await navigateBack(router, { path: '/project/index', query: { type: '1' } })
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
    <ProjectHeroHeader
      v-if="readonly"
      :form="form"
      :project-id="projectId"
      :is-other-project="isOtherProject"
      :other-project-cate="otherProjectCate"
      @back="onBack"
      @open-record="recordVisible = true"
    />
    <el-card v-else class="detail-header-card">
      <div class="detail-header">
        <span class="detail-title">项目详情</span>
        <div class="detail-actions">
          <el-button @click="onBack">返回</el-button>
          <el-button v-if="projectId" @click="recordVisible = true">修改记录</el-button>
          <el-button v-if="activeTab === 'detail'" type="primary" :loading="saving" @click="onSave"
            >保存</el-button
          >
          <el-button v-if="projectId" type="danger" @click="onDelete">删除</el-button>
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
          <ProjectReadonlyArchive
            v-if="readonly"
            :project-id="projectId"
            :is-other-project="isOtherProject"
            :other-project-cate="otherProjectCate"
            :persons="persons"
            :price-changes="priceChanges"
            :outputs="outputs"
            :materials="materials"
            :atts="atts"
          />
          <ProjectFormSections
            v-else
            v-model:other-project-cate="otherProjectCate"
            v-model:is-other-project="isOtherProject"
            v-model:persons="persons"
            v-model:price-changes="priceChanges"
            v-model:outputs="outputs"
            v-model:materials="materials"
            v-model:atts="atts"
            :project-id="projectId"
            :readonly="false"
            :provinces="provinces"
            :cities="cities"
            @province-change="handleProvinceChange"
          />
        </el-tab-pane>

        <el-tab-pane label="保证金查询" name="deposit">
          <div class="tab-toolbar">
            <el-button @click="detailData.exportDeposit()">导出</el-button>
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
            <el-button @click="detailData.exportContract(projectId)">导出</el-button>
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
            <el-button @click="detailData.exportAccount()">导出</el-button>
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
