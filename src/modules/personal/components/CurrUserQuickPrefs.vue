<script setup lang="ts">
/**
 * 个人中心快捷偏好卡片：安全设置（修改密码）与外观主题偏好（D28 / T-0105 / T-0117 7 主题色卡网格）
 * 约束：零硬编码色值、零裸调 localStorage、主题切换与顶栏共用 useSettingStore
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Lock, Sunny, Moon } from '@element-plus/icons-vue'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import {
  DARK_THEME_PRESETS,
  LIGHT_THEME_PRESETS,
  useSettingStore,
  type ThemePresetId
} from '@/stores/setting'

const router = useRouter()
const settingStore = useSettingStore()

const isDark = computed(() => settingStore.isDark)
const currentThemeLabel = computed(() => settingStore.currentThemeMeta.label)

function handleSelectTheme(nextTheme: ThemePresetId): void {
  if (settingStore.theme === nextTheme) return
  applyThemeWithTransition(() => {
    settingStore.setTheme(nextTheme)
  })
}

function handleGoChangePwd(): void {
  void router.push('/system/change')
}
</script>

<template>
  <div class="quick-prefs-grid" aria-label="安全设置与外观偏好">
    <!-- 安全设置快捷卡片 -->
    <section class="pref-card">
      <div class="pref-card-head">
        <span class="pref-icon pref-icon--security" aria-hidden="true">
          <el-icon><Lock /></el-icon>
        </span>
        <div class="pref-title-group">
          <h4 class="pref-title">安全设置</h4>
          <p class="pref-desc">建议定期更换登录密码，长度不少于 8 位且包含两类字符</p>
        </div>
      </div>

      <div class="pref-card-footer">
        <span class="pref-status-text">账号安全校验正常</span>
        <el-button type="primary" plain size="small" @click="handleGoChangePwd">
          修改登录密码
        </el-button>
      </div>
    </section>

    <!-- 外观偏好快捷卡片（7 套浅/深主题紧凑色卡网格） -->
    <section class="pref-card">
      <div class="pref-card-head">
        <span class="pref-icon pref-icon--appearance" aria-hidden="true">
          <el-icon>
            <Moon v-if="isDark" />
            <Sunny v-else />
          </el-icon>
        </span>
        <div class="pref-title-group">
          <div class="pref-title-row">
            <h4 class="pref-title">外观偏好</h4>
            <span class="pref-current-tag">{{ currentThemeLabel }}</span>
          </div>
          <p class="pref-desc">即时切换 7 套纸墨与经典主题，设置自动保存至当前浏览器</p>
        </div>
      </div>

      <div class="pref-theme-switcher" role="radiogroup" aria-label="界面主题选择">
        <div class="theme-group-row">
          <span class="theme-group-label">浅色雅韵</span>
          <div class="theme-swatch-grid">
            <button
              v-for="preset in LIGHT_THEME_PRESETS"
              :key="preset.id"
              type="button"
              role="radio"
              class="theme-option-btn"
              :class="{ 'is-active': settingStore.theme === preset.id }"
              :aria-checked="settingStore.theme === preset.id"
              :data-theme-id="preset.id"
              :title="`${preset.label}：${preset.description}`"
              @click="handleSelectTheme(preset.id)"
            >
              <span class="option-swatch" aria-hidden="true">
                <span class="swatch-bg" :style="{ background: preset.swatches[0] }" />
                <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
              </span>
              <span class="option-label">{{ preset.label }}</span>
            </button>
          </div>
        </div>

        <div class="theme-group-row">
          <span class="theme-group-label">深色护眼</span>
          <div class="theme-swatch-grid">
            <button
              v-for="preset in DARK_THEME_PRESETS"
              :key="preset.id"
              type="button"
              role="radio"
              class="theme-option-btn"
              :class="{ 'is-active': settingStore.theme === preset.id }"
              :aria-checked="settingStore.theme === preset.id"
              :data-theme-id="preset.id"
              :title="`${preset.label}：${preset.description}`"
              @click="handleSelectTheme(preset.id)"
            >
              <span class="option-swatch" aria-hidden="true">
                <span class="swatch-bg" :style="{ background: preset.swatches[0] }" />
                <span class="swatch-accent" :style="{ background: preset.swatches[1] }" />
              </span>
              <span class="option-label">{{ preset.label }}</span>
            </button>
          </div>
        </div>
      </div>

      <p class="pref-font-license">
        界面排版采用 HarmonyOS Sans SC 字体（遵循华为 HarmonyOS Sans 字体许可协议）
      </p>
    </section>
  </div>
</template>

<style scoped lang="scss">
.quick-prefs-grid {
  display: grid;
  grid-template-columns: minmax(260px, 0.9fr) minmax(340px, 1.35fr);
  gap: 14px;
  margin-top: 18px;

  @media (max-width: 960px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.pref-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  border-radius: var(--radius-tile);
  background: var(--surface-2);
  border: 1px solid var(--line-soft);
}

.pref-card-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.pref-icon {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-button);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  font-size: 17px;

  &--security {
    background: var(--icon-blue-bg);
    color: var(--blue);
  }

  &--appearance {
    background: var(--icon-indigo-bg);
    color: var(--icon-indigo-text);
  }
}

.pref-title-group {
  flex: 1;
  min-width: 0;
}

.pref-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.pref-title {
  margin: 0 0 4px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);

  .pref-title-row & {
    margin-bottom: 0;
  }
}

.pref-current-tag {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--blue-pale);
  color: var(--nav-active-text);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}

.pref-desc {
  margin: 0;
  font-size: var(--font-size-mini);
  line-height: 1.5;
  color: var(--muted);
}

.pref-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--line-soft);
}

.pref-status-text {
  font-size: var(--font-size-mini);
  color: var(--green-dark-2);
}

.pref-theme-switcher {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.theme-group-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.theme-group-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
}

.theme-swatch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 6px;
}

.theme-option-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background: var(--card);
  color: var(--text-2);
  font-size: var(--font-size-mini);
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);

  &:hover {
    border-color: var(--blue-light-5);
    color: var(--text);
  }

  &.is-active {
    background: var(--blue-pale);
    border-color: var(--blue);
    color: var(--nav-active-text);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}

.option-swatch {
  position: relative;
  width: 16px;
  height: 16px;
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
  width: 7px;
  height: 7px;
  border-radius: 50%;
  border: 1px solid var(--card);
}

.option-label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pref-font-license {
  margin: 0;
  padding-top: 8px;
  border-top: 1px solid var(--line-soft);
  font-size: var(--font-size-mini);
  line-height: 1.5;
  color: var(--muted);
}
</style>
