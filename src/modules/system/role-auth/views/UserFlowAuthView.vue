<script setup lang="ts">
/**
 * 用户流程发起权限页（/system/userauth）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/user_auth/Index.vue:1-55（双栏布局）
 * - src/views/system/user_auth/RoleGrid.vue（左栏用户列表，单选）
 * - src/views/system/user_auth/AuthTree.vue:1-209（右栏用户流程权限树）
 * wfAuthType=1 表示发起权限；LI-072：清除权限必须调用 clearUserWf（由 FlowAuthTreePanel 落实）
 */
import { ref } from 'vue'
import UserSelectGrid from '../components/UserSelectGrid.vue'
import FlowAuthTreePanel from '../components/FlowAuthTreePanel.vue'
import type { AuthUserItem } from '@/api/system/roleAuth'

/** 当前选中用户：右栏流程权限树主体 */
const selectedUser = ref<AuthUserItem | null>(null)

/** 单击用户行：切换右栏流程权限树主体 */
function onUserSelect(row: AuthUserItem) {
  selectedUser.value = row
}
</script>

<template>
  <div class="user-flow-auth-view">
    <el-row :gutter="16">
      <!-- 左栏：用户列表（单选） -->
      <el-col :xs="24" :sm="24" :md="12">
        <UserSelectGrid mode="single" @select="onUserSelect" />
      </el-col>
      <!-- 右栏：用户流程权限树（wfAuthType=1 发起权限） -->
      <el-col :xs="24" :sm="24" :md="12">
        <FlowAuthTreePanel
          mode="user"
          :wf-auth-type="1"
          :subject-id="selectedUser ? selectedUser.userId : ''"
          :subject-name="selectedUser ? selectedUser.userName : ''"
        />
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.user-flow-auth-view {
  /* 窄屏两栏纵向堆叠时补充行间距（gutter 仅作用于横向） */
  :deep(.el-row) {
    row-gap: 16px;
  }

  :deep(.el-col) {
    min-width: 0;
  }
}
</style>
