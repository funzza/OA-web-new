<template>
  <!--
    开销续户业务信息字段区
    对照旧前端 AccountBusi.vue:73-196 表单区：
    流程类型(多选) / 项目名称(选单) / 中标时间 / 中标价格 / 项目所在地 /
    开户银行所在地 / 承包责任人 / 电话 / 开户类型(多选) / 所需资料(多选) / 理由
  -->
  <FlowFieldGrid
    :model-value="props.form as Record<string, unknown>"
    :fields="fields"
    :is-form-edit="props.isFormEdit"
    @change="onFieldChange"
  >
    <!-- 流程类型（多选字典） -->
    <template #field-accoutTypeList>
      <DictCheckboxGroup
        :model-value="props.form.accoutTypeList"
        :options="props.accoutTypeOptions"
        @update:model-value="(val) => emit('update-field', 'accoutTypeList', val)"
      />
    </template>
    <template #field-accoutTypeList-readonly>
      <span>{{ joinNames(props.form.accoutTypeList, props.accoutTypeOptions) || '—' }}</span>
    </template>

    <!-- 项目名称：编辑态点击弹窗选择，只读态纯文本 -->
    <template #field-projectName>
      <div class="sel-input" @click="emit('select-project')">
        <el-input :model-value="props.form.projectName" placeholder="点击选择项目" readonly />
      </div>
    </template>
    <template #field-projectName-readonly>
      <span>{{ props.form.projectName || '—' }}</span>
    </template>

    <!-- 开户类型（多选字典） -->
    <template #field-openTypeList>
      <DictCheckboxGroup
        :model-value="props.form.openTypeList"
        :options="props.openTypeOptions"
        @update:model-value="(val) => emit('update-field', 'openTypeList', val)"
      />
    </template>
    <template #field-openTypeList-readonly>
      <span>{{ joinNames(props.form.openTypeList, props.openTypeOptions) || '—' }}</span>
    </template>

    <!-- 所需资料（多选字典） -->
    <template #field-accountDatumList>
      <DictCheckboxGroup
        :model-value="props.form.accountDatumList"
        :options="props.accountDatumOptions"
        @update:model-value="(val) => emit('update-field', 'accountDatumList', val)"
      />
    </template>
    <template #field-accountDatumList-readonly>
      <span>{{ joinNames(props.form.accountDatumList, props.accountDatumOptions) || '—' }}</span>
    </template>
  </FlowFieldGrid>
</template>

<script setup lang="ts">
/**
 * 开销续户业务信息字段区组件
 * 字段清单、必填规则与只读/可编辑态逐项对照旧前端 AccountBusi.vue:73-196、:307-452
 */

import { computed } from 'vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import DictCheckboxGroup from './DictCheckboxGroup.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { AccountBusiFormModel } from '../../composables/useAccountBusiForm'
import type { ProjectBidDictItem } from '../../types'

const props = defineProps<{
  form: AccountBusiFormModel
  isFormEdit: boolean
  accountDatumOptions: ProjectBidDictItem[]
  openTypeOptions: ProjectBidDictItem[]
  accoutTypeOptions: ProjectBidDictItem[]
}>()

const emit = defineEmits<{
  (e: 'select-project'): void
  (e: 'update-field', key: string, value: unknown): void
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'accoutTypeList',
    label: '流程类型',
    required: true,
    span: 2,
    slotName: 'field-accoutTypeList'
  },
  { key: 'projectName', label: '项目名称', required: true, span: 2, slotName: 'field-projectName' },
  { key: 'bidDate', label: '中标时间', required: true, placeholder: '选择项目后自动回填' },
  { key: 'bidPrice', label: '中标价格(万元)', required: true, placeholder: '选择项目后自动回填' },
  {
    key: 'projectAddress',
    label: '项目所在地',
    required: true,
    type: 'textarea',
    span: 2,
    rows: 1
  },
  { key: 'openbankAddress', label: '开户银行所在地', type: 'textarea', span: 2, rows: 1 },
  { key: 'contractor', label: '承包责任人', required: true },
  { key: 'contractorPhone', label: '电话', required: true },
  { key: 'openTypeList', label: '开户类型', span: 2, slotName: 'field-openTypeList' },
  { key: 'accountDatumList', label: '所需资料(原件)', span: 2, slotName: 'field-accountDatumList' },
  {
    key: 'reason',
    label: '理由',
    type: 'textarea',
    span: 2,
    rows: 3,
    placeholder: '请输入理由..'
  }
])

/** 多选字典值转中文名拼接（只读态展示） */
function joinNames(values: string[], options: ProjectBidDictItem[]): string {
  return (values || [])
    .map((val) => options.find((item) => String(item.keyValue) === String(val))?.valueName ?? val)
    .join('、')
}

function onFieldChange(key: string, value: unknown) {
  emit('update-field', key, value)
}
</script>

<style scoped lang="scss">
.sel-input {
  width: 100%;
  cursor: pointer;

  :deep(.el-input__wrapper) {
    cursor: pointer;
  }
}
</style>
