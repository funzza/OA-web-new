<script setup lang="ts">
/**
 * 证照信息维护（T-0028，/licencemanage/maintain）
 * 对照旧前端：src/views/licenceManage/Maintain.vue:1-1630
 * 拆分说明（LI-103）：旧 1630 行单文件拆分为本视图（模板装配）+
 * composables/useLicenceMaintain.ts（状态与动作）+ 类别树面板 + 持证人视图卡片 +
 * 录入/编辑弹窗 + 证照编辑弹窗 + 附件弹窗 + 持证人选择弹窗；
 * 旧 vue-datepicker-local 统一替换为 el-date-picker（值格式与旧 payload 逐字对齐）。
 * 状态与动作全部来自 useLicenceMaintain，本文件不含业务逻辑。
 */
import { onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { LICENCE_MAINTAIN_COMPANY_FIELDS } from '../types'
import { useLicenceMaintain } from '../composables/useLicenceMaintain'
import { useLicenceFileActions } from '../composables/useLicenceFileActions'
import { formatDateText } from '../composables/licencePure'
import LicenceCateTreePanel from '../components/LicenceCateTreePanel.vue'
import LicenceHolderCards from '../components/LicenceHolderCards.vue'
import LicenceHolderSelectDialog from '../components/LicenceHolderSelectDialog.vue'
import LicenceManEditDialog from '../components/LicenceManEditDialog.vue'
import LicenceEditLicenceDialog from '../components/LicenceEditLicenceDialog.vue'
import LicenceAttachDialog from '../components/LicenceAttachDialog.vue'

/** 过滤掉首项 { key: 'licenceId', label: '勾选' } 占位列（修复 P0-4） */
const companyTableFields = LICENCE_MAINTAIN_COMPANY_FIELDS.slice(1)

/** 常规列最小宽度微调（P2-4：防止 1680 宽屏下备注表头紧邻固定操作列被半切） */
const MAINTAIN_COL_MIN_WIDTH: Record<string, number> = {
  gender: 70,
  isLend: 86,
  dayFee: 98,
  issuing: 105,
  yearlyInspection: 105,
  remark: 88,
  warningDays: 116,
  idCard: 165
}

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
  selectedLicenceIds,
  personLicenceParams,
  holderInfo,
  holderLicenceList,
  candidateHolders,
  selectedHolderIndex,
  holderDialogVisible,
  holderInfoEdit,
  companyList,
  bindCompany,
  manEditDialogVisible,
  manEditShowAdd,
  manEditForm,
  attachVisible,
  currentLicence,
  editLicenceDialogVisible,
  editLicenceRow,
  init,
  handleTypeChange,
  handleTreeNodeClick,
  handleSearch,
  reloadData,
  handlePaginationChange,
  handleSwitchView,
  handleToggleDetails,
  handleSelectionChange,
  handleAdd,
  handleEdit,
  handleManEditOk,
  handleDelete,
  handleShowAttach,
  handleAttachSaved,
  handleCertificateEdit,
  handleHolderAddLicence,
  handleEditLicenceSaved,
  handleEditHolder,
  handleCancelHolder,
  handleSaveHolder,
  handleCertificateDelete,
  handleAttachDelete,
  confirmHolderSelect
} = useLicenceMaintain()
const { preview, download } = useLicenceFileActions()

onMounted(init)
</script>

<template>
  <div class="licence-manage-maintain-view">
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
            <el-form-item v-if="licenceType == 1" label="证书编号/名称：">
              <el-input
                v-model="param.keyword"
                placeholder=""
                clearable
                @keyup.enter="handleSearch"
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" @click="handleSearch">查询</el-button>
              <el-button v-if="licenceType == 1 || !isHolderViewType" @click="reloadData"
                >重置</el-button
              >
            </el-form-item>
          </el-form>
        </div>

        <div class="card result-card">
          <div class="result-toolbar">
            <div class="toolbar-left">
              <el-button type="primary" @click="handleAdd">添加</el-button>
              <el-button
                v-if="licenceType == 1 || !isHolderViewType"
                type="danger"
                :disabled="selectedLicenceIds.length === 0"
                @click="handleDelete(0)"
              >
                批量删除
              </el-button>
            </div>
            <el-button
              v-if="licenceType == 2 && !isHolderViewType"
              type="info"
              @click="handleToggleDetails"
            >
              {{ isShowDetails ? '隐藏详细信息' : '显示详细信息' }}
            </el-button>
          </div>

          <!-- 持有人视图 -->
          <LicenceHolderCards
            v-if="showHolderView"
            v-model:bind-company="bindCompany"
            :holder-info="holderInfo"
            :licence-list="Array.isArray(holderLicenceList) ? holderLicenceList : []"
            :holder-info-edit="holderInfoEdit"
            :company-list="companyList"
            :holder-id-card="holderInfo.idCard"
            @edit-holder="handleEditHolder"
            @cancel-holder="handleCancelHolder"
            @save-holder="handleSaveHolder"
            @add-licence="handleHolderAddLicence"
            @certificate-upload="handleShowAttach"
            @certificate-edit="handleCertificateEdit"
            @certificate-delete="handleCertificateDelete"
            @attach-preview="preview"
            @attach-download="download"
            @attach-delete="handleAttachDelete"
          />

          <!-- 个人证照列表 -->
          <OaTable
            v-else-if="licenceType == 2"
            :list="licencePage.list"
            :total="licencePage.total"
            :loading="loading"
            :page-no="param.pageNo"
            :page-size="param.pageSize"
            row-key="licenceId"
            @pagination-change="handlePaginationChange"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="45" />
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column
              v-for="field in personalListFields"
              :key="field.key"
              :prop="field.key"
              :label="field.label"
              :fixed="field.key === 'oprate' ? 'right' : false"
              :width="field.key === 'oprate' ? 148 : undefined"
              :min-width="
                field.key === 'oprate' ? undefined : (MAINTAIN_COL_MIN_WIDTH[field.key] ?? 108)
              "
              :align="field.key === 'oprate' ? 'center' : undefined"
              :show-overflow-tooltip="field.key !== 'oprate' && !field.sensitiveType"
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
              <template v-else-if="field.key === 'oprate'" #default="{ row }">
                <div class="row-actions">
                  <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
                  <el-button link type="danger" @click="handleDelete(row.licenceId ?? '')"
                    >删除</el-button
                  >
                  <el-button link type="primary" @click="handleShowAttach(row)">附件</el-button>
                </div>
              </template>
            </el-table-column>
          </OaTable>

          <!-- 公司证照列表 -->
          <OaTable
            v-else
            :list="licencePage.list"
            :total="licencePage.total"
            :loading="loading"
            :page-no="param.pageNo"
            :page-size="param.pageSize"
            row-key="licenceId"
            @pagination-change="handlePaginationChange"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="45" />
            <el-table-column type="index" label="序号" width="60" align="center" />
            <el-table-column
              v-for="field in companyTableFields"
              :key="field.key"
              :prop="field.key"
              :label="field.label"
              :fixed="field.key === 'oprate' ? 'right' : false"
              :width="field.key === 'oprate' ? 148 : undefined"
              :min-width="
                field.key === 'oprate' ? undefined : (MAINTAIN_COL_MIN_WIDTH[field.key] ?? 108)
              "
              :align="field.key === 'oprate' ? 'center' : undefined"
              :show-overflow-tooltip="field.key !== 'oprate' && !field.sensitiveType"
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
              <template v-else-if="field.key === 'oprate'" #default="{ row }">
                <div class="row-actions">
                  <el-button link type="primary" @click="handleEdit(row)">修改</el-button>
                  <el-button link type="danger" @click="handleDelete(row.licenceId ?? '')"
                    >删除</el-button
                  >
                  <el-button link type="primary" @click="handleShowAttach(row)">附件</el-button>
                </div>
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

    <LicenceManEditDialog
      v-model="manEditDialogVisible"
      :licence-type="licenceType"
      :show-add="manEditShowAdd"
      :edit-form="manEditForm"
      @ok="handleManEditOk"
    />

    <LicenceEditLicenceDialog
      v-model="editLicenceDialogVisible"
      :licence="editLicenceRow"
      :holder-id-card="holderInfo.idCard"
      @saved="handleEditLicenceSaved"
    />

    <LicenceAttachDialog
      v-model="attachVisible"
      :licence="currentLicence"
      :licence-type="licenceType"
      @preview="preview"
      @download="download"
      @saved="handleAttachSaved"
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

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.search-bar {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
  margin-bottom: 16px;
}
</style>
