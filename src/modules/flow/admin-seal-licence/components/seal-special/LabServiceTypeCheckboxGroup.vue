<script setup lang="ts">
/**
 * 检测服务项目类别勾选组（实验室项目合同用章申报审批）
 * 对照旧前端：admin_office/ProjectCachetApply.vue:135-144,287-305（b-form-checkbox-group）
 * 绑定数组为混合数组（科目对象 + serviceType 原值，核对表 L1 原样承接）：
 * - 勾选态按 serviceType 原值判定（详情回填后由 push 的原值项呈现勾选）
 * - 取消勾选仅移除原值项，保留详情回填的科目对象
 * - 提交时由 restoreLabSubjects 统一还原为 subjects
 */
import { computed } from 'vue'
import { LAB_SERVICE_TYPE_OPTIONS } from '../../types'
import {
  getCheckedServiceTypes,
  mergeServiceTypeCheck,
  type LabServiceItem
} from '../../composables/sealSpecial'

const props = withDefaults(
  defineProps<{
    modelValue?: LabServiceItem[]
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    disabled: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: LabServiceItem[]): void
}>()

/** 已勾选的 serviceType 原值集合（对象项取 serviceType，原值项取自身） */
const checkedValues = computed<Array<number | string>>(() =>
  getCheckedServiceTypes(props.modelValue)
)

function onChange(nextValues: Array<string | number | boolean>) {
  emit(
    'update:modelValue',
    mergeServiceTypeCheck(props.modelValue, nextValues as (number | string)[])
  )
}
</script>

<template>
  <div class="service-type-group">
    <el-checkbox-group :model-value="checkedValues" :disabled="disabled" @change="onChange">
      <el-checkbox v-for="opt in LAB_SERVICE_TYPE_OPTIONS" :key="opt.value" :value="opt.value">
        {{ opt.text }}
      </el-checkbox>
    </el-checkbox-group>
  </div>
</template>

<style scoped lang="scss">
.service-type-group {
  width: 100%;

  :deep(.el-checkbox-group) {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 18px;
  }
}
</style>
