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

/** 已勾选类别的去重中文汇总 */
const selectedLabels = computed<string[]>(() => {
  const checkedSet = new Set(checkedValues.value.map((v) => String(v)))
  return LAB_SERVICE_TYPE_OPTIONS.filter((opt) => checkedSet.has(String(opt.value))).map(
    (opt) => opt.text
  )
})

function onChange(nextValues: Array<string | number | boolean>) {
  emit(
    'update:modelValue',
    mergeServiceTypeCheck(props.modelValue, nextValues as (number | string)[])
  )
}
</script>

<template>
  <div class="service-type-group" :class="{ 'is-readonly': disabled }">
    <el-checkbox-group :model-value="checkedValues" :disabled="disabled" @change="onChange">
      <el-checkbox
        v-for="opt in LAB_SERVICE_TYPE_OPTIONS"
        :key="opt.value"
        :value="opt.value"
        class="service-type-card"
      >
        {{ opt.text }}
      </el-checkbox>
    </el-checkbox-group>
    <div
      class="service-selected-summary"
      :class="{ 'is-has-selection': selectedLabels.length > 0 }"
    >
      <template v-if="selectedLabels.length > 0">
        <span class="summary-dot" aria-hidden="true" />
        <span>
          已选 <strong class="oa-num">{{ selectedLabels.length }}</strong> 项：{{
            selectedLabels.join('、')
          }}
        </span>
      </template>
      <template v-else>
        <span>
          {{
            disabled ? '未勾选检测服务项目类别' : '请点选本次合同涉及的检测服务项目类别（支持多选）'
          }}
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.service-type-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;

  :deep(.el-checkbox-group) {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(164px, 1fr));
    gap: 8px;
  }

  :deep(.service-type-card.el-checkbox) {
    margin-right: 0;
    height: auto;
    min-height: 38px;
    padding: 7px 11px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-button);
    background: var(--card);
    color: var(--text-2);
    transition:
      border-color var(--motion-base) var(--ease-standard),
      background-color var(--motion-base) var(--ease-standard),
      color var(--motion-base) var(--ease-standard),
      box-shadow var(--motion-base) var(--ease-standard);

    &:hover:not(.is-disabled) {
      border-color: var(--blue-light-5);
      background: var(--surface-2);
    }

    &.is-checked {
      border-color: var(--blue);
      background: var(--blue-pale);
      box-shadow: 0 0 0 1px var(--blue-light-7) inset;

      .el-checkbox__label {
        color: var(--blue);
        font-weight: 600;
      }
    }

    &.is-disabled {
      background: var(--surface-2);
      border-color: var(--line);

      &.is-checked {
        border-color: var(--blue-light-7);
        background: var(--blue-pale);

        .el-checkbox__label {
          color: var(--blue);
        }
      }
    }

    .el-checkbox__label {
      padding-left: 7px;
      font-size: var(--font-size-caption);
      line-height: 1.35;
      white-space: normal;
    }
  }
}

.service-selected-summary {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 12px;
  border-radius: var(--radius-button);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
  font-size: var(--font-size-caption);
  color: var(--muted);
  line-height: 1.5;

  &.is-has-selection {
    background: var(--blue-pale);
    border-color: var(--blue-light-7);
    color: var(--text);

    strong {
      color: var(--blue);
      font-weight: 700;
    }
  }
}

.summary-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--blue);
  flex: none;
}

@media (max-width: 540px) {
  .service-type-group :deep(.el-checkbox-group) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
