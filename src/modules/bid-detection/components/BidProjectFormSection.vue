<script setup lang="ts">
/**
 * 投标立项主信息表单区（任务卡 T-0030）
 * 对照旧前端 src/views/bid/Detail.vue:17-139 与 src/views/bid/Edit.vue:17-139
 * - 详情 / 修改两态由 readonly 切换（旧 isFormEdit 恒定值驱动）
 * - 字段集与旧逐字一致；招标人/项目名称/工程造价/开标时间/项目概况/招标公告链接为旧标注的
 *   important 字段（加粗），其中 6 个参与旧校验（见 useBidDetectionPure 的 BID_EDIT_FIELD_RULES）
 * - 项目类别「其他」附加输入（旧 :69-70 的 v-if="isOtherProject"）
 */
import { computed } from 'vue'
import type { BidFormModel } from '../types'
import {
  formatDateText,
  isBiddingUrlLinkable,
  type DictOption
} from '../composables/useBidDetectionPure'

const props = defineProps<{
  form: BidFormModel
  tenderMethodOptions: DictOption[]
  projectCateOptions: DictOption[]
  provinceOptions: Array<{ areaId: number | string; areaName?: string }>
  cityOptions: Array<{ areaId: number | string; areaName?: string }>
  readonly: boolean
  isOtherProject: boolean
  otherProjectCate: string
}>()

const emit = defineEmits<{
  (e: 'update-field', field: keyof BidFormModel, value: unknown): void
  (e: 'cate-change', value: string): void
  (e: 'province-change', value: string): void
  (e: 'update:otherProjectCate', value: string): void
}>()

/** 字段代理（避免直接修改 props，先例见 reimburse/PaymentInfoSection.vue:232-237） */
function createFieldProxy(field: keyof BidFormModel) {
  return computed({
    get: () => props.form[field],
    set: (val) => emit('update-field', field, val)
  })
}

const projectNameModel = createFieldProxy('projectName')
const applyManNameModel = createFieldProxy('applyManName')
const projectCodeModel = createFieldProxy('projectCode')
const tendereeModel = createFieldProxy('tenderee')
const tenderMethodModel = createFieldProxy('tenderMethod')
const projectCateModel = createFieldProxy('projectCate')
const projectCostModel = createFieldProxy('projectCost')
const provinceModel = createFieldProxy('province')
const cityModel = createFieldProxy('city')
const otherRequestModel = createFieldProxy('otherRequest')
const projectOverviewModel = createFieldProxy('projectOverview')
const biddingUrlModel = createFieldProxy('biddingUrl')

const otherProjectCateModel = computed({
  get: () => props.otherProjectCate,
  set: (val: string) => emit('update:otherProjectCate', val)
})

/** 开标时间代理（编辑态走日期选择器；清除时回写空串，对齐旧 clearable 行为） */
const bidOpenDateProxy = computed({
  get: () => props.form.bidOpenDate,
  set: (val: unknown) => emit('update-field', 'bidOpenDate', val === null ? '' : val)
})

/** 开标时间只读态文本（旧 Detail.vue:604 util.format） */
const bidOpenDateText = computed(() => formatDateText(props.form.bidOpenDate))

/** 招标公告链接是否可点击前往（旧 Detail.vue:138,513-522） */
const linkableBiddingUrl = computed(() => isBiddingUrlLinkable(props.form.biddingUrl))
</script>

<template>
  <div class="bid-project-form-section">
    <el-row :gutter="16">
      <el-col :xs="24" :sm="24">
        <div class="field-group">
          <label class="field-label important">项目名称：</label>
          <el-input
            v-model="projectNameModel"
            type="textarea"
            :rows="1"
            :readonly="props.readonly"
            placeholder=""
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">登记人：</label>
          <el-input v-model="applyManNameModel" readonly />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">项目编号：</label>
          <el-input v-model="projectCodeModel" readonly maxlength="30" />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">招标人：</label>
          <el-input
            v-model="tendereeModel"
            :readonly="props.readonly"
            placeholder=" "
            maxlength="30"
          />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">招标方式：</label>
          <el-select
            v-model="tenderMethodModel"
            :disabled="props.readonly"
            placeholder=""
            class="full-width"
          >
            <el-option
              v-for="(item, index) in props.tenderMethodOptions"
              :key="index"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">项目类别：</label>
          <el-select
            v-model="projectCateModel"
            :disabled="props.readonly"
            placeholder=""
            class="full-width"
            @change="(val: string) => emit('cate-change', val)"
          >
            <el-option
              v-for="(item, index) in props.projectCateOptions"
              :key="index"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <el-input
            v-if="props.isOtherProject"
            v-model="otherProjectCateModel"
            :readonly="props.readonly"
            placeholder=""
            class="other-cate-input"
          />
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">工程造价（万元）：</label>
          <el-input
            v-model="projectCostModel"
            :readonly="props.readonly"
            placeholder=""
            maxlength="30"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">项目所在地：</label>
          <div class="area-selects">
            <el-select
              v-model="provinceModel"
              :disabled="props.readonly"
              placeholder=""
              class="area-select"
              @change="(val: string) => emit('province-change', val)"
            >
              <el-option
                v-for="(item, index) in props.provinceOptions"
                :key="index"
                :label="item.areaName"
                :value="item.areaId"
              />
            </el-select>
            <el-select
              v-model="cityModel"
              :disabled="props.readonly"
              placeholder=""
              class="area-select"
            >
              <el-option
                v-for="(item, index) in props.cityOptions"
                :key="index"
                :label="item.areaName"
                :value="item.areaId"
              />
            </el-select>
          </div>
        </div>
      </el-col>
      <el-col :xs="24" :sm="12">
        <div class="field-group">
          <label class="field-label important">开标时间：</label>
          <el-date-picker
            v-if="!props.readonly"
            v-model="bidOpenDateProxy"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="请选择开标时间"
            class="full-width"
          />
          <el-input v-else :model-value="bidOpenDateText" readonly />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="24">
        <div class="field-group">
          <label class="field-label">其他要求：</label>
          <el-input
            v-model="otherRequestModel"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="256"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="24">
        <div class="field-group">
          <label class="field-label important">项目概况：</label>
          <el-input
            v-model="projectOverviewModel"
            type="textarea"
            :rows="3"
            :readonly="props.readonly"
            maxlength="256"
          />
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16">
      <el-col :xs="24" :sm="24">
        <div class="field-group">
          <label class="field-label important">招标公告链接：</label>
          <el-input
            v-model="biddingUrlModel"
            :readonly="props.readonly"
            placeholder="链接地址格式：http://www.baidu.com"
            maxlength="30"
          />
          <a
            v-if="linkableBiddingUrl"
            :href="props.form.biddingUrl"
            target="_Blank"
            title="点击访问招标公告链接地址"
            class="bidding-url-link"
            >前往{{ props.form.biddingUrl }}</a
          >
        </div>
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.bid-project-form-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.important {
      font-weight: 600;
    }
  }
}

.full-width {
  width: 100%;
}

/* 覆盖 Element Plus el-date-picker 默认 --el-date-editor-width: 220px，撑满所属栅格列宽 */
.field-group :deep(.el-date-editor.el-input) {
  --el-date-editor-width: 100%;
  width: 100%;
}

.area-selects {
  display: flex;
  gap: 8px;

  .area-select {
    flex: 1;
    min-width: 0;
  }
}

.other-cate-input {
  margin-top: 8px;
}

.bidding-url-link {
  font-size: var(--font-size-small);
  color: var(--blue);
  word-break: break-all;
}
</style>
