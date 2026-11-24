<template>
  <div class="app-layout" :class="{ 'is-collapsed': settingStore.sidebarCollapsed }">
    <!-- 左侧澄空浅色可折叠导航侧栏 -->
    <AppSidebar
      v-model:drawer-open="drawerOpen"
      :collapsed="settingStore.sidebarCollapsed"
      @request-expand="handleExpandSidebar"
    />

    <!-- 右侧工作区 -->
    <div class="workspace">
      <!-- 60px 玻璃拟态顶栏 -->
      <AppTopbar
        :collapsed="settingStore.sidebarCollapsed"
        @toggle-drawer="toggleDrawer"
        @toggle-collapse="toggleSidebarCollapse"
      />

      <!-- 主内容区：氛围底光 + 水印只挂在此处，侧栏与顶栏不铺（D23 / LI-007） -->
      <div ref="contentAreaRef" class="content-area">
        <main class="content">
          <router-view v-slot="{ Component, route: currentRoute }">
            <Transition name="oa-page" mode="out-in" appear>
              <!-- 单根 div 以 route.path 为 key（严禁 fullPath，保护既有 watch(route.query) 重置时序；同时避免多根节点视图产生 Transition 警告） -->
              <div v-if="Component" :key="currentRoute.path" class="route-stage">
                <component :is="Component" />
              </div>
            </Transition>
          </router-view>
        </main>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getNewestMsgApi, listUnreadMsgApi } from '@/api'
import { isIgnoreLoginRoute } from '@/core/permission'
import { createMessagePoller } from '@/core/polling/useMessagePolling'
import { mountWatermark, unmountWatermark } from '@/core/watermark'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import AppSidebar from './components/AppSidebar.vue'
import AppTopbar from './components/AppTopbar.vue'

const route = useRoute()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const drawerOpen = ref<boolean>(false)
const contentAreaRef = ref<HTMLElement | null>(null)

/**
 * 跨标签页会话同步解绑句柄：initCrossTabSync 返回值契约保持不变（返回解绑函数），
 * 若挂载后不保存、卸载时不调用，每次重登/重建外壳都会累积一个 storage 监听器（T-0082 泄漏修复）
 */
let stopCrossTabSync: (() => void) | null = null

/** 水印挂载到主内容区，sticky 顶部避开顶栏有效高度（基值 + 顶部安全区 + 标题栏内缩，D23 / T-0082） */
function applyWatermark(name: string | null | undefined): void {
  mountWatermark(name, {
    container: contentAreaRef.value,
    stickyTop: 'var(--topbar-effective-height)'
  })
}

function toggleDrawer(): void {
  drawerOpen.value = !drawerOpen.value
}

function toggleSidebarCollapse(): void {
  settingStore.toggleSidebarCollapsed()
}

function handleExpandSidebar(): void {
  if (settingStore.sidebarCollapsed) {
    settingStore.setSidebarCollapsed(false)
  }
}

// 站内消息 6 秒静默轮询控制器
const poller = createMessagePoller({
  intervalMs: 6000,
  fetchNewestMsg: getNewestMsgApi,
  refreshUnreadList: listUnreadMsgApi,
  isLoggedIn: () => Boolean(authStore.token && authStore.isLogend),
  isIgnoredRoute: () => isIgnoreLoginRoute(route.path),
  isVoiceEnabled: () => settingStore.voiceStatus
})

onMounted(() => {
  // 1. 水印挂载与用户名变化响应 (LI-006 ~ LI-008)
  applyWatermark(authStore.userInfo?.userName)

  // 2. 跨标签页会话同步接线（保存解绑句柄，onUnmounted 统一释放，防监听器累积泄漏）
  stopCrossTabSync = authStore.initCrossTabSync()

  // 3. 启动静默消息轮询
  poller.start()
})

watch(
  () => authStore.userInfo?.userName,
  (name) => {
    applyWatermark(name)
  }
)

onUnmounted(() => {
  // 释放跨标签页 storage 监听器（泄漏修复：严禁丢弃 initCrossTabSync 返回的解绑函数）
  stopCrossTabSync?.()
  stopCrossTabSync = null
  unmountWatermark()
  poller.destroy()
})
</script>

<style scoped lang="scss">
.app-layout {
  --sidebar-current-width: var(--sidebar-width);
  min-height: 100vh;
  min-height: 100dvh;
  background-color: var(--bg);

  &.is-collapsed {
    --sidebar-current-width: var(--sidebar-width-collapsed);
  }
}

.workspace {
  margin-left: var(--sidebar-current-width);
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  transition: margin-left var(--motion-slow) var(--ease-out);
}

.content-area {
  flex: 1;
  width: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--bg-ambient);
}

.content {
  flex: 1;
  width: 100%;
  max-width: var(--content-max);
  margin: 0 auto;
  /* 左右叠加安全区：异形屏内容不被刘海/圆角遮挡（T-0082） */
  padding: var(--page-pad-y) calc(var(--page-pad) + var(--oa-safe-area-right)) var(--page-pad-y)
    calc(var(--page-pad) + var(--oa-safe-area-left));
  box-sizing: border-box;
}

.route-stage {
  min-width: 0;
  width: 100%;
}

@media (max-width: 960px) {
  .app-layout,
  .app-layout.is-collapsed {
    --sidebar-current-width: 0px;
  }

  .workspace {
    margin-left: 0;
  }
}
</style>
