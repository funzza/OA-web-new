<template>
  <!--
    外经证开具/注销「项目信息」字段区（开具与注销共用，旧两文件表单区逐行同构）
    对照旧前端 ForeignBusiCert.vue:45-105 / ForeignBusiCancel.vue:45-105：
    - 项目名称：编辑态点击弹窗选择，其余态只读
    - 项目地点/项目承包人/中标日期/中标价格/联系电话：恒只读（选单或详情回填）
    - 申报总额：仅编辑态可输入（数字，maxlength 19）
  -->
  <FlowFieldGrid
    :model-value="props.form as Record<string, unknown>"
    :fields="fields"
    :is-form-edit="props.isFormEdit"
    @change="onFieldChange"
  >
    <!-- 项目名称可编辑态：点击弹出在建项目选单 -->
    <template #field-projectName>
      <div class="sel-input" @click="emit('select-project')">
        <el-input :model-value="props.form.projectName" placeholder="点击选择项目" readonly />
      </div>
    </template>
    <!-- 项目名称只读态 -->
    <template #field-projectName-readonly>
      <span>{{ props.form.projectName || '—' }}</span>
    </template>

    <!-- 申报总额可编辑态 -->
    <template #field-applyPrice>
      <el-input
        :model-value="String(props.form.applyPrice ?? '')"
        type="number"
        maxlength="19"
        placeholder="请输入申报总额"
        @update:model-value="onApplyPriceChange"
      />
    </template>
  </FlowFieldGrid>
</template>

<script setup lang="ts">
/**
 * 外经证开具/注销项目信息字段区组件
 * 字段清单与只读/可编辑态逐项对照旧前端 ForeignBusiCert.vue:45-105
 */

import { computed } from 'vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'
import type { ForeignOperFormModel } from '../../composables/useForeignBusiCertForm'

const props = defineProps<{
  form: ForeignOperFormModel
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'select-project'): void
  (e: 'update-field', key: string, value: unknown): void
}>()

const fields = computed<FlowFieldSchema[]>(() => [
  {
    key: 'projectName',
    label: '项目名称',
    required: true,
    span: 2,
    placeholder: '点击选择项目',
    slotName: 'field-projectName'
  },
  { key: 'address', label: '项目地点', readonly: true },
  { key: 'contractor', label: '项目承包人', readonly: true },
  { key: 'bidDate', label: '中标日期', readonly: true },
  { key: 'bidPrice', label: '中标价格（万元）', readonly: true },
  { key: 'contractorPhone', label: '联系电话', readonly: true },
  {
    key: 'applyPrice',
    label: '本次需要开外经证的申报总额（元）',
    type: 'number',
    maxlength: 19,
    placeholder: '请输入申报总额'
  }
])

function onFieldChange(key: string, value: unknown) {
  emit('update-field', key, value)
}

function onApplyPriceChange(val: string | number) {
  emit('update-field', 'applyPrice', val)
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
