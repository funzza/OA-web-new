<script setup lang="ts">
/**
 * 公司投标项目立项流程视图（/flow/bidproject，skipMenuAuth）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/bid_manage/BidProject.vue:30-341（表单单份定义驱动多态）
 * - :357-363（万元提示弹窗）、:365-369（回退/选人弹窗）
 * 业务分区：FlowSection + FlowFieldGrid；定制控件（省市区联动、项目类别、日期、链接、
 * 资质四级联动行、分类附件）走插槽；附件按 attachType 1/2/3 分类（旧 :173-235）。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import BidAptitudeRows from '../components/bid-detection/BidAptitudeRows.vue'
import BidUrlLink from '../components/bid-detection/BidUrlLink.vue'
import CategorizedAttachGroups from '../components/bid-detection/CategorizedAttachGroups.vue'
import WanAmountTipDialog from '../components/shared/WanAmountTipDialog.vue'
import { formatDateText } from '../utils/projectBidPure'
import type { FlowFieldSchema, FlowSectionItem } from '@/flow/types'
import type { AttachGroupItem } from '../components/bid-detection/CategorizedAttachGroups.vue'
import { useBidProjectFlowForm } from '../composables/useBidProjectFlowForm'
import { computeBidProjectProgress, formatDisplayWfTitle } from '../composables/bidBailProgress'

const route = useRoute()
const {
  form,
  wfBaseMsg,
  attachs,
  info,
  provinces,
  cities,
  qualBigCate,
  tenderMethodOptions,
  projectCateOptions,
  otherProjectCate,
  isOtherProject,
  branch,
  defWfTitle,
  wanAmount,
  opinion,
  switchType,
  flowState,
  isFormEdit,
  flowActions,
  actionController,
  handleFormUpdate,
  handleRowChange,
  handleAddAptitude,
  handleRemoveAptitude,
  handleProjectCateChange,
  handleProvinceChange,
  handleSave,
  handleSubmit,
  handleFinishProc,
  handleBackDirect,
  handleRecall,
  handleCancel,
  handlePrint
} = useBidProjectFlowForm()

/** 附件分类配置（旧 BidProject.vue:173-235 三个上传框） */
const attachGroups: AttachGroupItem[] = [
  { attachType: 1, title: '招标公告截图' },
  { attachType: 2, title: '招标文件' },
  { attachType: 3, title: '清单文件' }
]

/** 右侧填写导航分节（费用与合作方仅总公司 branch==2 展示，旧 :283-340） */
const sections = computed<FlowSectionItem[]>(() => {
  const list: FlowSectionItem[] = [
    {
      id: 'section-base',
      number: '01',
      title: '流程基础信息',
      subtitle: '流程标题、项目编号与登记人'
    },
    {
      id: 'section-project',
      number: '02',
      title: '项目基本信息',
      subtitle: '项目概况、招标信息与开标时间'
    },
    {
      id: 'section-aptitude',
      number: '03',
      title: '资质信息',
      subtitle: '投标资质条件（最多 4 条）'
    },
    {
      id: 'section-attach',
      number: '04',
      title: '附件区域',
      subtitle: '招标公告截图、招标文件与清单文件'
    }
  ]
  if (Number(branch.value) === 2) {
    list.push({
      id: 'section-outfee',
      number: '05',
      title: '费用与合作方信息',
      subtitle: '费用支出明细与合作方信息'
    })
  }
  return list
})

/** 是否总公司（branch==2 才展示费用与合作方分区，旧 :283-340） */
const isHeadOffice = computed(() => Number(branch.value) === 2)

const baseFields = computed<FlowFieldSchema[]>(() => [
  { key: 'wfTitle', label: '流程标题', readonly: true, span: 2, slotName: 'field-wfTitle' },
  { key: 'projectCode', label: '项目编号', readonly: true },
  { key: 'applyManName', label: '登记人', readonly: true },
  { key: 'province', label: '项目所在省份', required: true, slotName: 'field-province' },
  { key: 'city', label: '项目所在城市', required: true, slotName: 'field-city' }
])

const projectFields = computed<FlowFieldSchema[]>(() => [
  { key: 'projectName', label: '项目名称', required: true, span: 2 },
  { key: 'projectCate', label: '项目类别', required: true, slotName: 'field-projectCate' },
  { key: 'projectCost', label: '项目造价（万元）', type: 'number', required: true, unit: '万元' },
  { key: 'tenderMethod', label: '招标方式', required: true, slotName: 'field-tenderMethod' },
  { key: 'tenderee', label: '招标人', required: true },
  { key: 'bidOpenDate', label: '开标时间', required: true, slotName: 'field-bidOpenDate' },
  { key: 'otherRequest', label: '其他要求', type: 'textarea', span: 2, rows: 3 },
  { key: 'projectOverview', label: '项目概况', type: 'textarea', span: 2, required: true, rows: 5 },
  {
    key: 'biddingUrl',
    label: '招标公告链接',
    required: true,
    span: 2,
    slotName: 'field-biddingUrl'
  }
])

const outfeeFields = computed<FlowFieldSchema[]>(() => [
  { key: 'ohterFee', label: '其他费用', required: true, maxlength: 30 },
  { key: 'costIncome', label: '费用收入（万元）', type: 'number', required: true, unit: '万元' },
  {
    key: 'partnerType',
    label: '合作方类型',
    type: 'select',
    required: true,
    options: [
      { label: '个人', value: '1' },
      { label: '单位', value: '2' }
    ]
  },
  { key: 'partnerUnit', label: '合作方名称', required: true },
  { key: 'partnerRela', label: '合作方联系人', required: true, maxlength: 128 },
  { key: 'partnerDesc', label: '合作方说明', type: 'textarea', span: 2, required: true, rows: 3 }
])

const progress = computed(() =>
  computeBidProjectProgress({
    form,
    isOtherProject: isOtherProject.value,
    otherProjectCate: otherProjectCate.value,
    info: info.value,
    attachs: attachs.value,
    branch: branch.value,
    state: flowState.value
  })
)

defineExpose({ form, attachs, info, otherProjectCate, isOtherProject, handleProvinceChange })
</script>

<template>
  <FlowShell
    v-model:opinion="opinion"
    v-model:switch-type="switchType"
    title="公司投标项目立项"
    eyebrow="BID PROJECT"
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
      subtitle="流程标题、项目编号与登记人"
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
        <template #field-province>
          <el-select
            :model-value="form.province"
            placeholder="请选择..."
            clearable
            style="width: 100%"
            @update:model-value="handleProvinceChange"
          >
            <el-option
              v-for="item in provinces"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="String(item.areaId)"
            />
          </el-select>
        </template>
        <template #field-province-readonly>
          <span>{{ form.provinceName || '—' }}</span>
        </template>
        <template #field-city>
          <el-select
            :model-value="form.city"
            placeholder="请选择..."
            clearable
            style="width: 100%"
            @update:model-value="(val) => (form.city = val === null ? '' : String(val))"
          >
            <el-option
              v-for="item in cities"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="String(item.areaId)"
            />
          </el-select>
        </template>
        <template #field-city-readonly>
          <span>{{ form.cityName || '—' }}</span>
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 02: 项目基本信息 -->
    <FlowSection
      id="section-project"
      number="02"
      title="项目基本信息"
      subtitle="项目概况、招标信息与开标时间"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="projectFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      >
        <template #field-projectCate>
          <div class="project-cate-group">
            <el-select
              :model-value="form.projectCate"
              placeholder="请选择..."
              clearable
              style="width: 100%"
              @update:model-value="handleProjectCateChange"
            >
              <el-option
                v-for="item in projectCateOptions"
                :key="String(item.keyValue)"
                :label="String(item.valueName)"
                :value="String(item.keyValue)"
              />
            </el-select>
            <el-input
              v-if="isOtherProject"
              v-model="otherProjectCate"
              placeholder="请输入项目类别"
              class="project-cate-other"
            />
          </div>
        </template>
        <template #field-projectCate-readonly>
          <span>{{ form.projectCateName || '—' }}</span>
          <el-input
            v-if="isOtherProject"
            :model-value="otherProjectCate"
            readonly
            class="project-cate-other"
          />
        </template>
        <template #field-tenderMethod>
          <el-select
            :model-value="form.tenderMethod"
            placeholder="请选择..."
            clearable
            style="width: 100%"
            @update:model-value="(val) => (form.tenderMethod = val === null ? '' : String(val))"
          >
            <el-option
              v-for="item in tenderMethodOptions"
              :key="String(item.keyValue)"
              :label="String(item.valueName)"
              :value="String(item.keyValue)"
            />
          </el-select>
        </template>
        <template #field-tenderMethod-readonly>
          <span>{{ form.tenderMethodName || '—' }}</span>
        </template>
        <template #field-bidOpenDate>
          <el-date-picker
            v-model="form.bidOpenDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择开标时间"
            style="width: 100%"
          />
        </template>
        <template #field-bidOpenDate-readonly>
          <span>{{ formatDateText(form.bidOpenDate) || '—' }}</span>
        </template>
        <template #field-biddingUrl>
          <el-input
            v-model="form.biddingUrl"
            placeholder="链接地址格式：http://www.simpleway.com.cn"
            clearable
          />
          <BidUrlLink :url="form.biddingUrl" title="点击访问招标公告链接地址" />
        </template>
        <template #field-biddingUrl-readonly>
          <span>{{ form.biddingUrl || '—' }}</span>
          <BidUrlLink :url="form.biddingUrl" title="点击访问招标公告链接地址" />
        </template>
      </FlowFieldGrid>
    </FlowSection>

    <!-- 区块 03: 资质信息 -->
    <FlowSection id="section-aptitude" number="03" title="资质信息" subtitle="投标资质条件">
      <BidAptitudeRows
        :rows="info"
        :big-cates="qualBigCate"
        :is-form-edit="isFormEdit"
        @row-change="handleRowChange"
        @add="handleAddAptitude"
        @remove="handleRemoveAptitude"
      />
    </FlowSection>

    <!-- 区块 04: 附件区域 -->
    <FlowSection id="section-attach" number="04" title="附件区域" subtitle="公告、招标与清单文件">
      <CategorizedAttachGroups v-model="attachs" :groups="attachGroups" :readonly="!isFormEdit" />
    </FlowSection>

    <!-- 区块 05: 费用与合作方信息（仅总公司） -->
    <FlowSection
      v-if="isHeadOffice"
      id="section-outfee"
      number="05"
      title="费用与合作方信息"
      subtitle="费用支出明细与合作方信息"
    >
      <FlowFieldGrid
        :model-value="form"
        :fields="outfeeFields"
        :is-form-edit="isFormEdit"
        @update:model-value="handleFormUpdate"
      />
    </FlowSection>

    <!-- 侧栏填表说明 -->
    <template #instructions>
      <div class="bid-instructions">
        <ol>
          <li>项目造价、费用收入单位均为万元，输入金额较大时请注意核对单位。</li>
          <li>招标公告截图、招标文件、清单文件三类附件为必传项。</li>
          <li>资质信息最多可添加 4 条条件，请填写完整后再提交。</li>
          <li>选择“其他”项目类别时，需在右侧输入框补填具体类别名称。</li>
        </ol>
      </div>
    </template>
  </FlowShell>

  <!-- 万元单位金额五位数提示弹窗 -->
  <WanAmountTipDialog
    :visible="wanAmount.visible.value"
    unit="万元"
    @update:visible="(val) => (wanAmount.visible.value = val)"
    @confirm="wanAmount.confirm"
  />
</template>

<style scoped lang="scss">
.project-cate-group {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.project-cate-other {
  width: 45%;
  flex-shrink: 0;
}

.bid-instructions {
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
