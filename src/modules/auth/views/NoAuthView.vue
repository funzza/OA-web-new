<template>
  <div class="noauth-page">
    <div class="noauth-card">
      <div class="noauth-icon">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="lock-svg"
        >
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      </div>
      <h1 class="noauth-title">抱歉，暂无访问权限</h1>
      <p class="noauth-desc">
        您当前登录的账号暂未开通该页面的访问权限。如需使用，请联系部门管理员或系统管理员进行授权。
      </p>

      <div class="noauth-actions">
        <el-button type="primary" size="large" @click="handleBackHome"> 返回工作台首页 </el-button>
        <el-button size="large" @click="handleReLogin"> 重新登录 </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

function handleBackHome(): void {
  void router.push('/index/mfindex')
}

async function handleReLogin(): Promise<void> {
  await authStore.logout(false)
  void router.push('/auth/login')
}
</script>

<style scoped lang="scss">
.noauth-page {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg);
  padding: 24px;
}

.noauth-card {
  max-width: 480px;
  width: 100%;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-dialog);
  padding: 40px 32px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.noauth-icon {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background-color: var(--pale);
  color: var(--blue);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 20px;
}

.lock-svg {
  width: 32px;
  height: 32px;
}

.noauth-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text);
  margin: 0 0 12px;
}

.noauth-desc {
  font-size: var(--font-size-small);
  color: var(--muted);
  line-height: var(--line-height-base);
  margin: 0 0 28px;
}

.noauth-actions {
  display: flex;
  gap: 16px;
  width: 100%;
  justify-content: center;
}
</style>
