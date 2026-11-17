<template>
  <!--
    外经证开具/注销「项目信息」字段区（开具与注销共用，旧两文件表单区逐行同构）
    对照旧前端 ForeignBusiCert.vue:45-105 / ForeignBusiCancel.vue:45-105
  -->
  <FlowFieldGrid
    :model-value="props.form"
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

    <!-- 中标日期只读展示格式化 -->
    <template #field-bidDate-readonly>
      <span>{{ formatDateText(props.form.bidDate) || '—' }}</span>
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
import { computed } from 'vue'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import { formatDateText } from '../../utils/projectBidPure'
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
  { key: 'address', label: '项目地点', required: true, readonly: true },
  { key: 'contractor', label: '项目承包人', required: true, readonly: true },
  { key: 'bidDate', label: '中标日期', required: true, readonly: true, slotName: 'field-bidDate' },
  { key: 'bidPrice', label: '中标价格（万元）', required: true, readonly: true },
  { key: 'contractorPhone', label: '联系电话', required: true, readonly: true },
  {
    key: 'applyPrice',
    label: '本次需要开外经证的申报总额（元）',
    type: 'number',
    required: true,
    maxlength: 19,
    placeholder: '请输入申报总额',
    slotName: 'field-applyPrice'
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
