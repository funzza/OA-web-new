<script setup lang="ts">
/**
 * 角色菜单配置视图（T-0015，/system/rolemenu）
 * 对照旧前端：src/views/system/role_menu/Index.vue:1-50（左侧角色列表 + 右侧菜单权限树）
 * LI-073：父子勾选联动与半选祖先收集由 MenuAuthTreePanel 落实
 */
import { ref } from 'vue'
import type { RoleItem } from '@/api/system/roleAuth'
import RoleSelectGrid from '../components/RoleSelectGrid.vue'
import MenuAuthTreePanel from '../components/MenuAuthTreePanel.vue'

/** 当前选中角色（驱动右侧菜单树） */
const selectedRole = ref<RoleItem | null>(null)

function handleRoleSelect(row: RoleItem) {
  selectedRole.value = row
}
</script>

<template>
  <div class="role-menu-auth-view">
    <el-row :gutter="16">
      <el-col :xs="24" :sm="24" :md="12">
        <RoleSelectGrid :only-enabled="false" @select="handleRoleSelect" />
      </el-col>
      <el-col :xs="24" :sm="24" :md="12">
        <MenuAuthTreePanel
          mode="role"
          :subject-id="selectedRole ? selectedRole.roleId : ''"
          :subject-name="selectedRole ? selectedRole.roleName : ''"
        />
      </el-col>
    </el-row>
  </div>
</template>

<style scoped lang="scss">
.role-menu-auth-view {
  :deep(.el-row) {
    row-gap: 16px;
  }

  :deep(.el-col) {
    min-width: 0;
  }
}
</style>
