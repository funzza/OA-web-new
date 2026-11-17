<script setup lang="ts">
/**
 * 公司中标结果反馈流程视图（/flow/result，skipMenuAuth）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidResult.vue:62-394（表单单份定义驱动多态）
 * - :412-417（万元提示弹窗）、:419-426（项目选单/选人/回退/选处理人弹窗）
 * 附件六分类（旧 :224-393 attachType 1-6）；LI-018：不引入 xlsx 死依赖，
 * 仅保留附件 accept 文案口径（旧 :261,990-991）。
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
import { formatDateText } from '../utils/projectBidPure'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import type { AttachGroupItem } from '../components/bid-detection/CategorizedAttachGroups.vue'
import { useBidResultFlowForm } from '../composables/useBidResultFlowForm'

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

/** 附件分类配置（旧 BidResult.vue:224-393 六个上传框，含 accept 文案口径） */
const attachGroups: AttachGroupItem[] = [
  { attachType: 1, title: '中标公告', uploadTip: '支持图片、pdf、doc、xls 等格式' },
  { attachType: 6, title: '投标参与单位' },
  { attachType: 2, title: '招标文件' },
  { attachType: 3, title: '投标文件' },
  { attachType: 4, title: '清单文件' },
  { attachType: 5, title: '资格预审文件' }
]

/** 右侧填写导航分节 */
const sections: FlowSectionItem[] = [
  {
    id: 'section-base',
    number: '01',
    title: '流程基础信息',
    subtitle: '流程标题、申请人与申请日期'
  },
  { id: 'section-bid', number: '02', title: '中标项目信息', subtitle: '中标项目、价格与下浮率' },
  {
    id: 'section-deposit',
    number: '03',
    title: '开标与保证金信息',
    subtitle: '开标人员、保证金返还信息'
  },
  {
    id: 'section-attach',
    number: '04',
    title: '公告链接与附件',
    subtitle: '中标公告链接与各类附件上传'
  }
]

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'applyManName', label: '申请人', readonly: true },
  { key: 'applyDate', label: '申请日期', readonly: true }
])

const bidFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, span: 2, slotName: 'field-projectName' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  {
    key: 'isBided',
    label: '是否为本公司中标',
    required: true,
    slotName: 'field-isBided',
    displayKey: 'isBidedName'
  },
  { key: 'bidedOrg', label: '中标单位', required: true },
  { key: 'bidPrice', label: '中标价格（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'controlPrice', label: '控制价（万元）', type: 'number', readonly: true, unit: '万元' },
  { key: 'LowerRate', label: '中标下浮率', type: 'number', readonly: true },
  {
    key: 'companyBidPrice',
    label: '本公司投标报价（万元）',
    type: 'number',
    required: true,
    unit: '万元'
  },
  { key: 'companyLowerRate', label: '本公司下浮率', type: 'number', readonly: true }
])

const depositFields = computed<FlowFieldSchema[]>(() => [
  { key: 'bidOpenManName', label: '开标人员', slotName: 'field-bidOpenManName' },
  { key: 'finalOpenDate', label: '最终开标时间', required: true, slotName: 'field-finalOpenDate' },
  {
    key: 'depositType',
    label: '保证金类型',
    required: true,
    slotName: 'field-depositType',
    displayKey: 'depositTypeName'
  },
  { key: 'backAmount', label: '返还金额（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'backDate', label: '返还日期', required: true, slotName: 'field-backDate' },
  { key: 'remark', label: '备注', type: 'textarea', rows: 2, maxlength: 256 }
])

const noticeFields = computed<FlowFieldSchema[]>(() => [
  { key: 'noticeUrl', label: '中标公告链接', required: true, span: 2, slotName: 'field-noticeUrl' }
])
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="公司中标结果反馈"
    eyebrow="BID RESULT"
    :state="flowState"
    :actions="flowActions"
    :sections="sections"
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
          <span>{{ defWfTitle || '—' }}</span>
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
          <div class="sel-input" @click="showProModal = true">
            <span v-if="projectName">{{ projectName }}</span>
            <span v-else class="sel-placeholder">点击选择项目</span>
          </div>
        </template>
        <template #field-projectName-readonly>
          <span>{{ projectName || '—' }}</span>
        </template>
        <!-- 是否为本公司中标：选中“是”回填本单位名称（旧 ownBidChange） -->
        <template #field-isBided>
          <el-select
            :model-value="form.isBided"
            placeholder="请选择..."
            style="width: 100%"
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
          <div class="sel-input" @click="showStaffModal = true">
            <span v-if="form.bidOpenManName">{{ form.bidOpenManName }}</span>
            <span v-else class="sel-placeholder">点击选择开标人员</span>
          </div>
        </template>
        <template #field-finalOpenDate>
          <el-date-picker
            v-model="form.finalOpenDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择最终开标时间"
            style="width: 100%"
          />
        </template>
        <template #field-finalOpenDate-readonly>
          <span>{{ formatDateText(form.finalOpenDate) || '—' }}</span>
        </template>
        <!-- 保证金类型：旧 :179-183 字典下拉（init 时加载 depositType 字典） -->
        <template #field-depositType>
          <el-select
            :model-value="form.depositType"
            placeholder="请选择..."
            style="width: 100%"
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
            style="width: 100%"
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
        <h4>填表说明：</h4>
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
.sel-input {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 32px;
  padding: 0 11px;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-button);
  background-color: var(--card);
  cursor: pointer;
  font-size: var(--font-size-base);
  color: var(--readonly-text);

  .sel-placeholder {
    color: var(--muted);
  }
}

.attach-groups {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 18px;
}

.bid-result-instructions {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: 1.6;

  h4 {
    margin: 0 0 6px 0;
    font-size: var(--font-size-small);
    color: var(--form-instructions-title);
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
