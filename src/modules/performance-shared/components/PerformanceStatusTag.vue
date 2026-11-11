<template>
  <el-tag :type="tagType" :size="size" :effect="effect">
    {{ displayText }}
  </el-tag>
</template>

<script setup lang="ts">
/**
 * 绩效状态标签组件（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/shared/PerformanceStatusTag.vue`（只读
 * 参照 76d3468 基准，36 行，行为零改动；el-tag 在 Element Plus 同名同构，
 * type/size/effect 直接透传）。props 采用运行时声明以保留旧 status
 * 枚举 validator。旧库中该组件当前零页面引用（核对表六-8），按任务卡
 * 要求原样移植供 T-0037~T-0041 使用。
 */
import { computed, type PropType } from 'vue'
import { PERFORMANCE_STATUS, STATUS_DISPLAY_TEXT, STATUS_TAG_TYPE } from '../performanceStatus'

const props = defineProps({
  /** 绩效状态枚举值（validator 保持旧枚举校验） */
  status: {
    type: String,
    required: true,
    validator: (value: string) => (Object.values(PERFORMANCE_STATUS) as string[]).includes(value)
  },
  /** el-tag 尺寸 */
  size: {
    type: String as PropType<'large' | 'default' | 'small'>,
    default: 'small'
  },
  /** el-tag 风格 */
  effect: {
    type: String as PropType<'dark' | 'light' | 'plain'>,
    default: 'light'
  }
})

const displayText = computed(() => STATUS_DISPLAY_TEXT[props.status] || props.status)
const tagType = computed(() => STATUS_TAG_TYPE[props.status] || 'info')
</script>
