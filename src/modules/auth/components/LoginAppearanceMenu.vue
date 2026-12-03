<template>
  <el-dropdown
    class="login-theme-dropdown"
    trigger="click"
    placement="bottom-end"
    popper-class="login-theme-dropdown-popper"
    @command="handleSelectTheme"
  >
    <button
      type="button"
      class="login-theme-toggle"
      :aria-label="appearanceToggleLabel"
      :title="appearanceToggleLabel"
    >
      <span class="login-theme-swatch" aria-hidden="true">
        <span class="swatch-base" :style="{ background: currentThemeMeta.swatches[0] }" />
        <span class="swatch-accent" :style="{ background: currentThemeMeta.swatches[1] }" />
      </span>
      <span class="login-theme-label">{{ currentThemeMeta.label }}</span>
      <span class="login-scale-badge oa-num">{{ currentUiScaleMeta.ratioLabel }}</span>
      <svg class="theme-caret" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path
          fill-rule="evenodd"
          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
          clip-rule="evenodd"
        />
      </svg>
    </button>

    <template #dropdown>
      <el-dropdown-menu class="login-theme-menu">
        <!-- 顶部：四档界面字号比例快捷行（点击即刻切换，不破坏下方 7 套主题菜单项结构） -->
        <div class="login-scale-section" role="radiogroup" aria-label="界面字号比例">
          <div class="login-scale-head">
            <span class="login-scale-title-wrap">
              <span class="login-scale-aa" aria-hidden="true">Aa</span>
              <span class="login-scale-title">界面字号</span>
            </span>
            <span class="login-scale-current oa-num">
              {{ currentUiScaleMeta.ratioLabel }} {{ currentUiScaleMeta.label }}
            </span>
          </div>
          <div class="login-scale-row">
            <button
              v-for="preset in UI_SCALE_PRESETS"
              :key="preset.id"
              type="button"
              role="radio"
              class="login-scale-btn"
              :class="{ 'is-active': settingStore.uiScale === preset.id }"
              :aria-checked="settingStore.uiScale === preset.id"
              :data-scale-id="preset.id"
              :title="`${preset.ratioLabel} ${preset.label} · ${preset.description}`"
              @click.stop="handleSelectScale(preset.id)"
            >
              <span class="scale-btn-ratio oa-num">{{ preset.ratioLabel }}</span>
              <span class="scale-btn-label">{{ preset.label }}</span>
            </button>
          </div>
        </div>

        <div class="login-theme-group-label is-divided">
          浅色雅韵（{{ LIGHT_THEME_PRESETS.length }}）
        </div>
        <el-dropdown-item
          v-for="preset in LIGHT_THEME_PRESETS"
          :key="preset.id"
          :command="preset.id"
          :class="{ 'is-active': settingStore.theme === preset.id }"
        >
          <span class="dropdown-theme-row">
            <span class="dropdown-swatch" aria-hidden="true">
              <span class="swatch-base" :style="{ background: preset.swatches[0] }" />
              <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
            </span>
            <span class="dropdown-theme-text">
              <span class="dropdown-theme-name">{{ preset.label }}</span>
              <span class="dropdown-theme-desc">{{ preset.description }}</span>
            </span>
            <span v-if="settingStore.theme === preset.id" class="dropdown-theme-check">✓</span>
          </span>
        </el-dropdown-item>

        <div class="login-theme-group-label is-divided">
          深色护眼（{{ DARK_THEME_PRESETS.length }}）
        </div>
        <el-dropdown-item
          v-for="preset in DARK_THEME_PRESETS"
          :key="preset.id"
          :command="preset.id"
          :class="{ 'is-active': settingStore.theme === preset.id }"
        >
          <span class="dropdown-theme-row">
            <span class="dropdown-swatch" aria-hidden="true">
              <span class="swatch-base" :style="{ background: preset.swatches[0] }" />
              <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
            </span>
            <span class="dropdown-theme-text">
              <span class="dropdown-theme-name">{{ preset.label }}</span>
              <span class="dropdown-theme-desc">{{ preset.description }}</span>
            </span>
            <span v-if="settingStore.theme === preset.id" class="dropdown-theme-check">✓</span>
          </span>
        </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup lang="ts">
/**
 * 登录页右上角外观与字号比例下拉菜单（T-0117 / T-0119）
 * 抽离自 LoginView 以维持主视图精简（≤360 行）；顶部集成四档字号比例快捷行，下方承接 7 套主题。
 */

import { computed } from 'vue'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import {
  DARK_THEME_PRESETS,
  isThemePreset,
  LIGHT_THEME_PRESETS,
  UI_SCALE_PRESETS,
  useSettingStore,
  type UiScalePresetId
} from '@/stores/setting'

const settingStore = useSettingStore()

const currentThemeMeta = computed(() => settingStore.currentThemeMeta)
const currentUiScaleMeta = computed(() => settingStore.currentUiScaleMeta)

const appearanceToggleLabel = computed<string>(
  () =>
    `切换外观主题与字号（当前：${currentThemeMeta.value.label} · ${currentUiScaleMeta.value.ratioLabel}）`
)

function handleSelectScale(id: UiScalePresetId): void {
  if (settingStore.uiScale === id) return
  settingStore.setUiScale(id)
}

function handleSelectTheme(command: string | number | object): void {
  if (typeof command !== 'string' || !isThemePreset(command)) return
  if (settingStore.theme === command) return
  applyThemeWithTransition(() => {
    settingStore.setTheme(command)
  })
}
</script>

<style scoped lang="scss">
.login-theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 4px 12px 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--login-capsule-border);
  background: var(--login-capsule-bg-fallback);
  color: var(--login-capsule-text);
  font-size: var(--font-size-mini);
  font-weight: 500;
  cursor: pointer;
  transition:
    border-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    transform var(--motion-press) var(--ease-out);

  @supports (backdrop-filter: blur(12px)) {
    background: var(--login-capsule-bg);
    backdrop-filter: blur(12px) saturate(140%);
    -webkit-backdrop-filter: blur(12px) saturate(140%);
  }

  &:hover {
    background: var(--login-capsule-hover-bg);
    border-color: var(--login-capsule-text);
    color: var(--login-capsule-text);
  }

  &:active {
    transform: scale(0.98);
  }
}

.login-theme-swatch {
  position: relative;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1px solid var(--login-capsule-border);
  overflow: hidden;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;

  .swatch-base {
    position: absolute;
    inset: 0;
  }

  .swatch-accent {
    position: relative;
    z-index: 1;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    border: 1px solid var(--login-capsule-text);
  }
}

.login-scale-badge {
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--login-capsule-badge-bg);
  border: 1px solid transparent;
  color: var(--login-capsule-badge-text);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.3;
}

.theme-caret {
  width: 14px;
  height: 14px;
  color: var(--login-capsule-caret);
  flex-shrink: 0;
}
</style>
