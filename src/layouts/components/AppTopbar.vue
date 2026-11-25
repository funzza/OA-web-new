<template>
  <header class="app-topbar no-print">
    <div class="topbar-left">
      <!-- 桌面端侧栏折叠/展开按钮 -->
      <el-tooltip :content="props.collapsed ? '展开侧边栏' : '收起侧边栏'" placement="bottom">
        <button
          type="button"
          class="topbar-icon-btn sidebar-collapse-btn"
          :aria-label="props.collapsed ? '展开侧边栏' : '收起侧边栏'"
          :aria-expanded="!props.collapsed"
          @click="emit('toggleCollapse')"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="topbar-svg"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <line x1="9" y1="4" x2="9" y2="20" />
            <path v-if="props.collapsed" d="M13 10l2 2-2 2" />
            <path v-else d="M15 10l-2 2 2 2" />
          </svg>
        </button>
      </el-tooltip>

      <!-- 移动端/平板侧栏抽屉触发按钮 -->
      <el-button
        class="mobile-menu-btn"
        circle
        size="small"
        aria-label="打开导航菜单"
        @click="emit('toggleDrawer')"
      >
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

      <!-- 动态面包屑（末级切换微上浮淡入） -->
      <el-breadcrumb separator="/" class="topbar-breadcrumb">
        <el-breadcrumb-item :to="{ path: '/index/mfindex' }">首页</el-breadcrumb-item>
        <template v-if="breadcrumbs.length > 0">
          <el-breadcrumb-item
            v-for="(item, idx) in breadcrumbs"
            :key="`${idx}-${item.name}`"
            :to="item.path ? { path: item.path } : undefined"
          >
            <span :class="{ 'crumb-leaf': idx === breadcrumbs.length - 1 }">{{ item.name }}</span>
          </el-breadcrumb-item>
        </template>
        <el-breadcrumb-item v-else-if="currentTitle && currentTitle !== '首页'">
          <span :key="currentTitle" class="crumb-leaf">{{ currentTitle }}</span>
        </el-breadcrumb-item>
      </el-breadcrumb>
    </div>

    <div class="topbar-right">
      <!-- 快捷流程检索胶囊（点击或按 / 跳转并聚焦 /flow/new 搜索框） -->
      <button
        type="button"
        class="topbar-search-btn"
        aria-label="快速检索流程，快捷键斜杠"
        @click="handleQuickSearch"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="search-svg"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="20" y1="20" x2="16.2" y2="16.2" />
        </svg>
        <span class="search-placeholder">快速发起或搜索流程…</span>
        <kbd class="search-kbd">/</kbd>
      </button>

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

      <!-- 一键切换企业主题（澄空浅色 ↔ 星夜深色，T-0084） -->
      <el-tooltip :content="themeToggleTooltip" placement="bottom">
        <el-button
          circle
          size="default"
          class="theme-toggle-btn"
          :aria-label="themeToggleTooltip"
          :aria-pressed="settingStore.isDark"
          @click="handleToggleTheme"
        >
          <svg
            v-if="settingStore.isDark"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="theme-toggle-icon theme-icon-sun"
          >
            <circle cx="12" cy="12" r="4" />
            <path
              d="M12 2v2.5M12 19.5V22M4.93 4.93l1.77 1.77M17.3 17.3l1.77 1.77M2 12h2.5M19.5 12H22M4.93 19.07l1.77-1.77M17.3 6.7l1.77-1.77"
            />
          </svg>
          <svg
            v-else
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="theme-toggle-icon theme-icon-moon"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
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
            <span class="avatar-initial">{{ userInitial }}</span>
          </div>
          <div class="user-text-group">
            <span class="user-display-name">{{ userName }}</span>
            <small v-if="orgName" class="user-org-name">{{ orgName }}</small>
          </div>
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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import { useAuthStore } from '@/stores/auth'
import { DARK_THEME, useSettingStore } from '@/stores/setting'
import { useNavTree } from '../composables/useNavTree'
import FeedbackDialog from '@/components/FeedbackDialog/FeedbackDialog.vue'
import TopbarMessagePopover from './TopbarMessagePopover.vue'

const props = withDefaults(
  defineProps<{
    collapsed?: boolean
  }>(),
  {
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'toggleDrawer'): void
  (e: 'toggleCollapse'): void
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

const themeToggleTooltip = computed(() => {
  return settingStore.isDark ? '切换为澄空浅色主题' : '切换为星夜深色主题'
})

function handleToggleTheme(): void {
  const next = settingStore.toggleTheme()
  ElMessage.success(next === DARK_THEME ? '已切换至星夜深色主题' : '已切换至澄空浅色主题')
}

const userName = computed(() => {
  return authStore.userInfo?.userName || '用户'
})

const userInitial = computed(() => {
  const name = userName.value.trim()
  return name ? name.slice(-1) : '用'
})

const orgName = computed(() => {
  return authStore.userInfo?.orgName || ''
})

// 顶栏头像：改经受保护媒体 Blob 桥拉取（Header 带 token，DOM 零 ?token= 暴露）；
// 无 avatarId 时不发请求且 url 保持空串，显示首字字标兜底（原语义平移）
const { url: protectedAvatarUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.avatarId)

// 切换账号或更新头像地址时复位失败标记，避免新头像永久停留在首字字标兜底（对齐 BrandMark.vue）
watch(protectedAvatarUrl, () => {
  avatarLoadError.value = false
})

const avatarUrl = computed(() => {
  if (avatarLoadError.value) return ''
  return protectedAvatarUrl.value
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

/** 聚焦新建流程页搜索框；未在目标页时先路由跳转并通知聚焦 */
function focusFlowSearchInput(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  window.dispatchEvent(new CustomEvent('oa:focus-flow-search'))
  const searchInput = document.querySelector<HTMLInputElement>(
    '[data-flow-search], #flow-hall-search'
  )
  if (searchInput) {
    searchInput.focus()
  }
}

async function handleQuickSearch(): Promise<void> {
  if (route.path === '/flow/new') {
    focusFlowSearchInput()
    return
  }
  await router.push({ path: '/flow/new', query: { focusSearch: '1' } })
  focusFlowSearchInput()
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return target.isContentEditable
}

function handleGlobalShortcut(e: KeyboardEvent): void {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
  if (isEditableElement(e.target)) return
  e.preventDefault()
  void handleQuickSearch()
}

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalShortcut)
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleGlobalShortcut)
  }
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

<style scoped lang="scss" src="./app-topbar.scss"></style>
