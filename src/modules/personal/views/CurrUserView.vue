<script setup lang="ts">
/**
 * 用户信息与个人中心视图
 * 落实 LI-067 与 D28 / T-0105：
 * 1. 以有效 avatarId 动态判断自定义头像与按钮文案，无头像时展示品牌蓝渐变首字头像替代简笔画；
 * 2. 采用标准 uploadAttachmentApi + uploadUserAvatarApi 链路，上传成功后同步 authStore.fetchCurrentUser()；
 * 3. 登录信息面板严格对齐 authStore.userInfo?.orgName 部门回显并补充安全设置与外观偏好卡片。
 */
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Picture, Upload, User, InfoFilled, Management } from '@element-plus/icons-vue'
import { uploadUserAvatarApi, uploadAttachmentApi, type UserInfo } from '@/api'
import { useProtectedFileObjectUrl } from '@/core/platform'
import { useAuthStore } from '@/stores/auth'
import CurrUserLoginInfo from '../components/CurrUserLoginInfo.vue'
import type { CurrUserTabKey } from '../types'
import { validateAvatarImageFile } from '../utils/personalPure'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const navIndex = ref<CurrUserTabKey>(1)
const uploading = ref(false)
const fileInputRef = ref<HTMLInputElement>()
const previewLoadFailed = ref(false)

const currUser = computed<Partial<UserInfo>>(() => authStore.userInfo || {})

/** 严格非空且非 0 守卫（防御后端 Jackson2Object 将 null 序列化为空串 ""） */
const hasCustomAvatar = computed<boolean>(() => {
  const id = currUser.value.avatarId
  if (id === undefined || id === null || id === '') return false
  const num = Number(id)
  return !Number.isNaN(num) && num > 0
})

const { url: userAvatar } = useProtectedFileObjectUrl(
  () => (hasCustomAvatar.value ? (currUser.value.avatarId ?? null) : null),
  {
    fallbackUrl: ''
  }
)

watch(userAvatar, () => {
  previewLoadFailed.value = false
})

const showPreviewImage = computed<boolean>(
  () => hasCustomAvatar.value && Boolean(userAvatar.value) && !previewLoadFailed.value
)

const avatarInitial = computed<string>(() => {
  const source = (currUser.value.staffName || currUser.value.userName || '').trim()
  return source ? source.slice(0, 1) : '用'
})

const avatarBtnText = computed(() =>
  hasCustomAvatar.value ? '更换用户系统头像' : '上传用户系统头像'
)

function syncNavFromQuery() {
  const q = Number(route.query.navIndex)
  if ([1, 2, 3, 4].includes(q)) {
    navIndex.value = q as CurrUserTabKey
  }
}

function handleTabChange(tab: CurrUserTabKey) {
  navIndex.value = tab
  void router.replace({
    path: route.path,
    query: { ...route.query, navIndex: String(tab) }
  })
}

function triggerFileSelect() {
  fileInputRef.value?.click()
}

async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  const validation = validateAvatarImageFile(file)
  if (!validation.valid) {
    ElMessage.warning(validation.message)
    target.value = ''
    return
  }

  uploading.value = true
  try {
    const uploadRes = await uploadAttachmentApi(file)
    const fileId = uploadRes[0]?.fileId
    if (!fileId) throw new Error('未获取到有效文件标识')

    await uploadUserAvatarApi(fileId)
    await authStore.fetchCurrentUser()
    ElMessage.success('上传成功！')
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : '上传失败'
    ElMessage.error(errorMsg)
  } finally {
    uploading.value = false
    target.value = ''
  }
}

onMounted(async () => {
  syncNavFromQuery()
  if (!authStore.userInfo?.userId) {
    await authStore.fetchCurrentUser()
  }
})

watch(
  () => route.query.navIndex,
  () => {
    syncNavFromQuery()
  }
)
</script>

<template>
  <div class="curr-user-container">
    <el-card shadow="never" class="curr-user-card">
      <div class="profile-layout">
        <aside class="profile-sidebar">
          <div class="status-badge">
            <span class="status-dot" aria-hidden="true" />
            <span class="status-text">账号状态：正常</span>
          </div>

          <nav class="nav-list">
            <button
              type="button"
              class="nav-item"
              :class="{ active: navIndex === 1 }"
              @click="handleTabChange(1)"
            >
              <div class="item-left">
                <el-icon><User /></el-icon>
                <span>登录信息</span>
              </div>
              <span class="nav-pill">保密</span>
            </button>

            <button
              type="button"
              class="nav-item"
              :class="{ active: navIndex === 2 }"
              @click="handleTabChange(2)"
            >
              <div class="item-left">
                <el-icon><Picture /></el-icon>
                <span>更换头像</span>
              </div>
            </button>

            <button
              type="button"
              class="nav-item"
              :class="{ active: navIndex === 4 }"
              @click="handleTabChange(4)"
            >
              <div class="item-left">
                <el-icon><InfoFilled /></el-icon>
                <span>系统介绍</span>
              </div>
              <span class="nav-pill">简介</span>
            </button>
          </nav>
        </aside>

        <main class="profile-content">
          <!-- 面板 1：登录信息 -->
          <CurrUserLoginInfo
            v-show="navIndex === 1"
            :curr-user="currUser"
            :user-avatar="userAvatar"
            :has-custom-avatar="hasCustomAvatar"
          />

          <!-- 面板 2：更换头像 (LI-067) -->
          <div v-show="navIndex === 2" class="panel-section">
            <h3 class="panel-title">【{{ currUser.userName || '' }}】的系统头像</h3>

            <div class="avatar-preview-box">
              <div class="preview-item">
                <img
                  v-if="showPreviewImage"
                  :src="userAvatar"
                  class="preview-square"
                  alt="方形头像"
                  @error="previewLoadFailed = true"
                />
                <div v-else class="preview-square preview-initial" aria-label="方形首字头像">
                  <span>{{ avatarInitial }}</span>
                </div>
                <span class="preview-caption">方形头像</span>
              </div>
              <div class="preview-item">
                <img
                  v-if="showPreviewImage"
                  :src="userAvatar"
                  class="preview-circle"
                  alt="圆形头像"
                  @error="previewLoadFailed = true"
                />
                <div v-else class="preview-circle preview-initial" aria-label="圆形首字头像">
                  <span>{{ avatarInitial }}</span>
                </div>
                <span class="preview-caption">圆形头像</span>
              </div>
            </div>

            <div class="avatar-action-row">
              <input
                ref="fileInputRef"
                type="file"
                class="hidden-file-input"
                accept="image/jpeg,image/png,image/gif"
                @change="handleFileChange"
              />
              <el-button
                type="primary"
                :icon="Upload"
                :loading="uploading"
                @click="triggerFileSelect"
              >
                {{ avatarBtnText }}
              </el-button>
              <span class="avatar-tip">用户头像建议尺寸: 120*120px，未上传时默认展示首字头像</span>
            </div>
          </div>

          <!-- 面板 3：我的档案 (占位) -->
          <div v-show="navIndex === 3" class="panel-section">
            <el-empty description="我的档案 - 努力完善中..." />
          </div>

          <!-- 面板 4：系统介绍 -->
          <div v-show="navIndex === 4" class="panel-section">
            <h3 class="panel-title">
              <el-icon><Management /></el-icon> 系统介绍
            </h3>
            <p class="intro-paragraph">
              协同办公系统是一款以企业内部沟通为基础，组织架构为核心，融合工作流、行政办公、人事财务等多部门办公支持方案于一体的企业级办公自动化软件。为助力广大中小企业的信息化发展，现推出1.0版本，为企业日常办公提供了一揽子解决方案。
            </p>
          </div>
        </main>
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.curr-user-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--shadow-base);
}

.profile-layout {
  display: flex;
  min-height: 460px;
  gap: 24px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
}

.profile-sidebar {
  width: 220px;
  flex-shrink: 0;
  border-right: 1px solid var(--line-soft);
  padding-right: 18px;

  @media (max-width: 768px) {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--line-soft);
    padding-right: 0;
    padding-bottom: 16px;
  }
}

.status-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-bottom: 16px;
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--green-soft);
  border: 1px solid var(--green-light-7);
  color: var(--green-dark-2);
  font-size: var(--font-size-caption);
  font-weight: 500;

  .status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--green);
    flex-shrink: 0;
  }
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.nav-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 10px 14px;
  border: 1px solid transparent;
  border-radius: var(--radius-button);
  background: transparent;
  color: var(--text);
  font-size: var(--font-size-small);
  cursor: pointer;
  transition: all var(--motion-fast) var(--ease-standard);

  .item-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .nav-pill {
    padding: 1px 7px;
    border-radius: 999px;
    background: var(--surface-2);
    border: 1px solid var(--line);
    color: var(--muted);
    font-size: var(--font-size-mini);
    font-weight: 400;
  }

  &:hover {
    background: var(--table-hover-bg);
  }

  &.active {
    background: var(--tree-selected-bg);
    font-weight: 600;
    color: var(--blue);

    .nav-pill {
      background: var(--card);
      border-color: var(--blue-light-7);
      color: var(--blue);
    }
  }
}

.profile-content {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
}

.panel-title {
  margin: 0 0 20px;
  font-size: 17px;
  font-weight: 600;
  text-align: center;
  color: var(--text);
}

.avatar-preview-box {
  display: flex;
  gap: 32px;
  margin: 24px 0;
  justify-content: center;

  .preview-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;

    .preview-caption {
      font-size: var(--font-size-mini);
      color: var(--muted);
    }
  }

  .preview-square,
  .preview-circle {
    width: 100px;
    height: 100px;
    border: 1px solid var(--line);
    object-fit: cover;
  }

  .preview-square {
    border-radius: var(--radius-button);
  }

  .preview-circle {
    border-radius: 50%;
  }

  .preview-initial {
    border: 0;
    background: var(--primary-gradient);
    color: var(--on-primary);
    box-shadow: var(--shadow-primary);
    display: grid;
    place-items: center;
    font-family: var(--font-family-head);
    font-size: 38px;
    font-weight: 700;
    user-select: none;
  }
}

.avatar-action-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 16px;

  .hidden-file-input {
    display: none;
  }

  .avatar-tip {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.intro-paragraph {
  font-size: var(--font-size-small);
  line-height: 2;
  color: var(--text);
  text-indent: 2em;
}
</style>
