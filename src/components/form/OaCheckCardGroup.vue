<script setup lang="ts">
/**
 * 印章 / 选项多选卡片组（OaCheckCardGroup）
 * 依据：opus-design-system-spec.md §5.4
 * 契约：v-model 与 el-checkbox-group 完全兼容，值为 (string | number)[]；
 *       内置圆章 / 方章 / 椭圆章 SVG 形制映射、朱红盖印微动效、空态提示与只读态兼容。
 */
import { computed } from 'vue'
import { resolveSealShape, type CheckCardOption, type SealShape } from './sealShape'

const props = withDefaults(
  defineProps<{
    modelValue?: Array<string | number>
    options?: CheckCardOption[]
    disabled?: boolean
    readonly?: boolean
    showSealIcon?: boolean
    emptyText?: string
    readonlyEmptyText?: string
    invalid?: boolean
    ariaLabel?: string
  }>(),
  {
    modelValue: () => [],
    options: () => [],
    disabled: false,
    readonly: false,
    showSealIcon: true,
    emptyText: '暂无可选项，请联系管理员检查字典配置',
    readonlyEmptyText: '—',
    invalid: false,
    ariaLabel: '多选卡片组'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: Array<string | number>): void
  (e: 'change', val: Array<string | number>): void
}>()

const normalizedSelectedSet = computed(() => {
  const list = Array.isArray(props.modelValue) ? props.modelValue : []
  return new Set(list.map((item) => String(item)))
})

function isSelected(value: string | number): boolean {
  return normalizedSelectedSet.value.has(String(value))
}

function getOptionShape(option: CheckCardOption): SealShape {
  return resolveSealShape(option.label, option.shape)
}

const readonlySelectedItems = computed(() => {
  const list = Array.isArray(props.modelValue) ? props.modelValue : []
  if (list.length === 0) return []
  const optionMap = new Map<string, CheckCardOption>()
  for (const opt of props.options) {
    optionMap.set(String(opt.value), opt)
  }
  return list.map((val) => {
    const matched = optionMap.get(String(val))
    return {
      key: String(val),
      label: matched ? matched.label : String(val)
    }
  })
})

function toggleOption(option: CheckCardOption): void {
  if (props.disabled || props.readonly || option.disabled) return
  const current = Array.isArray(props.modelValue) ? [...props.modelValue] : []
  const targetKey = String(option.value)
  const existingIndex = current.findIndex((item) => String(item) === targetKey)

  if (existingIndex >= 0) {
    current.splice(existingIndex, 1)
  } else {
    current.push(option.value)
  }

  emit('update:modelValue', current)
  emit('change', current)
}
</script>

<template>
  <!-- 只读态：渲染已选朱红印章胶囊，空态回退 — -->
  <div v-if="props.readonly" class="oa-check-cards-readonly">
    <template v-if="readonlySelectedItems.length > 0">
      <span v-for="item in readonlySelectedItems" :key="item.key" class="readonly-chip">
        <svg
          v-if="props.showSealIcon"
          class="chip-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M9 12l2 2 4-4" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span>{{ item.label }}</span>
      </span>
    </template>
    <span v-else class="readonly-empty">{{ props.readonlyEmptyText }}</span>
  </div>

  <!-- 防御性空态：字典未返回选项时给出清晰提示（防 G-004 类白屏） -->
  <div
    v-else-if="!props.options || props.options.length === 0"
    class="oa-check-cards-empty"
    role="status"
  >
    <svg
      class="empty-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" stroke-linecap="round" />
      <line x1="12" y1="16" x2="12.01" y2="16" stroke-linecap="round" />
    </svg>
    <span>{{ props.emptyText }}</span>
  </div>

  <!-- 可交互多选卡片网格 -->
  <div
    v-else
    class="oa-check-cards"
    :class="{ 'is-invalid': props.invalid, 'is-disabled': props.disabled }"
    role="group"
    :aria-label="props.ariaLabel"
  >
    <button
      v-for="opt in props.options"
      :key="String(opt.value)"
      type="button"
      class="oa-check-card"
      :class="{
        'is-selected': isSelected(opt.value),
        'is-item-disabled': props.disabled || opt.disabled
      }"
      :aria-pressed="isSelected(opt.value)"
      :disabled="props.disabled || opt.disabled"
      @click="toggleOption(opt)"
    >
      <!-- 印章形制图标 -->
      <span v-if="props.showSealIcon" class="card-seal-mark" aria-hidden="true">
        <!-- 圆章（公章/合同/投标） -->
        <svg
          v-if="getOptionShape(opt) === 'round'"
          class="seal-svg"
          viewBox="0 0 36 36"
          fill="none"
          stroke="currentColor"
        >
          <circle cx="18" cy="18" r="15.5" stroke-width="2" />
          <circle cx="18" cy="18" r="12.2" stroke-width="0.9" />
          <path
            d="m18 10.6 2 4.1 4.5.6-3.3 3.1.8 4.5-4-2.1-4 2.1.8-4.5-3.3-3.1 4.5-.6z"
            fill="currentColor"
            stroke="none"
          />
          <path d="M11.5 26h13" stroke-width="1.3" stroke-linecap="round" />
        </svg>

        <!-- 方章（财务/法人） -->
        <svg
          v-else-if="getOptionShape(opt) === 'square'"
          class="seal-svg"
          viewBox="0 0 36 36"
          fill="none"
          stroke="currentColor"
        >
          <rect x="4.5" y="4.5" width="27" height="27" rx="2.5" stroke-width="2" />
          <rect x="8" y="8" width="20" height="20" rx="1" stroke-width="0.9" />
          <path
            d="M11.5 11.5h5v5h-5zM19.5 11.5h5v5h-5zM11.5 19.5h5v5h-5zM19.5 19.5h5v5h-5z"
            fill="currentColor"
            stroke="none"
            opacity="0.85"
          />
        </svg>

        <!-- 椭圆章（发票专用章） -->
        <svg v-else class="seal-svg" viewBox="0 0 36 36" fill="none" stroke="currentColor">
          <ellipse cx="18" cy="18" rx="16" ry="11.5" stroke-width="2" />
          <ellipse cx="18" cy="18" rx="12.6" ry="8.4" stroke-width="0.9" />
          <path d="M11.5 18h13M13.5 14.6h9M13.5 21.4h9" stroke-width="1.4" stroke-linecap="round" />
        </svg>
      </span>

      <span class="card-text">
        <span class="card-label">{{ opt.label }}</span>
        <span v-if="opt.description" class="card-desc">{{ opt.description }}</span>
      </span>

      <!-- 选中角标对勾 -->
      <span class="card-check" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.4">
          <path d="M3.5 8.5l3 3 6-6.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </span>
    </button>
  </div>
</template>

<style scoped lang="scss">
.oa-check-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(186px, 1fr));
  gap: 10px;
  transition: box-shadow var(--motion-base) var(--ease-standard);

  &.is-invalid {
    border-radius: var(--radius-tile);
    box-shadow:
      0 0 0 1px var(--red),
      0 0 0 5px var(--red-soft);
  }
}

.oa-check-card {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-tile);
  background: var(--card);
  color: var(--text-2);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--motion-base) var(--ease-standard),
    background-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard),
    transform var(--motion-fast) var(--ease-out),
    box-shadow var(--motion-base) var(--ease-out);

  &:hover:not(:disabled) {
    border-color: var(--seal-line);
    box-shadow: var(--shadow-2);
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 4px var(--focus-ring);
  }

  &.is-selected {
    border-color: var(--seal);
    background: var(--seal-soft);
    box-shadow: 0 0 0 1px var(--seal) inset;

    .card-seal-mark {
      color: var(--seal);
      transform: rotate(-12deg) scale(1.06);
    }

    .card-check {
      transform: none;
    }
  }

  &.is-item-disabled,
  &:disabled {
    opacity: 0.56;
    cursor: not-allowed;
  }
}

.card-seal-mark {
  width: 36px;
  height: 36px;
  flex: none;
  color: var(--seal-muted);
  transition:
    color var(--motion-base) var(--ease-standard),
    transform var(--motion-slow) var(--ease-spring);
}

.seal-svg {
  width: 36px;
  height: 36px;
  display: block;
}

.card-text {
  min-width: 0;
  flex: 1;
}

.card-label {
  display: block;
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
  line-height: 1.35;
}

.card-desc {
  display: block;
  margin-top: 2px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  line-height: 1.35;
}

.card-check {
  position: absolute;
  top: 0;
  right: 0;
  width: 24px;
  height: 22px;
  border-radius: 0 0 0 var(--radius-button);
  background: var(--seal);
  color: var(--on-primary);
  display: grid;
  place-items: center;
  transform: translate(100%, -100%);
  transition: transform var(--motion-base) var(--ease-spring);

  svg {
    width: 13px;
    height: 13px;
  }
}

.oa-check-cards-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: var(--radius-button);
  border: 1px dashed var(--line-strong);
  background: var(--surface-2);
  color: var(--muted);
  font-size: var(--font-size-caption);

  .empty-icon {
    width: 16px;
    height: 16px;
    flex: none;
    color: var(--warn);
  }
}

.oa-check-cards-readonly {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.readonly-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--seal-soft);
  border: 1px solid var(--seal-line);
  color: var(--seal);
  font-size: var(--font-size-mini);
  font-weight: 600;

  .chip-icon {
    width: 13px;
    height: 13px;
  }
}

.readonly-empty {
  color: var(--muted);
}

@media (max-width: 540px) {
  .oa-check-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .oa-check-card {
    padding: 10px;
    gap: 8px;
  }

  .card-seal-mark,
  .seal-svg {
    width: 28px;
    height: 28px;
  }

  .card-desc {
    display: none;
  }
}
</style>
