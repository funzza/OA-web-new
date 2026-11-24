<template>
  <div>
    <!-- 移动端/平板抽屉遮罩 -->
    <Transition name="oa-drawer-fade">
      <div v-if="drawerOpen" class="sidebar-backdrop" @click="closeDrawer" />
    </Transition>

    <aside
      class="app-sidebar no-print"
      :class="{ 'drawer-open': drawerOpen, 'is-collapsed': isDesktopCollapsed }"
    >
      <!-- 品牌 Logo 区域 -->
      <div class="sidebar-brand">
        <BrandMark :logo-url="logoUrl" />
        <div class="brand-info">
          <strong class="brand-name">{{ entName }}</strong>
          <small class="brand-slogan">OA 协同办公平台</small>
        </div>
      </div>

      <!-- 用户信息与兼职多岗位切岗区 (LI-049) -->
      <div class="sidebar-user-section">
        <div
          class="user-brief"
          :title="isDesktopCollapsed ? `${userName} · ${orgName}` : undefined"
        >
          <div class="user-avatar">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              class="avatar-svg"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 4-6 8-6s8 2 8 6" />
            </svg>
          </div>
          <div class="user-meta">
            <strong class="user-name">{{ userName }}</strong>
            <small v-if="!hasPartTimeJobs" class="user-org">{{ orgName }}</small>
          </div>
        </div>

        <!-- 兼职切岗下拉框（折叠态隐藏，避免挤压） -->
        <div v-if="hasPartTimeJobs && !isDesktopCollapsed" class="part-time-switcher">
          <el-select
            v-model="currentJobId"
            size="small"
            class="job-select"
            placeholder="切换职务"
            :loading="switchingJob"
            @change="handleJobChange"
          >
            <el-option
              v-for="job in partTimeJobs"
              :key="String(job.seqId ?? '')"
              :label="`${job.orgName} - ${job.stationName}`"
              :value="job.seqId ?? ''"
            />
          </el-select>
        </div>
      </div>

      <!-- 动态菜单滚动区域 -->
      <div class="sidebar-menu-wrapper">
        <el-scrollbar>
          <div class="nav-caption">工作空间</div>
          <el-menu
            :default-active="activeMenuPath"
            :collapse="isDesktopCollapsed"
            :collapse-transition="false"
            class="sidebar-nav-menu"
            background-color="transparent"
            text-color="var(--nav-text)"
            active-text-color="var(--nav-active-text)"
            unique-opened
          >
            <SidebarMenuNode
              v-for="item in navTree"
              :key="String(item.id)"
              :item="item"
              :collapsed="isDesktopCollapsed"
              @navigate="handleNavigate"
              @request-expand="emit('requestExpand')"
            />
          </el-menu>
        </el-scrollbar>
      </div>

      <!-- 底部灰度版本状态卡（§3.3） -->
      <div class="sidebar-footer">
        <div
          class="gray-status-card"
          :title="isDesktopCollapsed ? '/next/ 灰度新版 · 与旧版共用同一后端' : undefined"
        >
          <span class="live-dot" aria-hidden="true" />
          <div class="gray-status-text">
            <strong>/next/ 灰度新版</strong>
            <small>与旧版共用同一后端</small>
          </div>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getAvailablePartTimeJobsApi, type StaffPartTimeJob } from '@/api'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import BrandMark from '@/components/BrandMark.vue'
import { useAuthStore } from '@/stores/auth'
import { useNavTree } from '../composables/useNavTree'
import SidebarMenuNode from './SidebarMenuNode.vue'

const props = withDefaults(
  defineProps<{
    drawerOpen?: boolean
    collapsed?: boolean
  }>(),
  {
    drawerOpen: false,
    collapsed: false
  }
)

const emit = defineEmits<{
  (e: 'update:drawerOpen', val: boolean): void
  (e: 'requestExpand'): void
}>()

const router = useRouter()
const authStore = useAuthStore()
const { navTree, activeMenuPath } = useNavTree()

const partTimeJobs = ref<StaffPartTimeJob[]>([])
const currentJobId = ref<number | string>(0)
const switchingJob = ref<boolean>(false)

/** 移动端抽屉打开时强制展开完整菜单，仅桌面端响应折叠态 */
const isDesktopCollapsed = computed(() => Boolean(props.collapsed && !props.drawerOpen))

const entName = computed(() => {
  return authStore.userInfo?.entShortName || '宏发路桥'
})

const userName = computed(() => {
  return authStore.userInfo?.userName || '办公人员'
})

// 企业 Logo（旧 Header.vue:69 userInfo.logoId）：改经受保护媒体 Blob 桥拉取（Header 带 token，
// DOM 零 ?token= 暴露）；无 logoId 时不发请求且 url 保持空串，由 BrandMark 显示字标兜底（语义平移）
const { url: logoUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.logoId)

const orgName = computed(() => {
  return authStore.userInfo?.orgName || '路桥事业部'
})

const hasPartTimeJobs = computed(() => {
  return partTimeJobs.value.length > 0
})

function closeDrawer(): void {
  emit('update:drawerOpen', false)
}

function handleNavigate(): void {
  if (props.drawerOpen) {
    closeDrawer()
  }
}

function handleKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && props.drawerOpen) {
    closeDrawer()
  }
}

onMounted(async () => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeydown)
  }
  try {
    const jobs = await getAvailablePartTimeJobsApi()
    if (jobs && jobs.length > 0) {
      partTimeJobs.value = jobs
      const lastJob = authStore.userInfo?.lastLoginPartTimeJob
      if (lastJob !== undefined && lastJob !== null && lastJob !== '') {
        currentJobId.value = lastJob
      } else if (jobs[0].seqId !== undefined) {
        currentJobId.value = jobs[0].seqId
      }
    }
  } catch {
    // 兼职岗位获取失败静默兜底
  }
})

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeydown)
  }
})

async function handleJobChange(jobId: number | string): Promise<void> {
  if (jobId === authStore.userInfo?.lastLoginPartTimeJob) {
    return
  }

  switchingJob.value = true
  try {
    await authStore.switchPartTimeJob({
      loginCode: authStore.userInfo?.loginCode || '',
      partTimeJobId: jobId || 0,
      clientType: 'web'
    })
    ElMessage.success('已切换当前职务')
    await router.push('/index/mfindex')
    if (props.drawerOpen) {
      closeDrawer()
    }
  } catch {
    // 拦截器提示
  } finally {
    switchingJob.value = false
  }
}
</script>

<style lang="scss">
@use './sidebar-menu';
</style>
