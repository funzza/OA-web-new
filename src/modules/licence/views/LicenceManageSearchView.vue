<script setup lang="ts">
/**
 * 证照查询（T-0028，/licencemanage/search）
 * 对照旧前端：src/views/licenceManage/Search.vue:1-939
 * 拆分说明（LI-103）：旧 939 行单文件拆分为本视图 + composables/useLicenceSearch.ts +
 * 类别树面板 + 持证人视图组件 + 附件弹窗 + 持证人选择弹窗；
 * 导出统一改 Blob 鉴权下载（LI-103，旧 outputLicences 直拼 URL token）。
 */
import { onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { LICENCE_SEARCH_COMPANY_FIELDS } from '../types'
import { formatDateText } from '../composables/licencePure'
import { useLicenceSearch } from '../composables/useLicenceSearch'
import { useLicenceFileActions } from '../composables/useLicenceFileActions'
import LicenceCateTreePanel from '../components/LicenceCateTreePanel.vue'
import LicenceHolderCards from '../components/LicenceHolderCards.vue'
import LicenceHolderSelectDialog from '../components/LicenceHolderSelectDialog.vue'
import LicenceAttachDialog from '../components/LicenceAttachDialog.vue'

const {
  licenceType,
  isHolderViewType,
  keyword,
  treeNodes,
  showHolderView,
  param,
  licencePage,
  loading,
  isShowDetails,
  personalListFields,
  personLicenceParams,
  holderInfo,
  holderLicenceList,
  candidateHolders,
  selectedHolderIndex,
  holderDialogVisible,
  attachVisible,
  currentLicence,
  init,
  handleTypeChange,
  handleTreeNodeClick,
  handleSearch,
  handleReset,
  handlePaginationChange,
  handleSwitchView,
  handleToggleDetails,
  handleExport,
  handleShowAttach,
  confirmHolderSelect
} = useLicenceSearch()
const { preview, download } = useLicenceFileActions()

function resolveLicenceColMinWidth(key: string, hasSensitive: boolean): number {
  if (hasSensitive) return 188
  const widths: Record<string, number> = {
    professionalName: 184,
    licenceNo: 184,
    cateByCompanyName: 168,
    cateName: 132,
    remark: 168,
    dayFee: 120,
    warningDays: 132,
    issuing: 124,
    yearlyInspection: 124,
    ssId: 140
  }
  return widths[key] ?? 112
}

onMounted(init)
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
            <el-button v-if="licenceType == 2" size="small" @click="handleSwitchView">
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
                placeholder="请输入持证人姓名"
                clearable
                class="licence-query-input"
                @keyup.enter="handleSearch"
              />
              <el-input
                v-else
                v-model="param.ownerName"
                placeholder="请输入持证人姓名"
                clearable
                class="licence-query-input"
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item v-if="licenceType == 2 && !isHolderViewType" label="专业名词：">
              <el-input
                v-model="param.professionalName"
                placeholder="请输入专业名词"
                clearable
                class="licence-query-input"
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item v-if="licenceType == 1" label="证书编号/名称：">
              <el-input
                v-model="param.keyword"
                placeholder="请输入证书编号或名称"
                clearable
                class="licence-query-input licence-query-input--wide"
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleSearch">查询</el-button>
              <el-button v-if="licenceType == 1 || !isHolderViewType" @click="handleReset"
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
            <el-button class="export-btn" @click="handleExport">导出</el-button>
          </div>

          <!-- 持有人视图（只读：无增删改与附件上传/删除，旧 Search.vue:106-199） -->
          <LicenceHolderCards
            v-if="showHolderView"
            readonly
            :holder-info="holderInfo"
            :licence-list="Array.isArray(holderLicenceList) ? holderLicenceList : []"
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
              :fixed="field.key === 'attach' ? 'right' : false"
              :width="field.key === 'attach' ? 100 : undefined"
              :min-width="
                field.key === 'attach'
                  ? undefined
                  : resolveLicenceColMinWidth(field.key, Boolean(field.sensitiveType))
              "
              :align="field.key === 'attach' ? 'center' : undefined"
              :show-overflow-tooltip="field.key !== 'attach' && !field.sensitiveType"
            >
              <template v-if="field.sensitiveType" #default="{ row }">
                <OaSensitiveText :value="row[field.key]" :type="field.sensitiveType" />
              </template>
              <template v-else-if="field.key === 'isLend'" #default="{ row }">
                <span>{{ row.isLend == 1 ? '已借出' : '未借出' }}</span>
              </template>
              <template
                v-else-if="field.key === 'issuing' || field.key === 'yearlyInspection'"
                #default="{ row }"
              >
                <span class="table-date">{{ formatDateText(row[field.key]) }}</span>
              </template>
              <template v-else-if="field.key === 'attach'" #default="{ row }">
                <el-button link type="primary" @click="handleShowAttach(row)">附件</el-button>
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
              :fixed="field.key === 'attach' ? 'right' : false"
              :width="field.key === 'attach' ? 100 : undefined"
              :min-width="
                field.key === 'attach'
                  ? undefined
                  : resolveLicenceColMinWidth(field.key, Boolean(field.sensitiveType))
              "
              :align="field.key === 'attach' ? 'center' : undefined"
              :show-overflow-tooltip="field.key !== 'attach' && !field.sensitiveType"
            >
              <template v-if="field.sensitiveType" #default="{ row }">
                <OaSensitiveText :value="row[field.key]" :type="field.sensitiveType" />
              </template>
              <template v-else-if="field.key === 'isLend'" #default="{ row }">
                <span>{{ row.isLend == 1 ? '已借出' : '未借出' }}</span>
              </template>
              <template
                v-else-if="field.key === 'issuing' || field.key === 'yearlyInspection'"
                #default="{ row }"
              >
                <span class="table-date">{{ formatDateText(row[field.key]) }}</span>
              </template>
              <template v-else-if="field.key === 'attach'" #default="{ row }">
                <el-button link type="primary" @click="handleShowAttach(row)">附件</el-button>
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

.content-column {
  min-width: 0;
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

.licence-query-input {
  width: 200px;
}

.licence-query-input--wide {
  width: 240px;
}
</style>
