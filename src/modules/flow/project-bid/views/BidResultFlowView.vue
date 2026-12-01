<script setup lang="ts">
/**
 * 公司中标结果反馈流程视图（/flow/result，skipMenuAuth）
 * 附件六分类（attachType 1-6）；LI-018：不引入 xlsx 死依赖，仅保留附件 accept 文案口径。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import BidOpenStaffPickerDialog from '../components/bid-detection/BidOpenStaffPickerDialog.vue'
import BidUrlLink from '../components/bid-detection/BidUrlLink.vue'
import CategorizedAttachGroups from '../components/bid-detection/CategorizedAttachGroups.vue'
import BidProjectSelectModal from '../components/shared/BidProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import BidSelectTrigger from '../components/bail-guarantee/BidSelectTrigger.vue'
import { formatDateText } from '../utils/projectBidPure'
import {
  BID_RESULT_ATTACH_GROUPS,
  BID_RESULT_BASE_FIELDS,
  BID_RESULT_BID_FIELDS,
  BID_RESULT_DEPOSIT_FIELDS,
  BID_RESULT_NOTICE_FIELDS,
  BID_RESULT_SECTIONS
} from '../utils/bidFlowSchemas'
import { useBidResultFlowForm } from '../composables/useBidResultFlowForm'
import { computeBidResultProgress, formatDisplayWfTitle } from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  wfBaseMsg,
  attachs,
  depositTypeList,
  projectName,
  showStaffModal,
  showProModal,
  branch,
  defWfTitle,
  wanAmount,
  canManageAttach,
  opinion,
  switchType,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleFormUpdate,
  handleProjectConfirm,
  handleStaffConfirm,
  handleIsBidedChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useBidResultFlowForm()

const attachGroups = BID_RESULT_ATTACH_GROUPS
const sections = BID_RESULT_SECTIONS
const baseFields = BID_RESULT_BASE_FIELDS
const bidFields = BID_RESULT_BID_FIELDS
const depositFields = BID_RESULT_DEPOSIT_FIELDS
const noticeFields = BID_RESULT_NOTICE_FIELDS

const progress = computed(() =>
  computeBidResultProgress({
    form,
    projectName: projectName.value,
    attachs: attachs.value,
    state: flowState.value
  })
)

defineExpose({ form, wfBaseMsg, attachs, projectName, handleIsBidedChange })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="公司中标结果反馈"
    eyebrow="投标管理 · 中标结果反馈"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
    :section-status="progress.sectionStatus"
    :save-hint="progress.saveHint"
    :wf-inst-id="form.wfInstId"
    :wf-id="wfBaseMsg.wfId"
    :proc-inst-id="route.query.procInstId as string"
    :task-id="route.query.taskId as string"
    :submitting="actionController.submitting.value"
    :show-back-dialog="actionController.backDirectVisible.value"
    :show-sel-deal-man-dialog="actionController.selDealManVisible.value"
    @update:show-back-dialog="(val) => (actionController.backDirectVisible.value = val)"
    @update:show-sel-deal-man-dialog="(val) => (actionController.selDealManVisible.value = val)"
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
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="baseFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-wfTitle-readonly>
          <span>{{ formatDisplayWfTitle(defWfTitle) }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 中标项目信息 -->
    <FlowSection
      id="section-bid"
      number="02"
      title="中标项目信息"
      subtitle="中标项目、价格与下浮率"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="bidFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <!-- 项目名称：编辑态点击选单，只读态文本 -->
        <template #field-projectName>
          <BidSelectTrigger
            :model-value="projectName"
            placeholder="点击选择项目"
            button-text="选择项目"
            @pick="showProModal = true"
          />
        </template>
        <template #field-projectName-readonly>
          <span>{{ projectName || '—' }}</span>
        </template>
        <!-- 是否为本公司中标：选中“是”回填本单位名称 -->
        <template #field-isBided>
          <el-select
            :model-value="form.isBided"
            placeholder="请选择..."
            class="oa-w-full"
            @update:model-value="handleIsBidedChange"
          >
            <el-option label="是" value="1" />
            <el-option label="否" value="0" />
          </el-select>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 开标与保证金信息 -->
    <FlowSection
      id="section-deposit"
      number="03"
      title="开标与保证金信息"
      subtitle="开标人员、保证金返还信息"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="depositFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-bidOpenManName>
          <BidSelectTrigger
            :model-value="form.bidOpenManName"
            placeholder="点击选择开标人员"
            button-text="选择人员"
            @pick="showStaffModal = true"
          />
        </template>
        <template #field-finalOpenDate>
          <el-date-picker
            v-model="form.finalOpenDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择最终开标时间"
            class="oa-w-full"
          />
        </template>
        <template #field-finalOpenDate-readonly>
          <span>{{ formatDateText(form.finalOpenDate) || '—' }}</span>
        </template>
        <!-- 保证金类型：字典下拉（init 时加载 depositType 字典） -->
        <template #field-depositType>
          <el-select
            :model-value="form.depositType"
            placeholder="请选择..."
            class="oa-w-full"
            @update:model-value="(val) => (form.depositType = val === null ? '' : String(val))"
          >
            <el-option label="请选择" value="" />
            <el-option
              v-for="item in depositTypeList"
              :key="String(item.keyValue)"
              :label="String(item.valueName)"
              :value="String(item.keyValue)"
            />
          </el-select>
        </template>
        <template #field-backDate>
          <el-date-picker
            v-model="form.backDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择返还日期"
            class="oa-w-full"
          />
        </template>
        <template #field-backDate-readonly>
          <span>{{ formatDateText(form.backDate) || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 04: 公告链接与附件 -->
    <FlowSection
      id="section-attach"
      number="04"
      title="公告链接与附件"
      subtitle="中标公告链接与各类附件上传"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="noticeFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-noticeUrl>
          <el-input
            v-model="form.noticeUrl"
            placeholder="链接地址格式：http://www.simpleway.com.cn"
            clearable
          />
          <BidUrlLink :url="form.noticeUrl" title="点击访问中标公告链接地址" />
        </template>
        <template #field-noticeUrl-readonly>
          <span>{{ form.noticeUrl || '—' }}</span>
          <BidUrlLink :url="form.noticeUrl" title="点击访问中标公告链接地址" />
        </template>
      </FlowFieldGrid>

      <div class="attach-groups">
        <CategorizedAttachGroups
          v-model="attachs"
          :groups="attachGroups"
          :readonly="!canManageAttach"
        />
      </div>
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="bid-result-instructions">
        <ol>
          <li>项目名称通过选单回填，同时带出项目编号与控制价。</li>
          <li>中标下浮率与本公司下浮率由系统自动计算，不可编辑。</li>
          <li>
            中标公告与投标参与单位附件为必传项；本公司中标时还需上传招标文件、投标文件、清单文件与资格预审文件。
          </li>
          <li>金额单位均为万元，输入金额较大时请注意核对单位。</li>
        </ol>
      </div>
    </template>
  </FlowShell>

  <!-- 中标项目选单弹窗 -->
  <BidProjectSelectModal
    :visible="showProModal"
    @update:visible="(val) => (showProModal = val)"
    @confirm="handleProjectConfirm"
    @cancel="showProModal = false"
  />

  <!-- 开标人员选人弹窗 -->
  <BidOpenStaffPickerDialog
    :visible="showStaffModal"
    :branch="branch"
    @update:visible="(val) => (showStaffModal = val)"
    @confirm="handleStaffConfirm"
    @cancel="showStaffModal = false"
  />

  <!-- 万元单位金额五位数提示弹窗 -->
  <WanAmountTipDialog
    :visible="wanAmount.visible.value"
    unit="万元"
    @update:visible="(val) => (wanAmount.visible.value = val)"
    @confirm="wanAmount.confirm"
  />
</template>

<style scoped lang="scss">
.attach-groups {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 18px;
}

:deep(.oa-w-full.el-date-editor) {
  --el-date-editor-width: 100%;
}

.bid-result-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  ol {
    margin: 0;
    padding-left: 18px;

    li {
      margin-bottom: 4px;
    }
  }
}
</style>
