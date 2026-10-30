<template>
  <div class="app-layout">
    <!-- 左侧深蓝导航侧栏 -->
    <AppSidebar v-model:drawer-open="drawerOpen" />

    <!-- 右侧工作区 -->
    <div class="workspace">
      <!-- 60px 顶栏 -->
      <AppTopbar @toggle-drawer="toggleDrawer" />

      <!-- 主业务视图容器 -->
      <main class="content">
        <router-view />
      </main>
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

function toggleDrawer(): void {
  drawerOpen.value = !drawerOpen.value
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
  mountWatermark(authStore.userInfo?.userName)

  // 2. 跨标签页会话同步接线
  authStore.initCrossTabSync()

  // 3. 启动静默消息轮询
  poller.start()
})

watch(
  () => authStore.userInfo?.userName,
  (name) => {
    mountWatermark(name)
  }
)

onUnmounted(() => {
  unmountWatermark()
  poller.destroy()
})
</script>

<style scoped lang="scss">
.app-layout {
  min-height: 100vh;
  min-height: 100dvh;
  background-color: var(--bg);
}

.workspace {
  margin-left: var(--sidebar-width);
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  transition: margin-left 0.2s ease;
}

.content {
  flex: 1;
  width: 100%;
  max-width: 1530px;
  margin: 0 auto;
  padding: 24px 30px;
  box-sizing: border-box;
}

@media (max-width: 960px) {
  .workspace {
    margin-left: 0;
  }

  .content {
    padding: 20px 20px;
  }
}

@media (max-width: 540px) {
  .content {
    padding: 16px 14px;
  }
}
</style>
