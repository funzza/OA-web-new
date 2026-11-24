<script setup lang="ts">
/**
 * 保证金支付申请流程视图组件
 * 对照旧前端 BailPayApply.vue（907 行，基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * 单份字段定义驱动 6 状态多态（D15），桌面端与手机 H5 自适应
 * 布局分区：流程基础信息 / 项目与投标保证金信息 / 转出账户信息 /
 *         保证金配比情况说明（branch==2）/ 转入账户信息 / 附件区域
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import BidProjectSelectModal from '../components/shared/BidProjectSelectModal.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import BidSelectTrigger from '../components/bail-guarantee/BidSelectTrigger.vue'
import type { FlowFieldSchema } from '@/flow/types'
import { formatDateText } from '../utils/projectBidPure'
import { useBailPayForm } from '../composables/useBailPayForm'
import { computeBailPayProgress, formatDisplayWfTitle } from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  attachs,
  opinion,
  switchType,
  depositTypeList,
  oldViewMode,
  sections,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  wanPrompt,
  resolvedWfTitle,
  showProjectModal,
  openProjectModal,
  handleProjectConfirm,
  mergeFormUpdate,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useBailPayForm()

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2 }
])

const bidFields = computed<FlowFieldSchema[]>(() => [
  { key: 'bidName', label: '项目名称', required: true, slotName: 'field-bidName' },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true },
  { key: 'openDate', label: '开标时间', readonly: true },
  {
    key: 'depositType',
    label: '保证金类型',
    required: true,
    slotName: 'field-depositType',
    displayKey: 'depositTypeName'
  },
  { key: 'deposit', label: '投标保证金(万元)', type: 'number', required: true },
  // 旧 :112：项目金额由选单回填，编辑态同样只读
  { key: 'bidAmount', label: '项目金额(万元)', type: 'number', readonly: true },
  {
    // 旧 :116-117：oldViewMode 切换 万元/元 标签
    key: 'transferAmount',
    label: oldViewMode.value ? '本项目转款合计(万元)' : '本项目转款合计(元)',
    type: 'number',
    required: true,
    placeholder: '请注意金额单位'
  },
  {
    key: 'endDate',
    label: '投标保证金到账截止日期',
    required: true,
    slotName: 'field-endDate'
  }
])

const outAccountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'outName', label: '转出账号名称', required: true, maxlength: 30 },
  { key: 'outAccount', label: '转出账号', required: true, maxlength: 30 },
  { key: 'outBank', label: '转出开户行', required: true, type: 'textarea', maxlength: 50 },
  // 旧 :162 备注无长度限制
  { key: 'remark', label: '转出汇款单备注', type: 'textarea', rows: 2 }
])

// 旧 :385-405：转入账户三项的 required 被注释，保持非必填
const inAccountFields = computed<FlowFieldSchema[]>(() => [
  { key: 'inName', label: '转入账户名称', maxlength: 30 },
  { key: 'inAccount', label: '转入账号', maxlength: 30 },
  { key: 'inBank', label: '转入开户行', maxlength: 30 }
])

const depositDescFields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'depositDesc',
    label: '保证金配比情况说明',
    type: 'textarea',
    span: 2,
    required: true,
    rows: 3,
    placeholder: '请描述各方保证金的配比关系及利息情况'
  }
])

/** 分节编号与显隐统一取自 composable 的 sections（branch==2 时插入保证金配比分节） */
const sectionNumbers = computed<{ [sectionId: string]: string }>(() => {
  const map: { [sectionId: string]: string } = {}
  sections.value.forEach((item) => {
    map[item.id] = item.number
  })
  return map
})
const showDepositDescSection = computed(() =>
  sections.value.some((item) => item.id === 'section-deposit-desc')
)

const progress = computed(() =>
  computeBailPayProgress({
    form,
    resolvedWfTitle: resolvedWfTitle.value,
    attachCount: attachs.value.length,
    showDepositDesc: showDepositDescSection.value,
    state: flowState.value
  })
)

defineExpose({ form, attachs })
</script>

<template>
  <div class="bail-pay-apply-view">
    <FlowShell
      v-model:opinion="opinion"
      v-model:switch-type="switchType"
      title="保证金支付申请"
      eyebrow="PROJECT DEPOSIT"
      :state="flowState"
      :actions="flowActions"
      :sections="sections"
      :section-status="progress.sectionStatus"
      :save-hint="progress.saveHint"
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
      <FlowSection id="section-base" number="01" title="流程基础信息" subtitle="流程标题">
        <FlowFieldGrid
          :model-value="form"
          :fields="baseFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        >
          <template #field-wfTitle-readonly>
            <span>{{ formatDisplayWfTitle(resolvedWfTitle) }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 02: 项目与投标保证金信息 -->
      <FlowSection
        id="section-bid"
        number="02"
        title="项目与投标保证金信息"
        subtitle="选择投标项目并填写保证金与到账截止日期"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="bidFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        >
          <!-- 项目名称：编辑态点击弹出投标项目选单（旧 doSelectProject/onProjectOk） -->
          <template #field-bidName>
            <BidSelectTrigger
              :model-value="form.bidName"
              placeholder="点击选择项目"
              button-text="选择项目"
              @pick="openProjectModal"
            />
          </template>
          <template #field-bidName-readonly>
            <span>{{ form.bidName || '—' }}</span>
          </template>

          <!-- 保证金类型：字典下拉（旧 depositTypeList） -->
          <template #field-depositType>
            <el-select
              v-model="form.depositType"
              placeholder="请选择保证金类型"
              clearable
              style="width: 100%"
            >
              <el-option
                v-for="item in depositTypeList"
                :key="String(item.keyValue)"
                :label="String(item.valueName)"
                :value="item.keyValue ?? ''"
              />
            </el-select>
          </template>

          <!-- 到账截止日期：编辑态 Date 绑定（旧 vue-datepicker-local），只读态格式化文本 -->
          <template #field-endDate>
            <el-date-picker
              v-model="form.endDate"
              type="date"
              placeholder="请选择到账截止日期"
              style="width: 100%"
            />
          </template>
          <template #field-endDate-readonly>
            <span>{{ form.endDate ? formatDateText(form.endDate) : '—' }}</span>
          </template>
        </FlowFieldGrid>
      </FlowSection>

      <!-- 区块 03: 转出账户信息 -->
      <FlowSection
        id="section-out-account"
        number="03"
        title="转出账户信息"
        subtitle="转出账户名称、账号与开户行"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="outAccountFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        />
      </FlowSection>

      <!-- 区块 04: 保证金配比情况说明（仅总公司 branch==2，旧 :165-171） -->
      <FlowSection
        v-if="showDepositDescSection"
        id="section-deposit-desc"
        :number="sectionNumbers['section-deposit-desc']"
        title="保证金配比情况说明"
        subtitle="描述各方保证金的配比关系及利息情况"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="depositDescFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        />
      </FlowSection>

      <!-- 区块 05: 转入账户信息 -->
      <FlowSection
        id="section-in-account"
        :number="sectionNumbers['section-in-account']"
        title="转入账户信息"
        subtitle="转入账户名称、账号与开户行"
      >
        <FlowFieldGrid
          :model-value="form"
          :fields="inAccountFields"
          :is-form-edit="isFormEdit"
          @update:model-value="mergeFormUpdate"
        />
      </FlowSection>

      <!-- 区块 06: 附件区域 -->
      <FlowSection
        id="section-attach"
        :number="sectionNumbers['section-attach']"
        title="附件区域"
        subtitle="汇款单等相关证明材料上传与查看"
      >
        <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />
      </FlowSection>
    </FlowShell>

    <!-- 投标项目选择弹窗（旧 ProjectModal，flag 参数旧代码已注释不参与请求） -->
    <BidProjectSelectModal
      v-model:visible="showProjectModal"
      @confirm="handleProjectConfirm"
      @cancel="showProjectModal = false"
    />

    <!-- 万元单位金额五位数提示弹窗（旧 :236-244 三处，按字段各自提示一次） -->
    <WanAmountTipDialog
      :visible="wanPrompt.visible.value"
      unit="万元"
      @update:visible="(val) => (wanPrompt.visible.value = val)"
      @confirm="wanPrompt.confirm"
    />
  </div>
</template>
