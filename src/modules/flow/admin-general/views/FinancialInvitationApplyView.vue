<script setup lang="ts">
/**
 * 请款单申请流程视图组件（任务卡 T-0050 · 分片 C）
 * 对照旧前端：FinancialInvitationApply.vue（1067 行，基准 commit
 * 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份定义驱动 6 状态多态；附件分区拆至 FinPayAttachSections.vue，
 * 死字段 jbName（旧 :178-184 模板被注释）与 depositType 仅保留表单键与载荷键、不做 UI。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@element-plus/icons-vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import FinPayAttachSections from './FinPayAttachSections.vue'
import ProjectSelectDialog from '../components/ProjectSelectDialog.vue'
import { assignFormField, formatWfTitleDisplay } from '../utils/adminGeneralPure'
import {
  DEPOSIT_DISPLAY_PLACEHOLDER,
  ZZ_INFO_PLACEHOLDER,
  useFinancialInvitationForm
} from '../composables/useFinancialInvitationForm'

const route = useRoute()

const {
  form,
  attachFiles,
  attachTypes,
  contantList,
  contantIsArray,
  flowTitle,
  showProjectDialog,
  opinion,
  switchType,
  sections,
  sectionStatus,
  projectPendingCount,
  transferPendingCount,
  saveHint,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  openProjectDialog,
  handleProjectConfirm,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useFinancialInvitationForm()

const displayWfTitle = computed(() => formatWfTitleDisplay(form.wfTitle))

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, span: 2, slotName: 'field-projectName' },
  {
    key: 'depositDisplay',
    label: '申请金额(元)',
    type: 'number',
    required: true,
    placeholder: DEPOSIT_DISPLAY_PLACEHOLDER
  },
  { key: 'transferAmount', label: '累计付款金额(万元)', type: 'number', required: true }
])

const transferFields = computed<FlowFieldSchema[]>(() => [
  { key: 'orgname', label: '转出账号名称', span: 2 },
  { key: 'outName', label: '账户名称', maxlength: 30 },
  { key: 'outAccount', label: '账号', maxlength: 30, sensitiveType: 'bankCard' },
  {
    key: 'outBank',
    label: '转出开户行',
    type: 'textarea',
    rows: 1,
    maxlength: 50,
    required: true
  },
  {
    key: 'zzinfo',
    label: '转账信息',
    type: 'textarea',
    rows: 1,
    span: 2,
    placeholder: ZZ_INFO_PLACEHOLDER
  },
  { key: 'zzremark', label: '转账备注', type: 'textarea', rows: 1 },
  { key: 'contant', label: '合同备案', span: 2, slotName: 'field-contant' },
  { key: 'depositDesc', label: '发票开具情况', type: 'textarea', rows: 1 },
  { key: 'remark', label: '备注', type: 'textarea', rows: 1 }
])

/**
 * 合同备案多选桥接（复刻旧 b-form-checkbox 类型相关语义，旧 :168）
 * 经 el-checkbox-group 数组驱动：contantIsArray 为 true（详情回填数组）时多选，
 * 赋数组；为 false（新建态字符串 ''）时单选——勾选另一项即由桥接 getter 重新派生
 * 取消前一项，只保留最后勾选项为字符串，无勾选为 ''（与旧空值载荷一致）
 */
const contantModel = computed<string[]>({
  get: () => {
    const val = form.contant
    if (Array.isArray(val)) return val
    if (val === '' || val === null || val === undefined) return []
    return [String(val)]
  },
  set: (val) => {
    if (contantIsArray.value) {
      form.contant = val
    } else {
      form.contant = val.length > 0 ? val[val.length - 1] : ''
    }
  }
})

/** 合同备案只读回显（勾选项字典值名） */
const contantDisplay = computed(() =>
  contantModel.value
    .map(
      (key) =>
        contantList.value.find((item) => String(item.keyValue) === String(key))?.valueName || key
    )
    .join('、')
)

/**
 * FlowFieldGrid 内置控件单键原地写回（T-0053）
 * 保持同一 reactive form 实例引用不变；自定义插槽字段由插槽自行绑定，不经过本回调。
 * 严禁改回无参 v-model="form"（见 FlowFieldGrid.vue 组件契约注释）。
 */
function onFieldChange(key: string, value: unknown) {
  assignFormField(form, key, value)
}

defineExpose({ form })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    :title="flowTitle"
    eyebrow="ADMINISTRATION"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
    :section-status="sectionStatus"
    :save-hint="saveHint"
    :wf-inst-id="form.wfInstId"
    :wf-id="form.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="route.query.taskId as string"
    :submitting="actionController.submitting.value"
    :show-back-dialog="actionController.backDirectVisible.value"
    :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    :show-rela-proc-dialog="actionController.relaProcVisible.value"
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
    @update:show-rela-proc-dialog="(val) => (actionController.relaProcVisible.value = val)"
    @confirm-deal-man="actionController.handleStaffConfirmed"
    @cancel-deal-man="actionController.handleStaffCancelled"
    @save="handleSave"
    @submit="handleSubmit"
    @finish-proc="handleFinishProc"
    @back-direct="handleBackDirect"
    @recall="handleRecall"
    @cancel="handleCancel"
    @print="handlePrint"
  >
    <!-- 区块 01: 流程基础信息 -->
    <FlowSection
      id="section-base"
      number="01"
      title="流程基础信息"
      subtitle="流程标题、申请人与申请日期"
      :status="sectionStatus['section-base']"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <template #field-wfTitle-readonly>
          <span>{{ displayWfTitle }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 项目与金额信息 -->
    <FlowSection
      id="section-project"
      number="02"
      title="项目与金额信息"
      subtitle="关联项目与请款金额"
      :status="sectionStatus['section-project']"
      :status-text="projectPendingCount > 0 ? `待填 ${projectPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="projectFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 项目名称可编辑态：flex 组合选择控件，点击输入框或按钮均打开项目选单（W3-02 P1-7） -->
        <template #field-projectName>
          <div class="project-picker-row">
            <el-input
              :model-value="form.projectName"
              placeholder="点击选择项目"
              readonly
              class="project-picker-input"
              @click="openProjectDialog"
            >
              <template #suffix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
            <el-button type="primary" plain class="project-picker-btn" @click="openProjectDialog">
              <el-icon><Search /></el-icon>
              <span>选择项目</span>
            </el-button>
          </div>
        </template>
        <!-- 项目名称只读态 -->
        <template #field-projectName-readonly>
          <span>{{ form.projectName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 转出单位信息 -->
    <FlowSection
      id="section-transfer"
      number="03"
      title="转出单位信息"
      subtitle="转出账户与转账信息"
      :status="sectionStatus['section-transfer']"
      :status-text="transferPendingCount > 0 ? `待填 ${transferPendingCount} 项` : '已完成'"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="transferFields"
        :is-form-edit="isFormEdit"
        @change="onFieldChange"
      >
        <!-- 合同备案可编辑态：字典多选 -->
        <template #field-contant>
          <el-checkbox-group v-model="contantModel" class="contant-group">
            <el-checkbox v-for="item in contantList" :key="item.keyValue" :value="item.keyValue">
              {{ item.valueName }}
            </el-checkbox>
          </el-checkbox-group>
        </template>
        <!-- 合同备案只读态 -->
        <template #field-contant-readonly>
          <span>{{ contantDisplay || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="附件区域"
      subtitle="分类上传与查看请款附件"
      :status="sectionStatus['section-attach']"
    >
      <FinPayAttachSections
        v-model="attachFiles"
        :attach-types="attachTypes"
        :readonly="!isFormEdit"
      />
    </FlowSection>

    <!-- 侧栏填表说明（旧 :296-305 逐字） -->
    <template #instructions>
      <div class="finpay-instructions">
        <h4>填表说明：</h4>
        <ol>
          <li>
            分宜对接的财务核算小组人员-余敏、吉利对接的财务核算小组人员-廖子微、鄱阳对接的财务核算小组人员-邓莹、进贤对接的财务核算小组人员-巫清华;
          </li>
          <li>新增项目经理审批节点，故不需附小视频、签字照片等;</li>
          <li>自营项目管理费用支付请款单仅指工资、税款、备用金（业务招待费）的请款;</li>
          <li>自营项目支付请款单指工资、税款、备用金以外的请款;</li>
          <li>自营项目支付请款单，发起流程人员需手动选择财核算小组人员;</li>
          <li>自营项目管理费用支付请款单，核算小组人员需手动选择项目经理。</li>
        </ol>
      </div>
    </template>
  </FlowShell>

  <!-- 在建项目选择弹窗（旧 :328 project-modal flag=2，即 BuildModal 形态） -->
  <ProjectSelectDialog
    v-model:visible="showProjectDialog"
    :flag="2"
    @confirm="handleProjectConfirm"
    @cancel="showProjectDialog = false"
  />
</template>

<style scoped lang="scss">
.project-picker-row {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.project-picker-input {
  flex: 1;
  min-width: 0;
  cursor: pointer;

  :deep(.el-input__wrapper),
  :deep(.el-input__inner) {
    cursor: pointer;
  }
}

.project-picker-btn {
  flex: none;
}

.contant-group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
  line-height: 28px;
}

.finpay-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-base);
    color: var(--text);
    font-weight: 600;
  }

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
