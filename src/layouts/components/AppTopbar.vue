<template>
  <header class="app-topbar no-print">
    <div class="topbar-left">
      <!-- 移动端/平板侧栏触发按钮 -->
      <el-button class="mobile-menu-btn" circle size="small" @click="emit('toggleDrawer')">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          class="menu-svg"
        >
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <line x1="3" y1="18" x2="21" y2="18" />
        </svg>
      </el-button>

      <!-- 动态面包屑 -->
      <el-breadcrumb separator="/" class="topbar-breadcrumb">
        <el-breadcrumb-item :to="{ path: '/index/mfindex' }"> 首页 </el-breadcrumb-item>
        <template v-if="breadcrumbs.length > 0">
          <el-breadcrumb-item
            v-for="(item, idx) in breadcrumbs"
            :key="idx"
            :to="item.path ? { path: item.path } : undefined"
          >
            {{ item.name }}
          </el-breadcrumb-item>
        </template>
        <el-breadcrumb-item v-else-if="currentTitle && currentTitle !== '首页'">
          {{ currentTitle }}
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <div class="topbar-right">
      <!-- 双模式问题报错 / 优化建议入口（T-0074） -->
      <el-tooltip content="问题报错 / 优化建议" placement="bottom">
        <el-button
          circle
          size="default"
          class="feedback-trigger-btn"
          aria-label="问题报错 / 优化建议"
          @click="openFeedbackDialog"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            class="feedback-icon"
          >
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="15" x2="12.01" y2="15" />
          </svg>
        </el-button>
      </el-tooltip>

      <!-- 未读站内消息下拉 -->
      <TopbarMessagePopover ref="messagePopoverRef" />

      <div class="topbar-divider" />

      <!-- 用户信息与偏好设置下拉 -->
      <el-dropdown trigger="click" @command="handleUserCommand">
        <div class="user-trigger" role="button" tabindex="0">
          <img
            v-if="avatarUrl"
            :src="avatarUrl"
            class="user-avatar-img"
            alt="用户头像"
            @error="avatarLoadError = true"
          />
          <div v-else class="user-avatar-fallback">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              class="avatar-icon"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          </div>
          <span class="user-display-name">{{ userName }}</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            class="caret-svg"
          >
            <path
              fill-rule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clip-rule="evenodd"
            />
          </svg>
        </div>

        <template #dropdown>
          <el-dropdown-menu class="user-menu">
            <el-dropdown-item command="toggleMsgWin">
              <span class="menu-check">{{ settingStore.msgWinAllowed ? '✓' : '' }}</span>
              <span>消息弹窗提示</span>
            </el-dropdown-item>
            <el-dropdown-item command="toggleVoice">
              <span class="menu-check">{{ settingStore.voiceStatus ? '✓' : '' }}</span>
              <span>消息提示音</span>
            </el-dropdown-item>
            <el-dropdown-item divided command="toProfile"> 个人信息 </el-dropdown-item>
            <el-dropdown-item command="toChangePwd"> 修改密码 </el-dropdown-item>
            <el-dropdown-item divided command="logout" class="danger-item">
              退出系统
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <!-- 全局双模式问题报错 / 优化建议弹窗 -->
    <FeedbackDialog v-model="feedbackDialogVisible" :route-path="route.path" />
  </header>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { buildFileUrlById } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import { useNavTree } from '../composables/useNavTree'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import TopbarMessagePopover from './TopbarMessagePopover.vue'

const emit = defineEmits<{
  (e: 'toggleDrawer'): void
}>()

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const settingStore = useSettingStore()
const { currentAncestors } = useNavTree()

const messagePopoverRef = ref<InstanceType<typeof TopbarMessagePopover>>()
const avatarLoadError = ref<boolean>(false)
const feedbackDialogVisible = ref<boolean>(false)

function openFeedbackDialog(): void {
  feedbackDialogVisible.value = true
}

const userName = computed(() => {
  return authStore.userInfo?.userName || '用户'
})

const avatarUrl = computed(() => {
  if (avatarLoadError.value) return ''
  const avatarId = authStore.userInfo?.avatarId
  return buildFileUrlById(avatarId, authStore.token)
})

const breadcrumbs = computed(() => {
  return currentAncestors.value.map((item) => ({
    name: item.name,
    path: item.isExternal ? '' : item.path
  }))
})

const currentTitle = computed(() => {
  return (route.meta.title as string) || ''
})

async function handleUserCommand(command: string): Promise<void> {
  switch (command) {
    case 'toggleMsgWin':
      settingStore.toggleMsgWin()
      ElMessage.success(settingStore.msgWinAllowed ? '已开启消息弹窗' : '已关闭消息弹窗')
      break
    case 'toggleVoice':
      settingStore.toggleVoice()
      ElMessage.success(settingStore.voiceStatus ? '已开启消息提示音' : '已关闭消息提示音')
      break
    case 'toProfile':
      void router.push('/personal/curruser?navIndex=1')
      break
    case 'toChangePwd':
      void router.push('/system/change')
      break
    case 'logout':
      await confirmLogout()
      break
  }
}

async function confirmLogout(): Promise<void> {
  try {
    await ElMessageBox.confirm('确定要退出协同办公平台吗？', '退出确认', {
      confirmButtonText: '确定退出',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await authStore.logout(true)
    ElMessage.success('已安全退出')
    await router.push('/auth/login')
  } catch {
    // 取消
  }
}
</script>

<style scoped lang="scss">
.app-topbar {
  height: var(--topbar-height);
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--topbar-backdrop);
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  backdrop-filter: blur(8px);
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.mobile-menu-btn {
  display: none;
}

.menu-svg {
  width: 16px;
  height: 16px;
}

.topbar-breadcrumb {
  font-size: var(--font-size-small);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.feedback-trigger-btn {
  border-color: var(--line);
  color: var(--muted);

  &:hover {
    color: var(--blue);
    border-color: var(--blue-light-7);
    background-color: var(--pale);
  }
}

.feedback-icon {
  width: 17px;
  height: 17px;
}

.topbar-divider {
  width: 1px;
  height: 20px;
  background: var(--line);
}

.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: var(--radius-button);
  transition: background-color 0.16s;

  &:hover {
    background-color: var(--pale);
  }
}

.user-avatar-img,
.user-avatar-fallback {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  flex-shrink: 0;
}

.user-avatar-img {
  object-fit: cover;
  border: 1px solid var(--line);
}

.user-avatar-fallback {
  background-color: var(--pale);
  color: var(--blue);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-icon {
  width: 18px;
  height: 18px;
}

.user-display-name {
  font-size: var(--font-size-small);
  color: var(--text);
  font-weight: 500;
  max-width: 120px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.caret-svg {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

.menu-check {
  display: inline-block;
  width: 16px;
  color: var(--blue);
  font-weight: 700;
}

.danger-item {
  color: var(--red);
}

@media (max-width: 960px) {
  .app-topbar {
    height: 56px;
    padding: 0 16px;
  }

  .mobile-menu-btn {
    display: inline-flex;
  }
}

@media (max-width: 540px) {
  .user-display-name {
    display: none;
  }
}
</style>
