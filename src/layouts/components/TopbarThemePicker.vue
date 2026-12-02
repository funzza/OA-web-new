<template>
  <el-popover
    ref="popoverRef"
    trigger="click"
    placement="bottom-end"
    :width="316"
    popper-class="theme-picker-popper"
    @before-enter="popoverVisible = true"
    @after-leave="popoverVisible = false"
  >
    <template #reference>
      <el-button
        circle
        size="default"
        class="theme-toggle-btn"
        data-tour-target="theme"
        :data-theme-mode="settingStore.isDark ? 'dark' : 'light'"
        :data-ui-scale="settingStore.uiScale"
        :title="triggerLabel"
        :aria-label="triggerLabel"
        :aria-expanded="popoverVisible"
        aria-haspopup="menu"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="theme-toggle-icon"
          aria-hidden="true"
        >
          <path
            d="M12 2.75a9.25 9.25 0 0 0 0 18.5h1.5a2.25 2.25 0 0 0 1.6-3.84 2.1 2.1 0 0 1 1.48-3.58h1.17a3.5 3.5 0 0 0 3.5-3.5C21.25 6.08 17.1 2.75 12 2.75z"
          />
          <circle cx="7.5" cy="10.5" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="10.8" cy="7.2" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="15.2" cy="7.6" r="1.15" fill="currentColor" stroke="none" />
          <circle cx="17.2" cy="11.2" r="1.15" fill="currentColor" stroke="none" />
        </svg>
      </el-button>
    </template>

    <div class="theme-picker-panel" role="menu" aria-label="选择界面字号与外观主题">
      <!-- 顶部：四档无损界面字号比例分段胶囊（点击实时缩放且保留弹层便于连点对比） -->
      <section class="scale-picker-section" aria-label="界面字号比例">
        <div class="scale-picker-header">
          <span class="scale-title-wrap">
            <span class="scale-aa-badge" aria-hidden="true">Aa</span>
            <span class="theme-picker-title">界面字号比例</span>
          </span>
          <span class="theme-picker-current oa-num">
            {{ currentUiScaleMeta.ratioLabel }} {{ currentUiScaleMeta.label }}
          </span>
        </div>

        <div class="scale-segmented" role="radiogroup" aria-label="切换界面字号比例">
          <button
            v-for="preset in UI_SCALE_PRESETS"
            :key="preset.id"
            type="button"
            role="radio"
            class="scale-seg-btn"
            :class="{ 'is-active': settingStore.uiScale === preset.id }"
            :aria-checked="settingStore.uiScale === preset.id"
            :data-scale-id="preset.id"
            :title="`${preset.ratioLabel} ${preset.label} · ${preset.description}`"
            @click="handleSelectScale(preset.id)"
          >
            {{ preset.pillLabel }}
          </button>
        </div>
      </section>

      <div class="theme-picker-header">
        <span class="theme-picker-title">外观主题</span>
        <span class="theme-picker-current">{{ currentThemeMeta.label }}</span>
      </div>

      <section class="theme-picker-group" aria-label="浅色雅韵主题">
        <div class="theme-group-title">浅色雅韵（{{ LIGHT_THEME_PRESETS.length }}）</div>
        <div class="theme-option-list">
          <button
            v-for="preset in LIGHT_THEME_PRESETS"
            :key="preset.id"
            type="button"
            role="menuitemradio"
            class="theme-picker-item"
            :class="{ 'is-active': settingStore.theme === preset.id }"
            :aria-checked="settingStore.theme === preset.id"
            :data-theme-id="preset.id"
            @click="handleSelectTheme(preset.id)"
          >
            <span class="theme-swatch" aria-hidden="true">
              <span class="swatch-bg" :style="{ background: preset.swatches[0] }" />
              <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
            </span>
            <span class="theme-item-copy">
              <span class="theme-item-name">{{ preset.label }}</span>
              <span class="theme-item-desc">{{ preset.description }}</span>
            </span>
            <span
              v-if="settingStore.theme === preset.id"
              class="theme-item-check"
              aria-hidden="true"
            >
              ✓
            </span>
          </button>
        </div>
      </section>

      <section class="theme-picker-group is-divided" aria-label="深色护眼主题">
        <div class="theme-group-title">深色护眼（{{ DARK_THEME_PRESETS.length }}）</div>
        <div class="theme-option-list">
          <button
            v-for="preset in DARK_THEME_PRESETS"
            :key="preset.id"
            type="button"
            role="menuitemradio"
            class="theme-picker-item"
            :class="{ 'is-active': settingStore.theme === preset.id }"
            :aria-checked="settingStore.theme === preset.id"
            :data-theme-id="preset.id"
            @click="handleSelectTheme(preset.id)"
          >
            <span class="theme-swatch" aria-hidden="true">
              <span class="swatch-bg" :style="{ background: preset.swatches[0] }" />
              <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
            </span>
            <span class="theme-item-copy">
              <span class="theme-item-name">{{ preset.label }}</span>
              <span class="theme-item-desc">{{ preset.description }}</span>
            </span>
            <span
              v-if="settingStore.theme === preset.id"
              class="theme-item-check"
              aria-hidden="true"
            >
              ✓
            </span>
          </button>
        </div>
      </section>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
/**
 * 顶栏「主题与字号」一体化调色盘切换器（T-0117 / T-0119）
 * - 默认 teleported / append-to-body 挂载，上方四档界面字号比例分段胶囊，下方 7 套浅/深主题分组；
 * - 点击字号比例即时写入 html[data-scale] 并保持弹层展开，方便用户连点对比手感；
 * - 切换主题优先走 View Transitions 240ms 平滑淡化，减弱动效或不支持环境自动瞬切，零冗余 Toast。
 */

import { computed, ref } from 'vue'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import {
  DARK_THEME_PRESETS,
  LIGHT_THEME_PRESETS,
  UI_SCALE_PRESETS,
  useSettingStore,
  type ThemePresetId,
  type UiScalePresetId
} from '@/stores/setting'

interface PopoverExpose {
  hide?: () => void
}

const settingStore = useSettingStore()
const popoverRef = ref<PopoverExpose | null>(null)
const popoverVisible = ref<boolean>(false)

const currentThemeMeta = computed(() => settingStore.currentThemeMeta)
const currentUiScaleMeta = computed(() => settingStore.currentUiScaleMeta)

const triggerLabel = computed<string>(
  () =>
    `切换外观主题与字号（当前：${currentThemeMeta.value.label} · ${currentUiScaleMeta.value.ratioLabel}）`
)

function handleSelectScale(id: UiScalePresetId): void {
  if (settingStore.uiScale === id) return
  settingStore.setUiScale(id)
}

function handleSelectTheme(id: ThemePresetId): void {
  popoverRef.value?.hide?.()
  popoverVisible.value = false
  if (settingStore.theme === id) return
  applyThemeWithTransition(() => {
    settingStore.setTheme(id)
  })
}
</script>

<style scoped lang="scss">
.theme-toggle-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-color: var(--line);
  color: var(--muted);

  &:hover,
  &:focus-visible {
    color: var(--blue);
    border-color: var(--blue-light-7);
    background-color: var(--pale);
  }
}

.theme-toggle-icon {
  width: 16px;
  height: 16px;
}
</style>

<style lang="scss" src="./topbar-theme-picker.scss"></style>
