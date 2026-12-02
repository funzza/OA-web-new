<template>
  <div class="login-page">
    <!-- 左侧品牌视觉区：每日一景工程实景展示（含 LQIP、避瑕裁切与加载失败矢量兜底） -->
    <LoginPhotoShowcase />

    <!-- 右侧登录表单面板 -->
    <div class="login-panel">
      <button
        type="button"
        class="login-theme-toggle"
        :aria-label="themeToggleLabel"
        :title="themeToggleLabel"
        @click="handleToggleTheme"
      >
        <svg v-if="settingStore.isDark" class="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4.2" />
          <path
            d="M12 2.8v2.2M12 19v2.2M4.8 4.8l1.6 1.6M17.6 17.6l1.6 1.6M2.8 12H5M19 12h2.2M4.8 19.2l1.6-1.6M17.6 6.4l1.6-1.6"
          />
        </svg>
        <svg v-else class="theme-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.2 14.8A8.2 8.2 0 1 1 9.2 3.8a6.4 6.4 0 0 0 11 11z" />
        </svg>
        <span>{{ settingStore.isDark ? '澄空浅色' : '星夜深色' }}</span>
      </button>

      <div class="login-container">
        <div class="login-card" :class="{ 'is-shaking': formShake }">
          <div class="card-eyebrow">Welcome back</div>
          <h2 class="card-title">账号登录</h2>
          <p class="card-sub">使用 OA 账号登录；兼职多岗位人员登录后选择岗位</p>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            size="large"
            class="login-form"
            @keyup.enter="handleLogin"
          >
            <el-form-item label="账号" prop="loginCode">
              <el-input
                v-model.trim="form.loginCode"
                placeholder="请输入用户名 / 账号"
                clearable
                autocomplete="username"
              >
                <template #prefix>
                  <svg class="field-prefix-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="8" r="3.6" />
                    <path d="M5 19.5c.8-3.4 3.4-5.2 7-5.2s6.2 1.8 7 5.2" />
                  </svg>
                </template>
              </el-input>
            </el-form-item>

            <el-form-item label="密码" prop="loginPwd">
              <el-input
                v-model="form.loginPwd"
                type="password"
                placeholder="请输入密码"
                show-password
                autocomplete="current-password"
                @keydown="handlePasswordKeyState"
                @keyup="handlePasswordKeyState"
                @blur="capsLockOn = false"
              >
                <template #prefix>
                  <svg class="field-prefix-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.5" />
                    <path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7" />
                  </svg>
                </template>
              </el-input>
              <p v-if="capsLockOn" class="caps-tip" role="alert">
                <svg class="caps-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 4.5 5 12h4.2v4.5h5.6V12H19z" />
                  <path d="M9.2 19.5h5.6" />
                </svg>
                <span>大写锁定已开启</span>
              </p>
            </el-form-item>

            <div class="login-options">
              <el-checkbox v-model="rememberMe">记住账号</el-checkbox>
              <el-button link type="primary" class="forget-btn" @click="handleForget">
                忘记密码？
              </el-button>
            </div>

            <el-button type="primary" class="submit-btn" :loading="loading" @click="handleLogin">
              <span>{{ loading ? '登录中…' : '登 录' }}</span>
              <svg v-if="!loading" class="submit-arrow" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
              </svg>
            </el-button>

            <div class="login-divider">
              <span>或</span>
            </div>

            <button type="button" class="preview-entry-btn" @click="handlePreviewRedirect">
              <svg class="preview-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" />
                <path d="M14 3.5v5h5" />
                <path d="M8.5 12.5h7M8.5 16h5" />
              </svg>
              <span>免登录文件预览入口</span>
            </button>
          </el-form>
        </div>

        <footer class="login-footer">
          <p>© 江西省宏发路桥建筑工程有限公司 版权所有</p>
          <p>推荐使用 Chrome / Edge 新版或 360 浏览器极速模式</p>
        </footer>
      </div>
    </div>

    <!-- 兼职多岗位选岗弹窗 (LI-049) -->
    <PartTimeJobDialog
      v-model:visible="partTimeDialogVisible"
      :jobs="partTimeJobs"
      :loading="loading"
      @confirm="handleSelectJobConfirm"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type { StaffPartTimeJob } from '@/api'
import { setPageTitle } from '@/core/platform'
import { swStorage } from '@/core/storage'
import { sanitizeRedirect } from '@/core/utils/safeRedirect'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import LoginPhotoShowcase from '../components/LoginPhotoShowcase.vue'
import PartTimeJobDialog from '../components/PartTimeJobDialog.vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const formRef = ref<FormInstance>()
const loading = ref<boolean>(false)
const rememberMe = ref<boolean>(false)
const capsLockOn = ref<boolean>(false)
const formShake = ref<boolean>(false)
let shakeTimer: ReturnType<typeof setTimeout> | null = null

const form = reactive({
  loginCode: '',
  loginPwd: ''
})

const rules: FormRules = {
  loginCode: [{ required: true, message: '账号不能为空', trigger: 'blur' }],
  loginPwd: [{ required: true, message: '密码不能为空', trigger: 'blur' }]
}

// 兼职多岗位选岗状态
const partTimeDialogVisible = ref<boolean>(false)
const partTimeJobs = ref<StaffPartTimeJob[]>([])

const themeToggleLabel = computed<string>(() =>
  settingStore.isDark ? '切换为澄空浅色主题' : '切换为星夜深色主题'
)

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function handleToggleTheme(): void {
  const applyToggle = (): void => {
    settingStore.toggleTheme()
  }

  if (typeof document === 'undefined' || prefersReducedMotion()) {
    applyToggle()
    return
  }

  if (typeof document.startViewTransition === 'function') {
    try {
      document.startViewTransition(applyToggle)
      return
    } catch {
      // 浏览器异常降级瞬切
    }
  }

  applyToggle()
}

onMounted(() => {
  const status = swStorage.get<string>('rememberStatus')
  if (status === 'accepted') {
    rememberMe.value = true
    const savedCode = swStorage.get<string>('loginCode')
    if (savedCode) {
      form.loginCode = savedCode
    }
  } else {
    rememberMe.value = false
  }
})

onBeforeUnmount(() => {
  if (shakeTimer !== null) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
})

function handlePasswordKeyState(event: Event | KeyboardEvent): void {
  if (event instanceof KeyboardEvent && typeof event.getModifierState === 'function') {
    capsLockOn.value = event.getModifierState('CapsLock')
  }
}

function triggerFormShake(): void {
  if (shakeTimer !== null) {
    clearTimeout(shakeTimer)
    shakeTimer = null
  }
  formShake.value = false
  void nextTick(() => {
    formShake.value = true
    shakeTimer = setTimeout(() => {
      formShake.value = false
      shakeTimer = null
    }, 480)
  })
}

function saveRememberCode(): void {
  const status = rememberMe.value ? 'accepted' : 'not_accepted'
  swStorage.set('rememberStatus', status)
  if (rememberMe.value && form.loginCode) {
    swStorage.set('loginCode', form.loginCode)
  } else {
    swStorage.remove('loginCode')
  }
}

async function postLoginSuccess(): Promise<void> {
  const [currentUser] = await Promise.all([authStore.fetchCurrentUser(), authStore.fetchNavMenus()])

  const entName = currentUser?.entShortName || ''
  setPageTitle(`${entName}OA协同平台`)

  // 临时密码判断
  if (authStore.isTemporary === true) {
    const days = authStore.lastChgPwdTime
    const tip =
      days !== null && days !== undefined && Number(days) > 0
        ? `自您上次更改密码时间已过去${days}天，为保障系统数据安全，请您更改密码后再使用本系统。`
        : '您的密码为初始密码，为保障系统数据安全，请您更改密码后再使用本系统。'
    ElMessage.warning(tip)
    await router.push('/system/change')
    return
  }

  ElMessage.success('登录成功')
  // SEC-020：净化 redirect 参数（阻断 //、/\、控制字符、数组参数崩溃与大小写 /AUTH/ 死循环）
  const safeTarget = sanitizeRedirect(route.query.redirect, '/index/mfindex')
  try {
    await router.push(safeTarget)
  } catch {
    if (safeTarget !== '/index/mfindex') {
      await router.push('/index/mfindex')
    }
  }
}

async function handleLogin(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) {
    triggerFormShake()
    return
  }

  saveRememberCode()
  loading.value = true

  try {
    const result = await authStore.login({
      loginCode: form.loginCode,
      loginPwd: form.loginPwd,
      clientType: 'web'
    })

    if (result.isPartTimeJob && result.jobs && result.jobs.length > 0) {
      partTimeJobs.value = result.jobs
      partTimeDialogVisible.value = true
      return
    }

    await postLoginSuccess()
  } catch {
    // 错误由全局拦截器提示
  } finally {
    loading.value = false
  }
}

async function handleSelectJobConfirm(jobId: number | string): Promise<void> {
  loading.value = true
  try {
    await authStore.selectJobLogin({
      loginCode: form.loginCode,
      partTimeJobId: jobId || 0,
      clientType: 'web'
    })
    partTimeDialogVisible.value = false
    await postLoginSuccess()
  } catch {
    // 拦截器提示
  } finally {
    loading.value = false
  }
}

function handleForget(): void {
  // LI-050: 放弃无效英文模板，给标准轻提示
  ElMessage.info('忘记密码请联系系统管理员重置')
}

function handlePreviewRedirect(): void {
  // LI-043: 免登录文件预览入口
  void router.push('/notLoginOnlineFilePreview/Index')
}
</script>

<style scoped lang="scss" src="./login-view.scss"></style>
<style scoped lang="scss" src="./login-view-responsive.scss"></style>
