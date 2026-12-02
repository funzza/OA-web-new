<script setup lang="ts">
/**
 * 个人中心快捷偏好卡片：安全设置（修改密码）、四档界面字号比例选择卡与 7 套外观主题色卡网格
 * 依据：D28 / T-0105 / T-0117 / T-0119
 * 约束：零硬编码色值、零裸调 localStorage、主题与比例切换与顶栏共用 useSettingStore
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Lock, Sunny, Moon } from '@element-plus/icons-vue'
import { applyThemeWithTransition } from '@/core/utils/themeTransition'
import {
  DARK_THEME_PRESETS,
  LIGHT_THEME_PRESETS,
  UI_SCALE_PRESETS,
  useSettingStore,
  type ThemePresetId,
  type UiScalePresetId
} from '@/stores/setting'

const router = useRouter()
const settingStore = useSettingStore()

const isDark = computed(() => settingStore.isDark)
const currentThemeLabel = computed(() => settingStore.currentThemeMeta.label)
const currentUiScaleMeta = computed(() => settingStore.currentUiScaleMeta)

function handleSelectScale(nextScale: UiScalePresetId): void {
  if (settingStore.uiScale === nextScale) return
  settingStore.setUiScale(nextScale)
}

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

    <!-- 外观偏好快捷卡片（上方四档字号比例选择卡 + 下方 7 套浅/深主题色卡网格） -->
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
          <p class="pref-desc">
            自由调节界面字号与显示比例，并即时切换 7 套纸墨与经典主题，设置自动保存至当前浏览器
          </p>
        </div>
      </div>

      <!-- 界面字号与显示比例四档选择卡 -->
      <div class="pref-scale-switcher" role="radiogroup" aria-label="界面字号与显示比例">
        <div class="scale-group-head">
          <span class="scale-group-label-wrap">
            <span class="scale-group-aa" aria-hidden="true">Aa</span>
            <span class="theme-group-label">界面字号与显示比例</span>
          </span>
          <span class="scale-current-hint oa-num">
            {{ currentUiScaleMeta.ratioLabel }} {{ currentUiScaleMeta.label }}
          </span>
        </div>

        <div class="scale-card-grid">
          <button
            v-for="preset in UI_SCALE_PRESETS"
            :key="preset.id"
            type="button"
            role="radio"
            class="scale-option-card"
            :class="{ 'is-active': settingStore.uiScale === preset.id }"
            :aria-checked="settingStore.uiScale === preset.id"
            :data-scale-id="preset.id"
            @click="handleSelectScale(preset.id)"
          >
            <span class="scale-card-top">
              <span class="scale-card-ratio oa-num">{{ preset.ratioLabel }}</span>
              <span class="scale-card-label">{{ preset.label }}</span>
            </span>
            <span class="scale-card-desc">{{ preset.description }}</span>
          </button>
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

<style scoped lang="scss" src="./curr-user-quick-prefs.scss"></style>
