<script setup lang="ts">
/**
 * 个人中心快捷偏好卡片：安全设置（修改密码）与外观/消息提醒偏好（D28 / T-0105）
 * 约束：零硬编码色值、零裸调 localStorage、主题切换与顶栏共用 useSettingStore
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Lock, Sunny, Moon } from '@element-plus/icons-vue'
import { DARK_THEME, DEFAULT_THEME, useSettingStore, type ThemePresetId } from '@/stores/setting'

const router = useRouter()
const settingStore = useSettingStore()

const isDark = computed(() => settingStore.isDark)

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function handleSelectTheme(nextTheme: ThemePresetId): void {
  if (settingStore.theme === nextTheme) return

  const applyTheme = (): void => {
    settingStore.setTheme(nextTheme)
  }

  if (typeof document === 'undefined' || prefersReducedMotion()) {
    applyTheme()
    return
  }

  if (typeof document.startViewTransition === 'function') {
    try {
      document.startViewTransition(applyTheme)
      return
    } catch {
      // 异常降级瞬切
    }
  }

  applyTheme()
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

    <!-- 外观偏好快捷卡片 -->
    <section class="pref-card">
      <div class="pref-card-head">
        <span class="pref-icon pref-icon--appearance" aria-hidden="true">
          <el-icon>
            <Moon v-if="isDark" />
            <Sunny v-else />
          </el-icon>
        </span>
        <div class="pref-title-group">
          <h4 class="pref-title">外观偏好</h4>
          <p class="pref-desc">即时切换工作台主题，设置将自动保存至当前浏览器</p>
        </div>
      </div>

      <div class="pref-theme-switcher" role="radiogroup" aria-label="界面主题选择">
        <button
          type="button"
          role="radio"
          class="theme-option-btn"
          :class="{ 'is-active': !isDark }"
          :aria-checked="!isDark"
          @click="handleSelectTheme(DEFAULT_THEME)"
        >
          <el-icon><Sunny /></el-icon>
          <span>澄空浅色</span>
        </button>
        <button
          type="button"
          role="radio"
          class="theme-option-btn"
          :class="{ 'is-active': isDark }"
          :aria-checked="isDark"
          @click="handleSelectTheme(DARK_THEME)"
        >
          <el-icon><Moon /></el-icon>
          <span>星夜深色</span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
.quick-prefs-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 18px;

  @media (max-width: 900px) {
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
  min-width: 0;
}

.pref-title {
  margin: 0 0 4px;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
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
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding: 3px;
  border-radius: var(--radius-button);
  background: var(--seg-bg);
  border: 1px solid var(--line);
}

.theme-option-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--muted);
  font-size: var(--font-size-mini);
  font-weight: 500;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--text);
  }

  &.is-active {
    background: var(--seg-active);
    color: var(--blue);
    font-weight: 600;
    box-shadow: var(--segmented-active-shadow);
  }
}
</style>
