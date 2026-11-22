<script setup lang="ts">
/**
 * 项目基本信息字段区块（T-0032）
 * 对照旧 Edit.vue:11-121 与 Detail.vue:26-134，字段/顺序/必填一致。
 * 日期控件统一 el-date-picker（LI-024 / LI-111②）。
 */
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import { useProjectFormContext } from '../../composables/useProjectForm'
import { PROJECT_STATE_OPTIONS } from '../../constants'
import type { ProjectAreaItem } from '../../types'

const props = withDefaults(
  defineProps<{
    readonly?: boolean
    provinces?: ProjectAreaItem[]
    cities?: ProjectAreaItem[]
  }>(),
  { readonly: false, provinces: () => [], cities: () => [] }
)

const emit = defineEmits<{ (e: 'province-change', provinceId: string): void }>()
const otherProjectCate = defineModel<string>('otherProjectCate', { default: '' })
const isOtherProject = defineModel<boolean>('isOtherProject', { default: false })
const form = useProjectFormContext()

function onProvinceChange(value: string): void {
  emit('province-change', value)
}

function onProjectCateChange(_value: string | number | null, item?: { valueName?: string }): void {
  // 清空分支（clearable 置空）必须同步重置派生状态，严禁残留上一个类别的名称与其他类别输入（铁律 5）
  if (!item) {
    form.projectCateName = ''
    isOtherProject.value = false
    otherProjectCate.value = ''
    return
  }
  form.projectCateName = String(item.valueName ?? '')
  isOtherProject.value = form.projectCateName.includes('其他')
  // 切回非「其他」类别必须清空其他类别输入，严禁残留上一个类别的自定义值（铁律 5）
  if (!isOtherProject.value) otherProjectCate.value = ''
}

function onQualityChange(_value: string | number | null, item?: { valueName?: string }): void {
  form.qualityRequireName = String(item?.valueName ?? '')
}
</script>

<template>
  <div class="project-form-section">
    <div class="project-form-grid">
      <div class="project-form-item is-full">
        <label class="project-form-label is-required">项目名称：</label>
        <div class="project-form-control">
          <el-input
            v-model="form.projectName"
            type="textarea"
            :rows="1"
            :readonly="props.readonly"
            maxlength="200"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">项目归属地：</label>
        <div class="project-form-control">
          <el-input v-if="props.readonly" :model-value="form.provinceName" readonly />
          <el-select v-else v-model="form.province" placeholder="请选择" @change="onProvinceChange">
            <el-option
              v-for="item in props.provinces"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="String(item.areaId)"
            />
          </el-select>
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">市：</label>
        <div class="project-form-control">
          <el-input v-if="props.readonly" :model-value="form.cityName" readonly />
          <el-select v-else v-model="form.city" placeholder="请选择">
            <el-option
              v-for="item in props.cities"
              :key="String(item.areaId)"
              :label="item.areaName"
              :value="String(item.areaId)"
            />
          </el-select>
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">中标日期：</label>
        <div class="project-form-control">
          <el-date-picker
            v-model="form.bidDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择中标日期"
            :disabled="props.readonly"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">中标价格(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.bidPrice" type="number" :readonly="props.readonly" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">合同工期：</label>
        <div class="project-form-control">
          <el-input v-model="form.period" :readonly="props.readonly" maxlength="50" />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">质量要求：</label>
        <div class="project-form-control">
          <OaDictSelect
            v-model="form.qualityRequire"
            source="custom"
            key-code="qualityRequirement"
            :readonly="props.readonly"
            @change="onQualityChange"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">项目性质/技术等级：</label>
        <div class="project-form-control">
          <OaDictSelect
            v-model="form.projectCate"
            source="custom"
            key-code="projectProperty"
            :readonly="props.readonly"
            @change="onProjectCateChange"
          />
          <el-input
            v-if="isOtherProject && !props.readonly"
            v-model="otherProjectCate"
            class="other-cate-input"
            placeholder="请输入项目类别"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">开工日期：</label>
        <div class="project-form-control">
          <el-date-picker
            v-model="form.openDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择开工日期"
            :disabled="props.readonly"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">竣工日期：</label>
        <div class="project-form-control">
          <el-date-picker
            v-model="form.finishDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择竣工日期"
            :disabled="props.readonly"
          />
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label is-required">工程状态：</label>
        <div class="project-form-control">
          <el-select v-model="form.projectState" placeholder="请选择" :disabled="props.readonly">
            <el-option
              v-for="item in PROJECT_STATE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
      </div>
      <div class="project-form-item">
        <label class="project-form-label">决算价(万元)：</label>
        <div class="project-form-control">
          <el-input v-model="form.finalPrice" type="number" :readonly="props.readonly" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';

.other-cate-input {
  margin-top: 8px;
}
</style>
