<template>
  <div>
    <!-- 移动端/平板遮罩 -->
    <div v-if="drawerOpen" class="sidebar-backdrop" @click="closeDrawer" />

    <aside class="app-sidebar no-print" :class="{ 'drawer-open': drawerOpen }">
      <!-- 品牌 Logo 区域 -->
      <div class="sidebar-brand">
        <div class="brand-badge">HF</div>
        <div class="brand-info">
          <strong class="brand-name">{{ entName }}</strong>
          <small class="brand-slogan">笃行实干 · 铺就通途</small>
        </div>
      </div>

      <!-- 用户信息与兼职多岗位切岗区 (LI-049) -->
      <div class="sidebar-user-section">
        <div class="user-brief">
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

        <!-- 兼职切岗下拉框 -->
        <div v-if="hasPartTimeJobs" class="part-time-switcher">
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
          <el-menu
            :default-active="activeMenuPath"
            class="sidebar-nav-menu"
            background-color="var(--nav)"
            text-color="var(--nav-text)"
            active-text-color="var(--card)"
            unique-opened
          >
            <SidebarMenuNode
              v-for="item in navTree"
              :key="String(item.id)"
              :item="item"
              @navigate="handleNavigate"
            />
          </el-menu>
        </el-scrollbar>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getAvailablePartTimeJobsApi, type StaffPartTimeJob } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useNavTree } from '../composables/useNavTree'
import SidebarMenuNode from './SidebarMenuNode.vue'

const props = withDefaults(
  defineProps<{
    drawerOpen?: boolean
  }>(),
  {
    drawerOpen: false
  }
)

const emit = defineEmits<{
  (e: 'update:drawerOpen', val: boolean): void
}>()

const router = useRouter()
const authStore = useAuthStore()
const { navTree, activeMenuPath } = useNavTree()

const partTimeJobs = ref<StaffPartTimeJob[]>([])
const currentJobId = ref<number | string>(0)
const switchingJob = ref<boolean>(false)

const entName = computed(() => {
  return authStore.userInfo?.entShortName || '宏发路桥'
})

const userName = computed(() => {
  return authStore.userInfo?.userName || '办公人员'
})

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
  window.addEventListener('keydown', handleKeydown)
  try {
    const jobs = await getAvailablePartTimeJobsApi()
    if (jobs && jobs.length > 0) {
      partTimeJobs.value = jobs
      const lastJob = authStore.userInfo?.lastLoginPartTimeJob
      if (lastJob !== undefined && lastJob !== null) {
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
  window.removeEventListener('keydown', handleKeydown)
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

<style scoped lang="scss">
.sidebar-backdrop {
  position: fixed;
  inset: 0;
  background: var(--nav-drawer-backdrop);
  z-index: 65;
}

.app-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: var(--sidebar-width);
  background: var(--nav);
  color: var(--nav-text);
  display: flex;
  flex-direction: column;
  z-index: 70;
  transition: transform 0.2s ease;
}

.sidebar-brand {
  height: 72px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 18px;
  border-bottom: 1px solid var(--nav-brand-border);
  flex-shrink: 0;
}

.brand-badge {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-button);
  background: var(--nav-brand-red);
  color: var(--card);
  font-weight: 800;
  font-size: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-info {
  min-width: 0;
}

.brand-name {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: var(--card);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-slogan {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--nav-caption-text);
  margin-top: 2px;
  white-space: nowrap;
}

.sidebar-user-section {
  padding: 16px 18px;
  border-bottom: 1px solid var(--nav-brand-border);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.user-brief {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--nav-hover-bg);
  color: var(--card);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.avatar-svg {
  width: 20px;
  height: 20px;
}

.user-meta {
  min-width: 0;
}

.user-name {
  display: block;
  font-size: var(--font-size-small);
  color: var(--card);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-org {
  display: block;
  font-size: var(--font-size-mini);
  color: var(--nav-caption-text);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.part-time-switcher {
  width: 100%;
}

.job-select {
  width: 100%;
}

.sidebar-menu-wrapper {
  flex: 1;
  min-height: 0;
}

.sidebar-nav-menu {
  border-right: none;
}

:deep(.el-menu-item.is-active) {
  background-color: var(--blue) !important;
  color: var(--card) !important;
  box-shadow: var(--nav-active-shadow);
}

:deep(.el-menu-item:hover) {
  background-color: var(--nav-hover-bg) !important;
  color: var(--card) !important;
}

:deep(.el-sub-menu__title:hover) {
  background-color: var(--nav-hover-bg) !important;
  color: var(--card) !important;
}

@media (max-width: 960px) {
  .app-sidebar {
    transform: translateX(-100%);
  }

  .app-sidebar.drawer-open {
    transform: translateX(0);
  }
}
</style>
