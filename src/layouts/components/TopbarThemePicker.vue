<template>
  <el-popover
    v-model:visible="popoverVisible"
    trigger="click"
    placement="bottom-end"
    :width="288"
    popper-class="theme-picker-popper"
  >
    <template #reference>
      <el-button
        circle
        size="default"
        class="theme-toggle-btn"
        data-tour-target="theme"
        :data-theme-mode="settingStore.isDark ? 'dark' : 'light'"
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

    <div class="theme-picker-panel" role="menu" aria-label="选择工作台主题">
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
 * 顶栏 7 套企业主题一键调色盘切换器（T-0117）
 * - 默认 teleported / append-to-body 挂载，支持浅色雅韵（4）与深色护眼（3）清晰分组；
 * - 每项双色预览圆点严格引用 tokens.scss 预定义令牌（零硬编码色值）；
 * - 切换时优先走 View Transitions 240ms 平滑淡化，减弱动效或不支持环境自动瞬切，零冗余 Toast。
 */

import { computed, ref } from 'vue'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import {
  DARK_THEME_PRESETS,
  LIGHT_THEME_PRESETS,
  useSettingStore,
  type ThemePresetId
} from '@/stores/setting'

const settingStore = useSettingStore()
const popoverVisible = ref<boolean>(false)

const currentThemeMeta = computed(() => settingStore.currentThemeMeta)

const triggerLabel = computed<string>(() => `切换外观主题（当前：${currentThemeMeta.value.label}）`)

function handleSelectTheme(id: ThemePresetId): void {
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

<style lang="scss">
.theme-picker-popper.el-popover.el-popper {
  padding: 12px;
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-3);
}

.theme-picker-popper {
  .theme-picker-panel {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .theme-picker-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 4px 6px;
    border-bottom: 1px solid var(--line-soft);
  }

  .theme-picker-title {
    font-size: var(--font-size-caption);
    font-weight: 600;
    color: var(--text);
  }

  .theme-picker-current {
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--blue-pale);
    color: var(--nav-active-text);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.4;
  }

  .theme-picker-group {
    display: flex;
    flex-direction: column;
    gap: 4px;

    &.is-divided {
      padding-top: 8px;
      border-top: 1px solid var(--line-soft);
    }
  }

  .theme-group-title {
    padding: 0 6px 2px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--muted);
  }

  .theme-option-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .theme-picker-item {
    width: 100%;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 7px 8px;
    border: 1px solid transparent;
    border-radius: var(--radius-button);
    background: transparent;
    color: var(--text);
    text-align: left;
    cursor: pointer;
    transition:
      background-color var(--motion-fast) var(--ease-standard),
      border-color var(--motion-fast) var(--ease-standard),
      color var(--motion-fast) var(--ease-standard);

    &:hover {
      background: var(--nav-hover-bg);
    }

    &:focus-visible {
      outline: none;
      border-color: var(--blue);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }

    &.is-active {
      background: var(--blue-pale);
      border-color: var(--blue-light-7);

      .theme-item-name {
        color: var(--nav-active-text);
      }
    }
  }

  .theme-swatch {
    position: relative;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 1px solid var(--line-strong);
    overflow: hidden;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .swatch-bg {
    position: absolute;
    inset: 0;
  }

  .swatch-accent {
    position: relative;
    z-index: 1;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 1.5px solid var(--card);
    box-shadow: var(--shadow-base);
  }

  .theme-item-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .theme-item-name {
    font-size: var(--font-size-caption);
    font-weight: 600;
    line-height: 1.3;
    color: var(--text);
  }

  .theme-item-desc {
    font-size: 11px;
    line-height: 1.3;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .theme-item-check {
    flex-shrink: 0;
    font-size: 13px;
    font-weight: 700;
    color: var(--blue);
  }
}
</style>
