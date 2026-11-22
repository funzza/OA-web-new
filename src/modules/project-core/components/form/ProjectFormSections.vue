<script setup lang="ts">
/**
 * 在建项目表单 11 个字段区块集合（W3-06 抽离复用，供 ProjectDetailView 与 ProjectEditView 共用）
 * 表单主模型由外层 provideProjectFormContext(form) 透传；子表与派生状态通过 v-model 双向同步。
 */
import type {
  ProjectAttachmentRow,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow
} from '@/api/project/coreTypes'
import type { ProjectAreaItem } from '../../types'
import ProjectBaseInfoFields from './ProjectBaseInfoFields.vue'
import ProjectBidTeamFields from './ProjectBidTeamFields.vue'
import ProjectContentFields from './ProjectContentFields.vue'
import ProjectFinanceFields from './ProjectFinanceFields.vue'
import ProjectBudgetFields from './ProjectBudgetFields.vue'
import ProjectPersonTable from './ProjectPersonTable.vue'
import ProjectPriceChangeTable from './ProjectPriceChangeTable.vue'
import ProjectOutputTable from './ProjectOutputTable.vue'
import ProjectMaterialCostTable from './ProjectMaterialCostTable.vue'
import ProjectRemarkFields from './ProjectRemarkFields.vue'
import ProjectAttachmentPanel from './ProjectAttachmentPanel.vue'

const props = withDefaults(
  defineProps<{
    projectId?: string
    readonly?: boolean
    provinces?: ProjectAreaItem[]
    cities?: ProjectAreaItem[]
  }>(),
  { projectId: '', readonly: false, provinces: () => [], cities: () => [] }
)

const emit = defineEmits<{ (e: 'province-change', provinceId: string): void }>()

const otherProjectCate = defineModel<string>('otherProjectCate', { default: '' })
const isOtherProject = defineModel<boolean>('isOtherProject', { default: false })
const persons = defineModel<ProjectPersonRow[]>('persons', { default: () => [] })
const priceChanges = defineModel<ProjectPriceChangeRow[]>('priceChanges', { default: () => [] })
const outputs = defineModel<ProjectOutputRow[]>('outputs', { default: () => [] })
const materials = defineModel<ProjectMaterialRow[]>('materials', { default: () => [] })
const atts = defineModel<ProjectAttachmentRow[]>('atts', { default: () => [] })
</script>

<template>
  <ProjectBaseInfoFields
    v-model:other-project-cate="otherProjectCate"
    v-model:is-other-project="isOtherProject"
    :readonly="props.readonly"
    :provinces="props.provinces"
    :cities="props.cities"
    @province-change="(provinceId: string) => emit('province-change', provinceId)"
  />
  <ProjectBidTeamFields :readonly="props.readonly" />
  <ProjectContentFields :readonly="props.readonly" />
  <ProjectFinanceFields :readonly="props.readonly" />
  <ProjectBudgetFields :readonly="props.readonly" />
  <ProjectPersonTable v-model="persons" :readonly="props.readonly" />
  <ProjectPriceChangeTable v-model="priceChanges" :readonly="props.readonly" />
  <ProjectOutputTable v-model="outputs" :readonly="props.readonly" />
  <ProjectMaterialCostTable v-model="materials" :readonly="props.readonly" />
  <ProjectRemarkFields :readonly="props.readonly" />
  <ProjectAttachmentPanel :key="props.projectId" v-model="atts" :readonly="props.readonly" />
</template>
