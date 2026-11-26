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
              <!-- 单根 div 以 sessionScopeKey + route.path 为 key（严禁 fullPath，保护既有 watch(route.query) 重置时序；
                   staffId/entId 兼职切岗时重建当前路由组件树，确保 v-permission 与页面状态同步刷新，SEC-029） -->
              <div
                v-if="Component"
                :key="`${sessionScopeKey}:${currentRoute.path}`"
                class="route-stage"
              >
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
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getNewestMsgApi, listUnreadMsgApi } from '@/api'
import { isIgnoreLoginRoute, isPathSegmentMatched } from '@/core/permission'
import { createMessagePoller } from '@/core/polling/useMessagePolling'
import { mountWatermark, unmountWatermark } from '@/core/watermark'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import AppSidebar from './components/AppSidebar.vue'
import AppTopbar from './components/AppTopbar.vue'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const drawerOpen = ref<boolean>(false)
const contentAreaRef = ref<HTMLElement | null>(null)

/**
 * 兼职切岗/跨企业作用域键（SEC-029）：
 * 同员工同企业切换兼职岗位时 staffId 与 entId 不变（后端 SmUserMapper.xml:261-272），
 * 同步纳入 lastLoginPartTimeJob、orgId 与 authStore.sessionScopeVersion，
 * 确保任意登录/选岗/切岗/登出切换都能可靠重建当前路由视图刷新 v-permission 与页面状态。
 */
const sessionScopeKey = computed(() => {
  const info = authStore.userInfo
  const staffId = info?.staffId ?? ''
  const entId = info?.entId ?? ''
  const partTimeJob = info?.lastLoginPartTimeJob ?? ''
  const orgId = info?.orgId ?? ''
  const version = authStore.sessionScopeVersion ?? 0
  return `${staffId}:${entId}:${partTimeJob}:${orgId}:${version}`
})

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

  // 2. 跨标签页会话同步接线（保存解绑句柄，onUnmounted 统一释放，被动登出即刻撤离至登录页，SEC-033）
  stopCrossTabSync = authStore.initCrossTabSync({
    onRemoteLogout: () => {
      if (!isPathSegmentMatched(route.path, '/auth')) {
        void router.replace('/auth/login')
      }
    }
  })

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
  /* 桌面态侧栏总宽补偿左侧安全区，使右侧工作区与加宽后的 .app-sidebar 严格对齐（T-0083） */
  --sidebar-current-width: calc(var(--sidebar-width) + var(--oa-safe-area-left));
  min-height: 100vh;
  min-height: 100dvh;
  /* DEF-P3-004：宽表/卡片/长面包屑不得撑宽主文档；clip 不创建滚动容器，不破坏 sticky 顶栏与 H5 吸底操作栏 */
  min-width: 0;
  max-width: 100%;
  overflow-x: clip;
  background-color: var(--bg);

  &.is-collapsed {
    --sidebar-current-width: calc(var(--sidebar-width-collapsed) + var(--oa-safe-area-left));
  }
}

.workspace {
  margin-left: var(--sidebar-current-width);
  min-height: 100vh;
  min-height: 100dvh;
  min-width: 0;
  max-width: 100%;
  overflow-x: clip;
  display: flex;
  flex-direction: column;
  transition: margin-left var(--motion-slow) var(--ease-out);
}

.content-area {
  flex: 1;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  overflow-x: clip;
  position: relative;
  display: flex;
  flex-direction: column;
  background: var(--bg-ambient);
}

.content {
  flex: 1;
  width: 100%;
  min-width: 0;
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
    /* DEF-P3-004：跨越 960px 断点（窗口缩放 / 横竖屏切换）时侧栏已转为抽屉，工作区左边距须即时归零；
       保留 margin-left 过渡会让工作区带着顶栏在约 400ms 内仍偏移一个侧栏宽度，右侧操作区被 clip 裁出视口 */
    transition: none;
  }
}
</style>
