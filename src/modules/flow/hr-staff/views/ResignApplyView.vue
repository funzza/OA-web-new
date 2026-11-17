<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    v-model:show-back-dialog="actionController.backDirectVisible.value"
    v-model:show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    v-model:show-rela-proc-dialog="actionController.relaProcVisible.value"
    title="离职申请"
    eyebrow="HUMAN RESOURCES"
    :state="flowState"
    :actions="shellActions"
    :sections="sections"
    :wf-inst-id="form.wfInstId"
    :wf-id="form.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="route.query.taskId as string"
    :submitting="actionController.submitting.value"
    @confirm-deal-man="actionController.handleStaffConfirmed"
    @cancel-deal-man="actionController.handleStaffCancelled"
    @save="handleSave"
    @submit="handleSubmit"
    @finish-proc="handleFinishProcOrHandover"
    @back-direct="handleBackDirect"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 旧第 4 个页签「交接表」入口（旧 :13），新框架以表单区内区块呈现 -->
    <template #action-extra>
      <el-button size="small" class="btn-handover-summary" @click="showHandoverSummary">
        交接汇总
      </el-button>
    </template>

    <!-- 区块：离职申请单主体 -->
    <FlowSection
      id="section-base"
      :number="sectionNumberOf('section-base')"
      title="离职申请单"
      subtitle="发起人离职信息、离职类型与离职原因"
    >
      <FlowFieldGrid
        :fields="baseFields"
        :model-value="form"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ form.wfTitle || defWfTitle }}</span>
        </template>

        <template #field-project>
          <div class="project-cell">
            <el-input
              :model-value="form.projectName"
              readonly
              class="project-input"
              placeholder="如与项目相关请选择相应项目"
              @click="doSelectProject"
            />
            <el-button
              v-if="String(form.projectId ?? '') !== ''"
              link
              type="primary"
              @click="clearProject"
            >
              清空
            </el-button>
          </div>
        </template>
        <template #field-project-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>

        <template #field-hireDate>
          <el-date-picker
            v-model="form.hireDate"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="入职日期"
            style="width: 100%"
          />
        </template>

        <template #field-expectedDepartureTime>
          <el-date-picker
            v-model="form.expectedDepartureTime"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="预计离职日期"
            style="width: 100%"
          />
        </template>

        <template #field-dimissionType>
          <el-radio-group v-model="form.dimissionTypeName">
            <el-radio v-for="item in dimissionTypeOptions" :key="item.value" :value="item.value">
              {{ item.label }}
            </el-radio>
          </el-radio-group>
        </template>
        <template #field-dimissionType-readonly>
          <span>{{ form.dimissionTypeName || '—' }}</span>
        </template>

        <template #field-haveCertificate>
          <div class="certificate-cell">
            <el-select v-model="form.haveCertificate" placeholder="请选择" style="width: 150px">
              <el-option label="请选择" value="" />
              <el-option label="是" value="1" />
              <el-option label="否" value="0" />
            </el-select>
            <el-button size="small" :disabled="form.haveCertificate === '0'" @click="addLicence">
              选择证照
            </el-button>
          </div>
        </template>
        <template #field-haveCertificate-readonly>
          <span>{{ form.haveCertificateName || '—' }}</span>
        </template>
      </FlowFieldGrid>

      <!-- 旧 :137-144：「其它」离职类型补填（旧代码该输入框在任何状态均可编辑，此处按框架口径仅编辑态可改） -->
      <div v-if="isOtherDimissionType(form.dimissionTypeName)" class="other-type-row">
        <label class="field-label">离职类型</label>
        <el-input
          v-model="form.dimissionTypeName"
          :readonly="!isFormEdit"
          placeholder="请填写具体的离职类型"
        />
      </div>
    </FlowSection>

    <!-- 区块：在公司注册的证照信息（旧 :178-195） -->
    <FlowSection
      v-if="licences.length > 0"
      id="section-licences"
      :number="sectionNumberOf('section-licences')"
      title="在公司注册的证照信息"
      subtitle="发起人在公司注册的证照清单"
    >
      <ResignLicenceTable
        :licences="licences"
        :is-form-edit="isFormEdit"
        @delete="onDeleteLicence"
        @expiration-change="onLicenceExpirationChange"
      />
    </FlowSection>

    <!-- 区块：《离职申请表》附件（旧 :157-175） -->
    <FlowSection
      id="section-attach"
      :number="sectionNumberOf('section-attach')"
      title="离职申请表"
      subtitle="请上传《离职申请表》附件"
    >
      <ResignAttachUpload
        :model-value="attach"
        :readonly="!isFormEdit"
        @update:model-value="onAttachChange"
      />
    </FlowSection>

    <!-- 区块：交接汇总（旧第 4 页签，:239-417） -->
    <FlowSection
      v-if="handoverSummaryVisible"
      id="section-handover"
      :number="sectionNumberOf('section-handover')"
      title="交接汇总"
      subtitle="各部门交接结果（只读）"
    >
      <HandoverSummarySection :forms="exchangeForms" />
    </FlowSection>

    <template #instructions>
      <ol class="resign-instructions">
        <li>试用期员工应提前7天、正式员工应提前30天，提出离职申请；</li>
        <li>申请当日，请到人资部领取纸质《离职申请表》，填写后，以附件形式上传；</li>
        <li>离职申请审批通过后，请按流程至各部门进行工作交接；</li>
        <li>交接工作完成后，请到人资部填写《离职声明》、领取离职证明后方可离岗。</li>
      </ol>
    </template>
  </FlowShell>

  <!-- 证照选择弹窗 -->
  <ResignLicenceSelectDialog
    v-model:visible="licenceSelectVisible"
    :licences="licences"
    @confirm="onLicenceSelectConfirm"
    @cancel="licenceSelectVisible = false"
  />

  <!-- 关联项目选择弹窗（共享地基） -->
  <ProjectSelectDialog
    v-model:visible="projectSelectVisible"
    :project-id="form.projectId ?? undefined"
    @confirm="onProjectConfirm"
    @cancel="onProjectCancel"
  />

  <!-- 6 个审批环节交接弹窗 -->
  <CertExchangeDialog
    v-model:visible="certExchangeVisible"
    :title="HANDOVER_TACHE_MAP.CertExchange.dialogTitle"
    :form="exchangeForms.certExchangeForm"
    @change="(key, value) => onExchangeFieldChange('certExchangeForm', key, value)"
    @confirm="confirmHandover('certExchangeForm')"
    @cancel="certExchangeVisible = false"
  />
  <CertFeeExchangeDialog
    v-model:visible="certFeeExchangeVisible"
    :title="HANDOVER_TACHE_MAP.CertFeeExchange.dialogTitle"
    :form="exchangeForms.certFeeExchangeForm"
    :cert-form="exchangeForms.certExchangeForm"
    @change="(key, value) => onExchangeFieldChange('certFeeExchangeForm', key, value)"
    @confirm="confirmHandover('certFeeExchangeForm')"
    @cancel="certFeeExchangeVisible = false"
  />
  <DeptExchangeDialog
    v-model:visible="deptExchangeVisible"
    :title="HANDOVER_TACHE_MAP.DeptExchange.dialogTitle"
    :form="exchangeForms.deptExchangeForm"
    @change="(key, value) => onExchangeFieldChange('deptExchangeForm', key, value)"
    @confirm="confirmHandover('deptExchangeForm')"
    @cancel="deptExchangeVisible = false"
  />
  <AdminExchangeDialog
    v-model:visible="adminExchangeVisible"
    :title="HANDOVER_TACHE_MAP.AdminExchange.dialogTitle"
    :form="exchangeForms.adminExchangeForm"
    @change="(key, value) => onExchangeFieldChange('adminExchangeForm', key, value)"
    @confirm="confirmHandover('adminExchangeForm')"
    @cancel="adminExchangeVisible = false"
  />
  <FinanceExchangeDialog
    v-model:visible="financeExchangeVisible"
    :title="HANDOVER_TACHE_MAP.FinanceExchange.dialogTitle"
    :form="exchangeForms.financeExchangeForm"
    @change="(key, value) => onExchangeFieldChange('financeExchangeForm', key, value)"
    @confirm="confirmHandover('financeExchangeForm')"
    @cancel="financeExchangeVisible = false"
  />
  <HrExchangeDialog
    v-model:visible="hrExchangeVisible"
    :title="HANDOVER_TACHE_MAP.HRExchange.dialogTitle"
    :form="exchangeForms.hrExchangeForm"
    @change="(key, value) => onExchangeFieldChange('hrExchangeForm', key, value)"
    @confirm="confirmHandover('hrExchangeForm')"
    @cancel="hrExchangeVisible = false"
  />
</template>

<script setup lang="ts">
/**
 * 离职申请流程视图（/flow/resignApply）
 * 对照旧前端 ResignApply.vue（1700 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 拆分：视图仅做布局与接线；状态 / 联动 / 校验 / 载荷在 useResignApplyForm 与 resignPure；
 * 6 个交接弹窗、证照表格、证照选择、附件上传、交接汇总各自独立子组件（单文件 ≤ 400 行）
 */

import { computed } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import CertExchangeDialog from '../components/resign/CertExchangeDialog.vue'
import CertFeeExchangeDialog from '../components/resign/CertFeeExchangeDialog.vue'
import DeptExchangeDialog from '../components/resign/DeptExchangeDialog.vue'
import AdminExchangeDialog from '../components/resign/AdminExchangeDialog.vue'
import FinanceExchangeDialog from '../components/resign/FinanceExchangeDialog.vue'
import HrExchangeDialog from '../components/resign/HrExchangeDialog.vue'
import ResignLicenceTable from '../components/resign/ResignLicenceTable.vue'
import ResignLicenceSelectDialog from '../components/resign/ResignLicenceSelectDialog.vue'
import ResignAttachUpload from '../components/resign/ResignAttachUpload.vue'
import HandoverSummarySection from '../components/resign/HandoverSummarySection.vue'
import { HANDOVER_TACHE_MAP, isOtherDimissionType } from '../composables/resignPure'
import { useResignApplyForm } from '../composables/useResignApplyForm'
import { HR_STAFF_DIMISSION_TYPE_OPTIONS } from '../types'

const {
  form,
  defWfTitle,
  attach,
  licences,
  exchangeForms,
  sections,
  isFormEdit,
  showCertificateRow,
  handoverSummaryVisible,
  licenceSelectVisible,
  projectSelectVisible,
  certExchangeVisible,
  certFeeExchangeVisible,
  deptExchangeVisible,
  adminExchangeVisible,
  financeExchangeVisible,
  hrExchangeVisible,
  route,
  opinion,
  switchType,
  flowState,
  actionController,
  shellActions,
  handleSave,
  handleSubmit,
  handleFinishProcOrHandover,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint,
  confirmHandover,
  onExchangeFieldChange,
  showHandoverSummary,
  addLicence,
  onLicenceSelectConfirm,
  onDeleteLicence,
  onLicenceExpirationChange,
  onAttachChange,
  doSelectProject,
  onProjectConfirm,
  onProjectCancel,
  clearProject
} = useResignApplyForm()

const dimissionTypeOptions = HR_STAFF_DIMISSION_TYPE_OPTIONS

const baseFields = computed<FlowFieldSchema[]>(() => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
    { key: 'applyManName', label: '申请人', readonly: true },
    { key: 'applyDate', label: '申请日期', readonly: true },
    { key: 'orgName', label: '所在部门', readonly: true },
    { key: 'stationName', label: '所在岗位', readonly: true }
  ]
  // 旧 :78-90：编辑态或已关联项目时展示关联项目行
  if (isFormEdit.value || String(form.projectId ?? '') !== '') {
    fields.push({
      key: 'projectName',
      label: '关联项目',
      span: 2,
      slotName: 'field-project',
      readonly: !isFormEdit.value
    })
  }
  fields.push(
    { key: 'hireDate', label: '入职日期', required: true, slotName: 'field-hireDate' },
    {
      key: 'expectedDepartureTime',
      label: '预计离职日期',
      required: true,
      slotName: 'field-expectedDepartureTime'
    },
    { key: 'dimissionTypeName', label: '离职类型', required: true, slotName: 'field-dimissionType' }
  )
  // 旧 :120-132：归档态与审批办理态隐藏「是否有证书在公司注册」
  if (showCertificateRow.value) {
    fields.push({
      key: 'haveCertificate',
      label: '是否有证书在公司注册',
      required: true,
      slotName: 'field-haveCertificate'
    })
  }
  fields.push({
    key: 'cause',
    label: '离职原因',
    type: 'textarea',
    span: 2,
    rows: 3,
    required: true,
    placeholder: '请输入离职原因..'
  })
  return fields
})

function sectionNumberOf(id: string): string {
  const index = sections.value.findIndex((item) => item.id === id)
  return String(index + 1).padStart(2, '0')
}

function onFieldChange(key: string, value: unknown) {
  if (key in form) {
    Reflect.set(form, key, value)
  }
}
</script>

<style scoped lang="scss">
.project-cell {
  display: flex;
  align-items: center;
  gap: 8px;

  .project-input {
    flex: 1;
    min-width: 0;

    :deep(.el-input__wrapper) {
      cursor: pointer;
    }
  }
}

.certificate-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.other-type-row {
  margin-top: 14px;

  .field-label {
    display: block;
    font-size: var(--font-size-small);
    color: var(--muted);
    margin-bottom: 6px;
  }
}

.btn-handover-summary {
  margin-left: 8px;
}

.resign-instructions {
  margin: 0;
  padding-left: 20px;
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.8;
}
</style>
