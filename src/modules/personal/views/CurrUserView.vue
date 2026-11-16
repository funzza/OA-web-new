<script setup lang="ts">
/**
 * 用户信息与个人中心视图
 * 对照旧前端：src/views/system/user/CurrUserView.vue:1-247
 * 落实 LI-067：
 * 1. 修复模板读取未定义变量 avatar，以 Boolean(currUser?.avatarId) 动态判断上传按钮文案
 * 2. 移除旧 Quill 裁剪组件与键盘 ESC 模拟关闭，改用标准 uploadAttachmentApi + uploadUserAvatarApi 链路
 * 3. 上传成功调用 authStore.fetchCurrentUser() 实时同步顶栏与当前视图头像
 */
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Picture, Upload, User, InfoFilled, Management } from '@element-plus/icons-vue'
import {
  uploadUserAvatarApi,
  uploadAttachmentApi,
  buildFileUrlById,
  DEFAULT_AVATAR_SVG,
  type UserInfo
} from '@/api'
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

const currUser = computed<Partial<UserInfo>>(() => authStore.userInfo || {})

const userAvatar = computed(() => {
  if (currUser.value.avatarId) {
    return buildFileUrlById(currUser.value.avatarId, authStore.token)
  }
  return DEFAULT_AVATAR_SVG
})

const avatarBtnText = computed(() =>
  currUser.value.avatarId ? '更换用户系统头像' : '上传用户系统头像'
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
            <el-tag type="success" effect="dark" class="status-tag"> 账号状态：正常 </el-tag>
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
              <el-tag type="danger" size="small" effect="plain">密</el-tag>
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
              <el-tag type="primary" size="small" effect="plain">HOT</el-tag>
            </button>
          </nav>
        </aside>

        <main class="profile-content">
          <!-- 面板 1：登录信息 -->
          <CurrUserLoginInfo
            v-show="navIndex === 1"
            :curr-user="currUser"
            :user-avatar="userAvatar"
          />

          <!-- 面板 2：更换头像 (LI-067) -->
          <div v-show="navIndex === 2" class="panel-section">
            <h3 class="panel-title">【{{ currUser.userName || '' }}】的系统头像</h3>

            <div class="avatar-preview-box">
              <div class="preview-item">
                <img :src="userAvatar" class="preview-square" alt="方形头像" />
                <span class="preview-caption">方形头像</span>
              </div>
              <div class="preview-item">
                <img :src="userAvatar" class="preview-circle" alt="圆形头像" />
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
                type="success"
                :icon="Upload"
                :loading="uploading"
                @click="triggerFileSelect"
              >
                {{ avatarBtnText }}
              </el-button>
              <span class="avatar-tip">用户头像建议尺寸: 120*120px 不传则采用系统默认头像</span>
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
.curr-user-container {
  padding: 16px;
}

.curr-user-card {
  border: 1px solid var(--oa-border-color);
  background: var(--oa-bg-card);
}

.profile-layout {
  display: flex;
  min-height: 480px;
  gap: 24px;

  @media (max-width: 768px) {
    flex-direction: column;
  }
}

.profile-sidebar {
  width: 220px;
  flex-shrink: 0;
  border-right: 1px solid var(--oa-border-color);
  padding-right: 16px;

  @media (max-width: 768px) {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--oa-border-color);
    padding-bottom: 16px;
  }
}

.status-badge {
  margin-bottom: 16px;

  .status-tag {
    width: 100%;
    text-align: center;
    font-size: var(--font-size-caption);
    padding: 8px 0;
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
  border-radius: var(--oa-radius-sm);
  background: transparent;
  color: var(--oa-text-primary);
  font-size: var(--font-size-small);
  cursor: pointer;
  transition: all 0.2s ease;

  .item-left {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &:hover {
    background: var(--oa-bg-hover);
  }

  &.active {
    background: var(--oa-bg-active, var(--oa-bg-hover));
    font-weight: 600;
    color: var(--oa-color-primary);
  }
}

.profile-content {
  flex: 1;
  padding: 8px 12px;
}

.panel-title {
  margin: 0 0 20px;
  font-size: 17px;
  font-weight: 600;
  text-align: center;
  color: var(--oa-text-primary);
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
      color: var(--oa-text-secondary);
    }
  }

  .preview-square {
    width: 100px;
    height: 100px;
    border: 1px solid var(--oa-border-color);
    border-radius: var(--oa-radius-sm);
    object-fit: cover;
  }

  .preview-circle {
    width: 100px;
    height: 100px;
    border: 1px solid var(--oa-border-color);
    border-radius: 50%;
    object-fit: cover;
  }
}

.avatar-action-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 16px;

  .hidden-file-input {
    display: none;
  }

  .avatar-tip {
    font-size: var(--font-size-mini);
    color: var(--oa-text-secondary);
  }
}

.intro-paragraph {
  font-size: var(--font-size-small);
  line-height: 2;
  color: var(--oa-text-primary);
  text-indent: 2em;
}
</style>
