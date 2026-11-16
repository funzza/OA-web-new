<template>
  <div class="handling-type-switch">
    <span class="switch-label">办理周期类型</span>
    <el-radio-group
      class="switch-group"
      :model-value="activeType || ''"
      size="small"
      @change="onTypeInput"
    >
      <el-radio-button value="MONTHLY" :disabled="controlDisabled || !monthlyAvailable"
        >月度</el-radio-button
      >
      <el-radio-button value="QUARTERLY" :disabled="controlDisabled || !quarterlyAvailable"
        >季度</el-radio-button
      >
    </el-radio-group>
    <template v-if="typePeriods.length">
      <span class="period-select-label">考核周期</span>
      <el-select
        class="period-select"
        :model-value="localPeriodKey"
        size="small"
        :disabled="controlDisabled"
        placeholder="请选择考核周期"
        @change="onPeriodKeyChange"
      >
        <el-option
          v-for="p in typePeriods"
          :key="p.periodType + '|' + p.periodKey"
          :label="displayPeriodLabel(p)"
          :value="p.periodKey"
        ></el-option>
      </el-select>
    </template>
    <span v-if="pending" class="switch-state is-pending">正在切换考核周期…</span>
    <span v-else-if="hintText" class="switch-state is-hint">{{ hintText }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * HANDLING 页同页月/季办理类型切换（T-0035 移植）
 *
 * 移植自旧 `src/views/performance/v2/shared/HandlingPeriodTypeSwitch.vue`
 * （只读参照 76d3468 基准，213 行）。E2E-FIX-FE-V2-QUARTER-HANDLING 的
 * 受控指示+控件：激活态永远镜像钉死的办理权威（activeType），被否决或
 * 取消的切换弹回而非留下未选中类型；服务端当前不提供的类型以禁用+解释
 * 渲染，绝不渲染成会被静默忽略的可选态。FE-V2-LEGAL-EXTENDED-PERIOD-
 * SELECTION-20261008 扩展：提供 periods 时为激活类型渲染权威 periodKey
 * 选择器（合法扩展办理周期可选）。
 *
 * 适配差异（核对表五-14）：
 * - element-ui el-radio-group @input/el-radio-button label → Element Plus
 *   @change/value（el-select 同理 model-value/change）；
 * - 非受控回弹保持 localPeriodKey + watch 语义（旧 :127-134,165-169）；
 * - 旧 :99-107 以 unavailableText 文案全等比较判定"另一类型不可用"
 *   （核对表六-9 脆弱耦合），新增可选结构化 prop unavailableKind，
 *   未传时保持旧字符串比较行为，props 契约向后兼容；
 * - 硬编码颜色 #606266/#909399/#e6a23c 改设计令牌（D18）。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { HANDLING_PERIOD_TYPES, formatHandlingPeriodLabel } from '../periodDiscovery'
import type { DiscoveredPeriod } from '../periodDiscoveryTypes'

const props = withDefaults(
  defineProps<{
    /** 钉死的办理周期类型（MONTHLY|QUARTERLY），无权威时 null */
    activeType?: string | null
    /** 某次发现（初始加载或类型切换）在途 */
    pending?: boolean
    /** 页面级冻结（未知命令/在途操作） */
    disabled?: boolean
    /** 无过滤发现当前提供月度类型 */
    monthlyAvailable?: boolean
    /** 无过滤发现当前提供季度类型 */
    quarterlyAvailable?: boolean
    /** 权威不可用解释（覆盖默认提示） */
    unavailableText?: string
    /** GET /periods/discover 的发现周期数组 */
    periods?: DiscoveredPeriod[]
    /** 当前选中周期对象 { periodType, periodKey } */
    selectedPeriod?: { periodType?: string | null; periodKey?: string | null } | null
    /** 自定义标签格式化函数 */
    formatLabel?: ((period: unknown) => string) | null
    /**
     * 结构化不可用原因（可选扩展）：'authority'=权威不可用；
     * 'other-type'=另一类型不可用；缺省时按旧字符串比较行为判定
     */
    unavailableKind?: '' | 'authority' | 'other-type'
  }>(),
  {
    activeType: null,
    pending: false,
    disabled: false,
    monthlyAvailable: false,
    quarterlyAvailable: false,
    unavailableText: '',
    periods: () => [],
    selectedPeriod: null,
    formatLabel: null,
    unavailableKind: ''
  }
)

const emit = defineEmits<{
  /** 目标 periodType（已激活类型不重复发射） */
  (e: 'switch', periodType: 'MONTHLY' | 'QUARTERLY'): void
  /** 完整发现周期对象 */
  (e: 'period-change', period: DiscoveredPeriod): void
}>()

const localPeriodKey = ref('')

const controlDisabled = computed(() => props.disabled || props.pending)

const hintText = computed(() => {
  if (props.pending) return ''
  if (props.unavailableText) return props.unavailableText
  if (!props.monthlyAvailable && !props.quarterlyAvailable) {
    return '考核周期不可用，请稍后重试'
  }
  if (!props.quarterlyAvailable) return '当前没有可办理的季度考核周期'
  if (!props.monthlyAvailable) return '当前没有可办理的月度考核周期'
  return ''
})

const isOtherTypeUnavailableHint = computed(() => {
  if (!props.unavailableText || !props.activeType) return false
  // 结构化入口：页面显式声明另一类型不可用（不依赖文案）
  if (props.unavailableKind === 'other-type') return true
  if (props.unavailableKind === 'authority') return false
  // 旧行为：与 known 文案全等比较（文案改动会静默改变分支，已登记六-9）
  if (props.activeType === HANDLING_PERIOD_TYPES.MONTHLY) {
    return props.unavailableText === '当前没有可办理的季度考核周期'
  }
  if (props.activeType === HANDLING_PERIOD_TYPES.QUARTERLY) {
    return props.unavailableText === '当前没有可办理的月度考核周期'
  }
  return false
})

const isAuthorityUnavailable = computed(() => {
  if (!props.activeType) return true
  if (props.unavailableText && !isOtherTypeUnavailableHint.value) return true
  return false
})

const typePeriods = computed(() => {
  if (!Array.isArray(props.periods) || !props.periods.length) return []
  if (isAuthorityUnavailable.value || !props.activeType) return []
  return props.periods.filter(function (item) {
    if (!item || typeof item !== 'object') return false
    return item.periodType === props.activeType
  })
})

const selectedPeriodKey = computed(
  () => (props.selectedPeriod && props.selectedPeriod.periodKey) || ''
)

watch(
  selectedPeriodKey,
  (val) => {
    localPeriodKey.value = val || ''
  },
  { immediate: true }
)

function displayPeriodLabel(period: DiscoveredPeriod): string {
  if (typeof props.formatLabel === 'function') {
    return props.formatLabel(period)
  }
  return formatHandlingPeriodLabel(period)
}

function onTypeInput(value: unknown) {
  // 已激活按钮不再触发 change；pending 期的空值（无激活类型）绝不是选择。
  if (value !== 'MONTHLY' && value !== 'QUARTERLY') return
  if (value === props.activeType) return
  emit('switch', value)
}

function onPeriodKeyChange(value: unknown) {
  if (controlDisabled.value || isAuthorityUnavailable.value || !props.activeType) {
    localPeriodKey.value = selectedPeriodKey.value
    return
  }
  if (!value || value === selectedPeriodKey.value) {
    localPeriodKey.value = selectedPeriodKey.value
    return
  }
  const found = typePeriods.value.find(function (p) {
    return p.periodKey === value
  })
  if (found) {
    emit('period-change', found)
    void nextTick(function () {
      if (selectedPeriodKey.value !== value) {
        localPeriodKey.value = selectedPeriodKey.value
      }
    })
  } else {
    localPeriodKey.value = selectedPeriodKey.value
  }
}
</script>

<style scoped lang="scss">
.handling-type-switch {
  display: inline-flex;
  align-items: center;
}

.switch-label {
  margin-right: 8px;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}

.period-select-label {
  margin-left: 12px;
  margin-right: 8px;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}

.period-select {
  width: 170px;
}

.switch-state {
  margin-left: 10px;
  font-size: var(--font-size-mini);
}

.switch-state.is-pending {
  color: var(--perf-neutral-text);
}

.switch-state.is-hint {
  color: var(--perf-warning-hint);
}
</style>
