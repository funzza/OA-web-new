<template>
  <el-dropdown trigger="click" popper-class="topbar-user-dropdown-popper" @command="handleCommand">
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
        <!-- 头部身份摘要与兼职多岗位切换（原侧栏用户卡收拢至此，零退化保留切岗逻辑） -->
        <div class="user-menu-header" @click.stop>
          <div class="user-menu-identity">
            <strong class="user-menu-name">{{ userName }}</strong>
            <small v-if="orgName" class="user-menu-org">{{ orgName }}</small>
          </div>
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
                :key="String(normalizePartTimeJobId(job.seqId))"
                :label="`${job.orgName} - ${job.stationName}`"
                :value="normalizePartTimeJobId(job.seqId)"
              />
            </el-select>
          </div>
        </div>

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
        <el-dropdown-item command="startTour"> 新版导览 </el-dropdown-item>
        <el-dropdown-item v-if="showReturnLegacy" command="returnLegacy">
          返回旧版
        </el-dropdown-item>
        <el-dropdown-item divided command="logout" class="danger-item"> 退出系统 </el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup lang="ts">
/**
 * 顶栏右上角用户头像下拉菜单（T-0103）
 * 收拢原侧栏重复用户卡中的部门展示、兼职多岗位切换，以及「新版导览」与同域灰度「返回旧版」入口。
 */

import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getAvailablePartTimeJobsApi, type StaffPartTimeJob } from '@/api'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import { normalizePartTimeJobId } from '../composables/partTimeJob'
import { navigateToLegacyWeb, shouldShowReturnLegacy } from '../composables/useGrayNavigation'

const emit = defineEmits<{
  (e: 'startTour'): void
}>()

const router = useRouter()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const avatarLoadError = ref<boolean>(false)
const partTimeJobs = ref<StaffPartTimeJob[]>([])
const currentJobId = ref<number>(normalizePartTimeJobId(authStore.userInfo?.lastLoginPartTimeJob))
const switchingJob = ref<boolean>(false)

const userName = computed<string>(() => authStore.userInfo?.userName || '用户')

const userInitial = computed<string>(() => {
  const name = userName.value.trim()
  return name ? name.slice(-1) : '用'
})

const orgName = computed<string>(() => authStore.userInfo?.orgName || '')

const hasPartTimeJobs = computed<boolean>(() => partTimeJobs.value.length > 0)

const showReturnLegacy = computed<boolean>(() => shouldShowReturnLegacy())

// 顶栏头像经受保护媒体 Blob 桥拉取（Header 带 token，DOM 零 ?token= 暴露）
const { url: protectedAvatarUrl } = useProtectedFileObjectUrl(() => authStore.userInfo?.avatarId)

watch(protectedAvatarUrl, () => {
  avatarLoadError.value = false
})

const avatarUrl = computed<string>(() => {
  if (avatarLoadError.value) return ''
  return protectedAvatarUrl.value
})

async function loadPartTimeJobs(): Promise<void> {
  if (!authStore.token && !authStore.isLogend) {
    return
  }
  try {
    const jobs = await getAvailablePartTimeJobsApi()
    if (jobs && jobs.length > 0) {
      partTimeJobs.value = jobs
      const normalizedCurrent = normalizePartTimeJobId(authStore.userInfo?.lastLoginPartTimeJob)
      const hasMatchedOption = jobs.some(
        (job) => normalizePartTimeJobId(job.seqId) === normalizedCurrent
      )
      currentJobId.value = hasMatchedOption
        ? normalizedCurrent
        : normalizePartTimeJobId(jobs[0].seqId)
    }
  } catch {
    // 兼职岗位获取失败静默兜底
  }
}

watch(
  () => authStore.userInfo?.lastLoginPartTimeJob,
  (nextJob) => {
    currentJobId.value = normalizePartTimeJobId(nextJob)
  }
)

onMounted(() => {
  void loadPartTimeJobs()
})

async function handleJobChange(jobId: number | string): Promise<void> {
  const nextJobId = normalizePartTimeJobId(jobId)
  const prevJobId = normalizePartTimeJobId(authStore.userInfo?.lastLoginPartTimeJob)
  if (nextJobId === prevJobId) {
    currentJobId.value = prevJobId
    return
  }

  switchingJob.value = true
  try {
    await authStore.switchPartTimeJob({
      loginCode: authStore.userInfo?.loginCode || '',
      partTimeJobId: nextJobId,
      clientType: 'web'
    })
    ElMessage.success('已切换当前职务')
    await router.push('/index/mfindex')
  } catch {
    currentJobId.value = prevJobId
  } finally {
    switchingJob.value = false
  }
}

async function handleCommand(command: string): Promise<void> {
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
    case 'startTour':
      emit('startTour')
      break
    case 'returnLegacy':
      await navigateToLegacyWeb()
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
.user-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px 4px 4px;
  border-radius: 999px;
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:hover {
    background-color: var(--blue-pale);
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
  background: var(--primary-gradient);
  color: var(--on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: var(--font-size-caption);
  box-shadow:
    0 0 0 2px var(--card),
    0 0 0 3px var(--line);
}

.user-text-group {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  max-width: 132px;
}

.user-display-name {
  font-size: var(--font-size-caption);
  color: var(--text);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-org-name {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.caret-svg {
  width: 14px;
  height: 14px;
  color: var(--muted);
}

@media (max-width: 1280px) {
  .user-text-group {
    display: none;
  }
}

@media (max-width: 540px) {
  .user-trigger {
    gap: 4px;
    padding: 2px;
  }
}
</style>

<style lang="scss">
.topbar-user-dropdown-popper {
  .user-menu {
    min-width: 224px;
  }

  .user-menu-header {
    padding: 10px 14px;
    border-bottom: 1px solid var(--line-soft);
    margin-bottom: 4px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .user-menu-identity {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .user-menu-name {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--text);
    line-height: 1.3;
  }

  .user-menu-org {
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.3;
  }

  .part-time-switcher,
  .job-select {
    width: 100%;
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
}
</style>
