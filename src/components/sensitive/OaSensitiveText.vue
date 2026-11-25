<script lang="ts">
/**
 * 敏感隐私字段只读脱敏展示组件（T-0083 · SEC-034 ~ SEC-036）
 *
 * 工程边界（严禁污染入库）：
 * - 仅用于纯只读表格列、详情面板或流程只读字段展示；
 * - 严禁绑定任何编辑表单或查询栏 v-model，严禁修改上游源数据；
 * - 默认渲染脱敏态，按需点击显隐切换，路由/字段值变更及卸载自动复位。
 */

export type SensitiveFieldType = 'idCard' | 'bankCard' | 'phone' | 'salary'

/** 按敏感字段类型生成只读掩码文案（零副作用，不修改原值） */
export function maskSensitiveValue(
  raw: string | number | null | undefined,
  type: SensitiveFieldType
): string {
  if (raw === null || raw === undefined) return ''
  const trimmed = String(raw).trim()
  if (!trimmed) return ''

  if (type === 'salary') {
    // 薪资不泄露位数与量级，统一固定四星掩码
    return '****'
  }

  if (type === 'idCard') {
    const len = trimmed.length
    if (len >= 11) {
      return `${trimmed.slice(0, 6)}${'*'.repeat(len - 10)}${trimmed.slice(-4)}`
    }
    if (len >= 8) {
      return `${trimmed.slice(0, 3)}${'*'.repeat(len - 7)}${trimmed.slice(-4)}`
    }
    if (len >= 4) {
      return `${trimmed.slice(0, 1)}${'*'.repeat(len - 2)}${trimmed.slice(-1)}`
    }
    return '*'.repeat(len)
  }

  if (type === 'bankCard') {
    const compact = trimmed.replace(/\s+/g, '')
    const len = compact.length
    if (len >= 12) {
      return `${compact.slice(0, 4)}${'*'.repeat(len - 8)}${compact.slice(-4)}`
    }
    if (len >= 8) {
      return `${compact.slice(0, 2)}${'*'.repeat(len - 4)}${compact.slice(-2)}`
    }
    if (len >= 4) {
      return `${compact.slice(0, 1)}${'*'.repeat(len - 2)}${compact.slice(-1)}`
    }
    return '*'.repeat(len)
  }

  // phone：标准 11 位手机号保留前 3 后 4，其余长度按安全比例遮蔽
  const len = trimmed.length
  if (len >= 11) {
    return `${trimmed.slice(0, 3)}${'*'.repeat(len - 7)}${trimmed.slice(-4)}`
  }
  if (len >= 7) {
    return `${trimmed.slice(0, 2)}${'*'.repeat(len - 4)}${trimmed.slice(-2)}`
  }
  if (len >= 4) {
    return `${trimmed.slice(0, 1)}${'*'.repeat(len - 2)}${trimmed.slice(-1)}`
  }
  return '*'.repeat(len)
}
</script>

<script setup lang="ts">
import { computed, getCurrentInstance, onBeforeUnmount, ref, watch } from 'vue'
import { Hide, View } from '@element-plus/icons-vue'
import { subscribePrintLifecycle } from '@/core/platform'

const props = withDefaults(
  defineProps<{
    value?: string | number | null
    type: SensitiveFieldType
    emptyText?: string
    unit?: string
  }>(),
  {
    value: null,
    emptyText: '—',
    unit: ''
  }
)

const TYPE_LABELS: Record<SensitiveFieldType, string> = {
  idCard: '身份证号',
  bankCard: '银行账号',
  phone: '联系电话',
  salary: '薪资'
}

const revealed = ref(false)
const isPrinting = ref(false)
const valueElRef = ref<HTMLSpanElement | null>(null)

/** 兼容后端 Jackson2Object null -> "" 序列化约定：空串/null/undefined 视为无值，保留数字 0 */
const rawText = computed(() => {
  if (props.value === null || props.value === undefined) return ''
  return String(props.value).trim()
})

const isEmpty = computed(() => rawText.value === '')

const printText = computed(() => {
  if (isEmpty.value) return props.emptyText
  return props.unit ? `${rawText.value} ${props.unit}` : rawText.value
})

const screenText = computed(() => {
  if (isEmpty.value) return props.emptyText
  const text = revealed.value ? rawText.value : maskSensitiveValue(rawText.value, props.type)
  return props.unit ? `${text} ${props.unit}` : text
})

const displayText = computed(() => (isPrinting.value ? printText.value : screenText.value))

const toggleLabel = computed(() => {
  const label = TYPE_LABELS[props.type]
  return revealed.value ? `隐藏${label}` : `显示${label}`
})

function toggleReveal(): void {
  if (isEmpty.value) return
  revealed.value = !revealed.value
}

// 接入平台打印生命周期：仅在打印期间同步切换文本节点为完整明文，屏幕态 DOM 绝不常驻隐藏明文副本；
// 同步写回 valueElRef.textContent 确保 window.print() 同步阻塞与 Ctrl+P 快照均 100% 呈现完整明文并瞬间还原。
const stopPrintLifecycle = subscribePrintLifecycle((printing) => {
  isPrinting.value = printing
  if (valueElRef.value) {
    valueElRef.value.textContent = printing ? printText.value : screenText.value
  }
})

// 源值或脱敏类型切换时立即复位为掩码态，防止表格复用/记录切换造成明文残留
watch(
  () => [props.value, props.type] as const,
  () => {
    revealed.value = false
  }
)

// 路由切换时自动复位为掩码态（经全局 $route 响应追踪：独立挂载零告警，且不耦合 vue-router 内部符号）
const instance = getCurrentInstance()
const globalProps = instance?.appContext.config.globalProperties
if (globalProps && '$route' in globalProps) {
  watch(
    () => globalProps.$route?.fullPath,
    () => {
      revealed.value = false
    }
  )
}

onBeforeUnmount(() => {
  stopPrintLifecycle()
  isPrinting.value = false
  revealed.value = false
})
</script>

<template>
  <span
    class="oa-sensitive-text"
    :class="{ 'is-empty': isEmpty, 'is-revealed': revealed, 'is-printing': isPrinting }"
  >
    <span ref="valueElRef" class="oa-sensitive-value" v-text="displayText" />
    <button
      v-if="!isEmpty"
      type="button"
      class="oa-sensitive-toggle"
      :aria-label="toggleLabel"
      :aria-pressed="revealed"
      :title="toggleLabel"
      @click.stop="toggleReveal"
    >
      <Hide v-if="revealed" class="oa-sensitive-icon" aria-hidden="true" />
      <View v-else class="oa-sensitive-icon" aria-hidden="true" />
    </button>
  </span>
</template>

<style scoped lang="scss">
.oa-sensitive-text {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  vertical-align: middle;

  &.is-empty {
    color: var(--muted);
  }
}

.oa-sensitive-value {
  font-family: var(--font-family-num);
  font-variant-numeric: tabular-nums;
  word-break: break-all;
}

.oa-sensitive-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-checkbox);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  flex-shrink: 0;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--blue);
    background-color: var(--blue-pale);
  }

  &:focus-visible {
    outline: 2px solid var(--blue);
    outline-offset: 1px;
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
}

.oa-sensitive-icon {
  width: 14px;
  height: 14px;
  display: block;
}

@media print {
  .oa-sensitive-toggle {
    display: none !important;
  }
}
</style>
