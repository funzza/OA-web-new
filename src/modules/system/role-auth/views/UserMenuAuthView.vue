<script setup lang="ts">
/**
 * 权限管理页（/system/authmanage）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/auth_manage/Index.vue:1-86（双栏布局与考照赋权流程）
 * - src/views/system/auth_manage/UserGrid.vue:1-305（左栏用户多选与「考照赋权」入口）
 * - src/views/system/auth_manage/AuthTree.vue:1-268（右栏当前用户菜单权限树）
 * 左栏多选用户作为考照赋权目标，右栏展示当前选中用户的菜单权限树；
 * 「考照赋权」把源用户的菜单权限复制到全部目标用户（POST /sm/user/copyUserMenu）
 */
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import UserSelectGrid from '../components/UserSelectGrid.vue'
import MenuAuthTreePanel from '../components/MenuAuthTreePanel.vue'
import { copyUserMenuApi, type AuthUserItem } from '@/api/system/roleAuth'
import { joinIds } from '../composables/roleAuthPure'

/** 当前选中用户：右栏菜单权限树主体 */
const selectedUser = ref<AuthUserItem | null>(null)
/** 考照赋权目标用户（左栏多选结果） */
const copyTargets = ref<AuthUserItem[]>([])
/** 复制源用户弹窗显隐 */
const copySourceVisible = ref(false)
/** 复制源用户（源用户弹窗内单选） */
const copySourceUser = ref<AuthUserItem | null>(null)
/** 左栏用户列表组件引用：复制成功后刷新赋权状态 */
const userGridRef = ref<InstanceType<typeof UserSelectGrid> | null>(null)

/** 单击用户行：切换右栏菜单权限树主体 */
function onUserSelect(row: AuthUserItem) {
  selectedUser.value = row
}

/** 点击「考照赋权」：记录目标用户并打开源用户选择弹窗 */
function onCopyUsers(targets: AuthUserItem[]) {
  copyTargets.value = targets
  copySourceUser.value = null
  copySourceVisible.value = true
}

/** 源用户弹窗内单击用户行：记录复制源 */
function onCopySourceSelect(row: AuthUserItem) {
  copySourceUser.value = row
}

/** 确认考照赋权：把源用户菜单权限复制到全部目标用户 */
async function handleCopyConfirm() {
  if (!copySourceUser.value) {
    ElMessage.warning('请选择源用户')
    return
  }
  await copyUserMenuApi({
    fromUserId: copySourceUser.value.userId,
    toUserId: joinIds(copyTargets.value.map((item) => item.userId))
  })
  ElMessage.success('考照赋权成功')
  copySourceVisible.value = false
  copyTargets.value = []
  selectedUser.value = null
  userGridRef.value?.reload()
}
</script>

<template>
  <div class="user-menu-auth-view">
    <el-row :gutter="16">
      <!-- 左栏：用户列表（多选赋权目标） -->
      <el-col :xs="24" :sm="24" :md="12">
        <UserSelectGrid
          ref="userGridRef"
          mode="multi"
          :show-has-auth-filter="true"
          :show-copy-button="true"
          @select="onUserSelect"
          @copy="onCopyUsers"
        />
      </el-col>
      <!-- 右栏：当前用户的菜单权限树 -->
      <el-col :xs="24" :sm="24" :md="12">
        <MenuAuthTreePanel
          mode="user"
          :subject-id="selectedUser ? selectedUser.userId : ''"
          :subject-name="selectedUser ? selectedUser.userName : ''"
        />
      </el-col>
    </el-row>

    <!-- 考照赋权：选择已分配权限用户（复制源） -->
    <OaDialog
      v-model="copySourceVisible"
      title="选择已分配权限用户"
      width="640px"
      @confirm="handleCopyConfirm"
    >
      <UserSelectGrid :source-picker-mode="true" @select="onCopySourceSelect" />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.user-menu-auth-view {
  /* 窄屏两栏纵向堆叠时补充行间距（gutter 仅作用于横向） */
  :deep(.el-row) {
    row-gap: 16px;
  }

  :deep(.el-col) {
    min-width: 0;
  }
}
</style>
