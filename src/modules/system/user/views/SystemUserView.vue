<script setup lang="ts">
/**
 * 系统用户管理模块主视图
 * 对照旧前端：src/views/system/user/Index.vue:1-113 与 src/views/system/user/UserGrid.vue:1-467
 */
import { onMounted } from 'vue'
import { Plus, Delete, Check, Close, Lock, Unlock, Key } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import UserEditDialog from '../components/UserEditDialog.vue'
import { useSystemUser } from '../composables/useSystemUser'
import type { SystemUserItem } from '@/api'

const {
  query,
  stateOptions,
  loading,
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
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="userId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button
            type="danger"
            plain
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="handleBatchDelete"
          >
            批量删除
          </el-button>
          <el-button
            type="success"
            plain
            :icon="Check"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(2)"
          >
            批量启用
          </el-button>
          <el-button
            type="warning"
            plain
            :icon="Close"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(3)"
          >
            批量停用
          </el-button>
          <el-button
            type="info"
            plain
            :icon="Lock"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(4)"
          >
            批量锁定
          </el-button>
          <el-button
            type="warning"
            plain
            :icon="Unlock"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(5)"
          >
            批量解锁
          </el-button>
          <el-button
            type="danger"
            plain
            :icon="Key"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(1)"
          >
            批量重置密码
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="userName" label="用户名称" min-width="120" />
      <el-table-column prop="loginCode" label="登录账号" min-width="120" />
      <el-table-column prop="userType" label="账号类型" min-width="110">
        <template #default="{ row }">
          <span v-if="toStateFlag(row.userType) === 1">系统管理员</span>
          <span v-else-if="toStateFlag(row.userType) === 2">管理员</span>
          <span v-else-if="toStateFlag(row.userType) === 3">普通用户</span>
          <span v-else>{{ row.userType !== '' && row.userType != null ? row.userType : '-' }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="机构" min-width="140" />
      <el-table-column prop="lockState" label="锁定状态" min-width="100">
        <template #default="{ row }">
          <span v-if="toStateFlag(row.lockState) === 0">未锁定</span>
          <span v-else-if="toStateFlag(row.lockState) === 1">已锁定</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column prop="state" label="启用状态" min-width="100">
        <template #default="{ row }">
          <el-tag v-if="toStateFlag(row.state) === 0" type="danger">已停用</el-tag>
          <span v-else-if="toStateFlag(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="360" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row as SystemUserItem)"
              >编辑</el-button
            >
            <el-button
              v-if="toStateFlag(row.state) === 1"
              link
              type="warning"
              @click="handleToggleEnable(row as SystemUserItem)"
            >
              停用
            </el-button>
            <el-button
              v-else-if="toStateFlag(row.state) === 0"
              link
              type="success"
              @click="handleToggleEnable(row as SystemUserItem)"
            >
              启用
            </el-button>
            <el-button
              v-if="toStateFlag(row.lockState) === 1"
              link
              type="success"
              @click="handleToggleLock(row as SystemUserItem)"
            >
              解锁
            </el-button>
            <el-button
              v-else-if="toStateFlag(row.lockState) === 0"
              link
              type="warning"
              @click="handleToggleLock(row as SystemUserItem)"
            >
              锁定
            </el-button>
            <el-button link type="danger" @click="handleDelete(row as SystemUserItem)"
              >删除</el-button
            >
            <el-button link type="primary" @click="handleConfigAuth">配置权限</el-button>
            <el-button link type="danger" @click="handleResetPassword(row as SystemUserItem)">
              重置密码
            </el-button>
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

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
