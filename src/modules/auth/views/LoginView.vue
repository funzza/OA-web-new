<template>
  <div class="login-page">
    <!-- 品牌侧：公路图 + 字标，窄屏下收成顶部横幅 -->
    <section class="login-visual" aria-label="企业形象">
      <div class="visual-overlay" />
      <div class="login-brand">
        <BrandMark size="lg" />
        <div class="brand-text">
          <h1 class="brand-title">宏发路桥 · 协同办公平台</h1>
          <p class="brand-subtitle">笃行实干 · 铺就通途</p>
        </div>
      </div>
    </section>

    <div class="login-panel">
      <div class="login-container">
        <el-card class="login-card" shadow="never">
          <h2 class="card-title">账号登录</h2>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            size="large"
            @keyup.enter="handleLogin"
          >
            <el-form-item label="账号" prop="loginCode">
              <el-input
                v-model.trim="form.loginCode"
                placeholder="请输入用户名 / 账号"
                clearable
                autocomplete="username"
              />
            </el-form-item>

            <el-form-item label="密码" prop="loginPwd">
              <el-input
                v-model="form.loginPwd"
                type="password"
                placeholder="请输入密码"
                show-password
                autocomplete="current-password"
              />
            </el-form-item>

            <div class="login-options">
              <el-checkbox v-model="rememberMe">记住账号</el-checkbox>
              <el-button link type="primary" class="forget-btn" @click="handleForget">
                忘记密码？
              </el-button>
            </div>

            <el-button type="primary" class="submit-btn" :loading="loading" @click="handleLogin">
              登 录
            </el-button>

            <div class="aux-actions">
              <el-button link type="info" @click="handlePreviewRedirect">
                免登录文件预览入口
              </el-button>
            </div>
          </el-form>
        </el-card>

        <footer class="login-footer">
          <p>© 宏发路桥建设有限公司 版权所有</p>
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
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import type { StaffPartTimeJob } from '@/api'
import { swStorage } from '@/core/storage'
import { useAuthStore } from '@/stores/auth'
import BrandMark from '@/components/BrandMark.vue'
import PartTimeJobDialog from '../components/PartTimeJobDialog.vue'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const loading = ref<boolean>(false)
const rememberMe = ref<boolean>(false)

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
  document.title = `${entName}OA协同平台`

  // 临时密码判断 (Login.vue:305-322)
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
  const redirect = route.query.redirect as string | undefined
  const safeRedirect =
    redirect && redirect.startsWith('/') && !redirect.startsWith('/auth/')
      ? redirect
      : '/index/mfindex'
  await router.push(safeRedirect)
}

async function handleLogin(): Promise<void> {
  if (!formRef.value) return
  const valid = await formRef.value.validate().catch(() => false)
  if (!valid) return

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

<style scoped lang="scss">
.login-page {
  min-height: 100vh;
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(420px, 0.85fr);
  background: var(--login-bg);
}

/* 品牌侧：公路图铺底，深蓝渐变保证白字对比度 */
.login-visual {
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 48px 56px;
  background-image: url('@/assets/images/owner-road.jpg');
  background-position: center 30%;
  background-size: cover;
  overflow: hidden;
}

.visual-overlay {
  position: absolute;
  inset: 0;
  background: var(--login-visual-overlay);
}

.login-brand {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--card);
}

.brand-title {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.3;
  letter-spacing: 1px;
  margin: 0;
  color: var(--card);
}

.brand-subtitle {
  font-size: var(--font-size-small);
  color: var(--login-subtitle-text);
  margin: 4px 0 0;
  letter-spacing: 1px;
}

.login-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 24px;
}

.login-container {
  width: 100%;
  max-width: 420px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.login-card {
  border-radius: var(--radius-dialog);
  border: 1px solid var(--login-card-border);
  box-shadow: var(--login-shadow);
  padding: 16px 20px 24px;
  background-color: var(--card);
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.login-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}

.forget-btn {
  font-size: var(--font-size-small);
}

.submit-btn {
  width: 100%;
  height: 44px;
  font-size: var(--font-size-base);
  font-weight: 600;
  letter-spacing: 2px;
}

.aux-actions {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

.login-footer {
  text-align: center;
  color: var(--nav-caption-text);
  font-size: var(--font-size-mini);
}

/* 平板与手机：品牌侧收成顶部横幅，表单在下 */
@media (max-width: 960px) {
  .login-page {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }

  .login-visual {
    align-items: center;
    padding: 28px 24px;
    min-height: 140px;
  }

  .brand-title {
    font-size: 20px;
  }

  .login-panel {
    align-items: flex-start;
    padding: 24px 20px 32px;
  }
}

@media (max-width: 540px) {
  .login-visual {
    padding: 22px 18px;
    min-height: 112px;
  }

  .login-brand {
    gap: 12px;
  }

  .brand-title {
    font-size: 18px;
  }

  .login-panel {
    padding: 18px 16px 28px;
  }

  .login-card {
    padding: 12px 14px 20px;
  }
}
</style>
