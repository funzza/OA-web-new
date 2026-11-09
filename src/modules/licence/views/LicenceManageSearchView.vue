<script setup lang="ts">
/**
 * 证照查询（T-0028，/licencemanage/search）
 * 对照旧前端：src/views/licenceManage/Search.vue:1-939
 * 拆分说明（LI-103）：旧 939 行单文件拆分为本视图 + 类别树面板 + 持证人视图组件 +
 * 附件弹窗 + 持证人选择弹窗 + 共享 composable；
 * 导出统一改 Blob 鉴权下载（LI-103，旧 outputLicences 直拼 URL token）。
 * 视图模式：个人证照支持「持有人视图/证照列表视图」切换（旧 switchCateType/isHolderViewType）。
 * 旧 Search.vue:462-479 的 fields（个人证照简表）在旧模板中未被引用（死数据），按 D17 不迁移。
 */
import { computed, onMounted, reactive, ref } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  exportLicenceCompanyApi,
  exportLicencePersonalApi,
  pageLicenceInfoApi
} from '@/api/licence'
import type { LicenceInfoItem } from '@/api/licence'
import type { PageResult } from '@/types/api'
import { LICENCE_SEARCH_ALL_FIELDS, LICENCE_SEARCH_COMPANY_FIELDS } from '../types'
import {
  buildLicencePageQuery,
  createLicencePageQuery,
  formatDateText
} from '../composables/licencePure'
import { useLicenceCateTree } from '../composables/useLicenceCateTree'
import { useLicenceHolderView } from '../composables/useLicenceHolderView'
import { useLicenceFileActions } from '../composables/useLicenceFileActions'
import LicenceCateTreePanel from '../components/LicenceCateTreePanel.vue'
import LicenceHolderCards from '../components/LicenceHolderCards.vue'
import LicenceHolderSelectDialog from '../components/LicenceHolderSelectDialog.vue'
import LicenceAttachDialog from '../components/LicenceAttachDialog.vue'

/* ---------------- 共享状态 ---------------- */
const {
  licenceType,
  isHolderViewType,
  keyword,
  treeNodes,
  loadCateTree,
  loadCompanyCateTree,
  resetKeyword
} = useLicenceCateTree()
const {
  personLicenceParams,
  holderInfo,
  holderLicenceList,
  candidateHolders,
  selectedHolderIndex,
  holderDialogVisible,
  fetchLicenceByHolder,
  confirmHolderSelect
} = useLicenceHolderView()
const { preview, download } = useLicenceFileActions()

/* ---------------- 列表状态 ---------------- */
const param = reactive(createLicencePageQuery())
const licencePage = ref<PageResult<LicenceInfoItem>>({ list: [], total: 0, pageSize: 10, pages: 0 })
const loading = ref(false)
const isShowDetails = ref(false)

/** 是否持有人视图（旧 isHolderViewType 且为个人证照） */
const showHolderView = computed(() => licenceType.value === 2 && isHolderViewType.value)

/** 个人证照列表列（旧 computedFields：isShowDetails 控制详情列显隐） */
const personalListFields = computed(() => {
  const filtered = LICENCE_SEARCH_ALL_FIELDS.filter(
    (field) => isShowDetails.value || !field.isDetail
  )
  return filtered.map(({ key, label }) => ({ key, label }))
})

/* ---------------- 数据加载 ---------------- */
async function getLicencePage() {
  loading.value = true
  try {
    licencePage.value = await pageLicenceInfoApi(buildLicencePageQuery(param, licenceType.value))
  } finally {
    loading.value = false
  }
}

/** 重置（旧 reloadData） */
function reloadData() {
  if (licenceType.value === 2 && isHolderViewType.value) {
    void loadCompanyCateTree()
    return
  }
  Object.assign(param, createLicencePageQuery())
  resetKeyword()
  void loadCateTree()
  void getLicencePage()
}

/** 页签切换（旧 doSelectItem） */
function handleTypeChange(val?: string | number | boolean) {
  licenceType.value = Number(val) === 2 ? 2 : 1
  reloadData()
}

/** 树节点点击（旧 treeSel） */
function handleTreeNodeClick(node: {
  cateId?: number | string
  cateName?: string
  upCateId?: number | string
}) {
  if (licenceType.value === 2 && isHolderViewType.value) {
    if (node.upCateId === 0) return
    personLicenceParams.idCard = String(node.cateId ?? '')
    void fetchLicenceByHolder()
    return
  }
  param.cateId = node.cateId ?? 0
  param.pageNo = 1
  void getLicencePage()
  param.cateName = node.cateName ?? ''
}

/** 查询（旧 onSearch） */
function handleSearch() {
  if (licenceType.value === 2 && isHolderViewType.value) {
    void fetchLicenceByHolder()
    return
  }
  param.pageNo = 1
  void getLicencePage()
}

/** 重置按钮（旧 reloadData） */
function handleReset() {
  reloadData()
}

/** 分页变化（旧 changeCurrPage） */
function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void getLicencePage()
}

/** 切换视图（旧 switchCateType） */
function handleSwitchView() {
  isHolderViewType.value = !isHolderViewType.value
  if (isHolderViewType.value) {
    void loadCompanyCateTree()
  } else {
    reloadData()
  }
}

/** 显示/隐藏详细信息（旧 toggleDetails） */
function handleToggleDetails() {
  isShowDetails.value = !isShowDetails.value
}

/** 导出（旧 outputLicences：公司/个人两个导出端点） */
async function handleExport() {
  const params = buildLicencePageQuery(param, licenceType.value)
  if (licenceType.value === 1) {
    await exportLicenceCompanyApi(params)
  } else {
    await exportLicencePersonalApi(params)
  }
}

/* ---------------- 附件弹窗 ---------------- */
const attachVisible = ref(false)
const currentLicence = ref<LicenceInfoItem | null>(null)

function handleShowAttach(row: LicenceInfoItem) {
  currentLicence.value = row
  attachVisible.value = true
}

onMounted(() => {
  void loadCateTree()
  void getLicencePage()
})
</script>

<template>
  <div class="licence-manage-search-view">
    <div class="search-layout">
      <div class="tree-column">
        <div class="type-switch">
          <el-radio-group :model-value="licenceType" @change="handleTypeChange">
            <el-radio-button :value="1">公司证照</el-radio-button>
            <el-radio-button :value="2">个人证照</el-radio-button>
          </el-radio-group>
        </div>
        <LicenceCateTreePanel
          v-model:keyword="keyword"
          :nodes="treeNodes"
          caption="证照类型"
          @node-click="handleTreeNodeClick"
          @search="handleSearch"
        >
          <template #header-extra>
            <el-button
              v-if="licenceType == 2"
              size="small"
              type="success"
              @click="handleSwitchView"
            >
              切换视图
            </el-button>
          </template>
        </LicenceCateTreePanel>
      </div>

      <div class="content-column">
        <div class="card search-bar">
          <el-form inline @submit.prevent>
            <el-form-item v-if="licenceType == 2" label="姓名：">
              <el-input
                v-if="isHolderViewType"
                v-model="personLicenceParams.ownerName"
                placeholder=""
                clearable
                @keyup.enter="handleSearch"
              />
              <el-input
                v-else
                v-model="param.ownerName"
                placeholder=""
                clearable
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item v-if="licenceType == 2 && !isHolderViewType" label="专业名词：">
              <el-input
                v-model="param.professionalName"
                placeholder=""
                clearable
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleSearch">查询</el-button>
              <el-button v-if="!isHolderViewType" type="warning" @click="handleReset"
                >重置</el-button
              >
            </el-form-item>
          </el-form>
        </div>

        <div class="card result-card">
          <div class="result-toolbar">
            <el-button
              v-if="licenceType == 2 && !isHolderViewType"
              type="info"
              @click="handleToggleDetails"
            >
              {{ isShowDetails ? '隐藏详细信息' : '显示详细信息' }}
            </el-button>
            <el-button type="success" class="export-btn" @click="handleExport">导出</el-button>
          </div>

          <!-- 持有人视图（只读：无增删改与附件上传/删除，旧 Search.vue:106-199） -->
          <LicenceHolderCards
            v-if="showHolderView"
            readonly
            :holder-info="holderInfo"
            :licence-list="holderLicenceList ?? []"
            :holder-id-card="holderInfo.idCard"
            @attach-preview="preview"
            @attach-download="download"
          />

          <!-- 个人证照列表视图（旧 computedFields） -->
          <OaTable
            v-else-if="licenceType == 2"
            :list="licencePage.list"
            :total="licencePage.total"
            :loading="loading"
            :page-no="param.pageNo"
            :page-size="param.pageSize"
            row-key="licenceId"
            @pagination-change="handlePaginationChange"
          >
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column
              v-for="field in personalListFields"
              :key="field.key"
              :prop="field.key"
              :label="field.label"
              min-width="110"
              show-overflow-tooltip
            >
              <template v-if="field.key === 'isLend'" #default="{ row }">
                <span>{{ row.isLend == 1 ? '已借出' : '未借出' }}</span>
              </template>
              <template
                v-else-if="field.key === 'issuing' || field.key === 'yearlyInspection'"
                #default="{ row }"
              >
                <span class="table-date">{{ formatDateText(row[field.key]) }}</span>
              </template>
              <template v-else-if="field.key === 'attach'" #default="{ row }">
                <el-button size="small" type="success" @click="handleShowAttach(row)"
                  >附件</el-button
                >
              </template>
            </el-table-column>
          </OaTable>

          <!-- 公司证照列表（旧 fieldsCompany） -->
          <OaTable
            v-else
            :list="licencePage.list"
            :total="licencePage.total"
            :loading="loading"
            :page-no="param.pageNo"
            :page-size="param.pageSize"
            row-key="licenceId"
            @pagination-change="handlePaginationChange"
          >
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column
              v-for="field in LICENCE_SEARCH_COMPANY_FIELDS"
              :key="field.key"
              :prop="field.key"
              :label="field.label"
              min-width="110"
              show-overflow-tooltip
            >
              <template v-if="field.key === 'isLend'" #default="{ row }">
                <span>{{ row.isLend == 1 ? '已借出' : '未借出' }}</span>
              </template>
              <template
                v-else-if="field.key === 'issuing' || field.key === 'yearlyInspection'"
                #default="{ row }"
              >
                <span class="table-date">{{ formatDateText(row[field.key]) }}</span>
              </template>
              <template v-else-if="field.key === 'attach'" #default="{ row }">
                <el-button size="small" type="success" @click="handleShowAttach(row)"
                  >附件</el-button
                >
              </template>
            </el-table-column>
          </OaTable>
        </div>
      </div>
    </div>

    <LicenceHolderSelectDialog
      v-model="holderDialogVisible"
      v-model:selected-index="selectedHolderIndex"
      :holders="candidateHolders"
      @confirm="confirmHolderSelect"
    />

    <LicenceAttachDialog
      v-model="attachVisible"
      readonly
      :licence="currentLicence"
      :licence-type="licenceType"
      @preview="preview"
      @download="download"
    />
  </div>
</template>

<style scoped lang="scss">
.search-layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 16px;
  align-items: start;

  @media (max-width: 992px) {
    grid-template-columns: 1fr;
  }
}

.type-switch {
  margin-bottom: 16px;
}

.result-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.result-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.search-bar {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
  margin-bottom: 16px;
}
</style>
