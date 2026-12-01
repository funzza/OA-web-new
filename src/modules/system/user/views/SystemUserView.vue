<script setup lang="ts">
/**
 * 系统用户管理模块主视图
 * 对照旧前端：src/views/system/user/Index.vue:1-113 与 src/views/system/user/UserGrid.vue:1-467
 */
import { computed, onMounted } from 'vue'
import { ArrowDown, Plus, Delete, Check, Close, Lock, Unlock, Key } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import UserEditDialog from '../components/UserEditDialog.vue'
import { useSystemUser } from '../composables/useSystemUser'
import type { SystemUserItem } from '@/api'

type UserRowCommand = 'toggleEnable' | 'toggleLock' | 'resetPwd' | 'delete'

const {
  query,
  stateOptions,
  loading,
  loadError,
  userList,
  total,
  selectedRows,
  tableRef,
  dialogVisible,
  currentEditingUser,
  loadUserData,
  handleSearch,
  handleReset,
  handlePaginationChange,
  handleSelectionChange,
  handleAdd,
  handleEdit,
  handleSaved,
  handleBatchDelete,
  handleBatchOption,
  handleToggleEnable,
  handleToggleLock,
  handleDelete,
  handleConfigAuth,
  handleResetPassword,
  toStateFlag
} = useSystemUser()

const hasSelection = computed(() => selectedRows.value.length > 0)

function handleRowMoreCommand(command: UserRowCommand, row: SystemUserItem): void {
  if (command === 'toggleEnable') {
    void handleToggleEnable(row)
    return
  }
  if (command === 'toggleLock') {
    void handleToggleLock(row)
    return
  }
  if (command === 'resetPwd') {
    void handleResetPassword(row)
    return
  }
  void handleDelete(row)
}

onMounted(() => {
  loadUserData()
})
</script>

<template>
  <div class="system-user-view">
    <!-- 查询过滤栏 -->
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="用户名称：">
        <el-input
          v-model="query.loginName"
          placeholder="用户名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="机构名/系统角色：">
        <el-input
          v-model="query.keyword"
          placeholder="机构名/系统角色"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="是否启用：">
        <el-select v-model="query.state" placeholder="请选择..." clearable class="query-select">
          <el-option
            v-for="item in stateOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <!-- 用户数据表格 -->
    <OaTable
      ref="tableRef"
      :list="userList"
      :total="total"
      :loading="loading"
      :error="loadError"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="userId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
      @retry="loadUserData"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            :type="hasSelection ? 'danger' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Delete"
            :disabled="!hasSelection"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
          <el-button
            :type="hasSelection ? 'success' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Check"
            :disabled="!hasSelection"
            @click="handleBatchOption(2)"
          >
            批量启用
          </el-button>
          <el-button
            :type="hasSelection ? 'warning' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Close"
            :disabled="!hasSelection"
            @click="handleBatchOption(3)"
          >
            批量停用
          </el-button>
          <el-button
            :type="hasSelection ? 'info' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Lock"
            :disabled="!hasSelection"
            @click="handleBatchOption(4)"
          >
            批量锁定
          </el-button>
          <el-button
            :type="hasSelection ? 'warning' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Unlock"
            :disabled="!hasSelection"
            @click="handleBatchOption(5)"
          >
            批量解锁
          </el-button>
          <el-button
            :type="hasSelection ? 'danger' : 'default'"
            plain
            class="batch-action-btn"
            :icon="Key"
            :disabled="!hasSelection"
            @click="handleBatchOption(1)"
          >
            批量重置密码
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="userName" label="用户名称" min-width="124" show-overflow-tooltip />
      <el-table-column prop="loginCode" label="登录账号" min-width="124" show-overflow-tooltip />
      <el-table-column prop="userType" label="账号类型" min-width="112">
        <template #default="{ row }">
          <span v-if="toStateFlag(row.userType) === 1">系统管理员</span>
          <span v-else-if="toStateFlag(row.userType) === 2">管理员</span>
          <span v-else-if="toStateFlag(row.userType) === 3">普通用户</span>
          <span v-else>{{ row.userType !== '' && row.userType != null ? row.userType : '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="机构" min-width="150" show-overflow-tooltip />
      <el-table-column prop="lockState" label="锁定状态" min-width="104" align="center">
        <template #default="{ row }">
          <span v-if="toStateFlag(row.lockState) === 0">未锁定</span>
          <span v-else-if="toStateFlag(row.lockState) === 1">已锁定</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column prop="state" label="启用状态" min-width="104" align="center">
        <template #default="{ row }">
          <el-tag v-if="toStateFlag(row.state) === 0" type="danger">已停用</el-tag>
          <span v-else-if="toStateFlag(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="196" fixed="right" align="center">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row as SystemUserItem)"
              >编辑</el-button
            >
            <el-button link type="primary" @click="handleConfigAuth">角色</el-button>
            <el-dropdown
              trigger="click"
              @command="(cmd) => handleRowMoreCommand(cmd as UserRowCommand, row as SystemUserItem)"
            >
              <el-button link type="primary" class="row-more-btn">
                更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-if="toStateFlag(row.state) === 1 || toStateFlag(row.state) === 0"
                    command="toggleEnable"
                  >
                    {{ toStateFlag(row.state) === 1 ? '停用' : '启用' }}
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="toStateFlag(row.lockState) === 1 || toStateFlag(row.lockState) === 0"
                    command="toggleLock"
                  >
                    {{ toStateFlag(row.lockState) === 1 ? '解锁' : '锁定' }}
                  </el-dropdown-item>
                  <el-dropdown-item command="resetPwd">重置密码</el-dropdown-item>
                  <el-dropdown-item command="delete" divided class="danger-dropdown-item">
                    删除
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 用户新增/编辑弹窗 -->
    <UserEditDialog
      v-model="dialogVisible"
      :editing-user="currentEditingUser"
      @saved="handleSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 140px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.batch-action-btn.is-disabled {
  color: var(--text-disabled);
  background-color: var(--surface-2);
  border-color: var(--line);
}

.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  white-space: nowrap;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  :deep(.el-dropdown) {
    display: inline-flex;
    align-items: center;
  }
}

.row-more-btn {
  display: inline-flex;
  align-items: center;
}
</style>
