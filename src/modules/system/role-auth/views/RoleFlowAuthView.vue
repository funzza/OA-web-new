<script setup lang="ts">
/**
 * 角色流程权限页（/system/roleauth）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/role_auth/Index.vue:1-54（双栏布局）
 * - src/views/system/role_auth/RoleGrid.vue（左栏角色列表，只列启用角色）
 * - src/views/system/role_auth/AuthTree.vue:1-365（右栏角色流程权限树）
 * 机构范围弹窗由 FlowAuthTreePanel 内部渲染（LI-072/LI-074 落点），本视图只做角色选中联动
 */
import { ref } from 'vue'
import RoleSelectGrid from '../components/RoleSelectGrid.vue'
import FlowAuthTreePanel from '../components/FlowAuthTreePanel.vue'
import type { RoleItem } from '@/api/system/roleAuth'

/** 当前选中角色：右栏流程权限树主体 */
const selectedRole = ref<RoleItem | null>(null)

/** 单击角色行：切换右栏流程权限树主体 */
function onRoleSelect(row: RoleItem) {
  selectedRole.value = row
}
</script>

<template>
  <div class="role-flow-auth-view">
    <el-row :gutter="16">
      <!-- 左栏：启用角色列表（单选） -->
      <el-col :xs="24" :sm="24" :md="12">
        <RoleSelectGrid :only-enabled="true" @select="onRoleSelect" />
      </el-col>
      <!-- 右栏：角色流程权限树（机构范围弹窗由面板内部渲染） -->
      <el-col :xs="24" :sm="24" :md="12">
        <FlowAuthTreePanel
          mode="role"
          :subject-id="selectedRole ? selectedRole.roleId : ''"
          :subject-name="selectedRole ? selectedRole.roleName : ''"
        />
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.role-flow-auth-view {
  /* 窄屏两栏纵向堆叠时补充行间距（gutter 仅作用于横向） */
  :deep(.el-row) {
    row-gap: 16px;
  }

  :deep(.el-col) {
    min-width: 0;
  }
}
</style>
