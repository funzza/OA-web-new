<script setup lang="ts">
/**
 * 系统角色管理主视图（T-0015，/system/role）
 * 对照旧前端：src/views/system/role/Role.vue:1-127、src/views/system/role/RoleGrid.vue:1-408
 * 批量操作入参为 roleId JSON 数组（对齐旧 RoleGrid.vue:298-313）
 * 删除后重置查询条件并回第 1 页；启停与保存后保留当前页（对齐旧 reload/curPageReload 语义）
 */
import { onMounted, reactive, ref } from 'vue'
import { Plus, Delete, Check, Close, Refresh } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  pageRoleApi,
  deleteRoleApi,
  enableRoleApi,
  disableRoleApi,
  deleteRoleBatchApi,
  enableRoleBatchApi,
  disableRoleBatchApi,
  type RoleItem
} from '@/api/system/roleAuth'
import {
  checkRoleBatchOption,
  ROLE_BATCH_OPTION_META,
  toStateFlag
} from '../composables/roleAuthPure'
import { DEFAULT_ROLE_QUERY, type RoleBatchOptionType } from '../types'
import RoleEditDialog from '../components/RoleEditDialog.vue'

/** 查询参数（对齐旧 role/RoleGrid.vue:94-100 的 paramData） */
const query = reactive({ ...DEFAULT_ROLE_QUERY })

const loading = ref(false)
const roleList = ref<RoleItem[]>([])
const total = ref(0)
const selectedRows = ref<RoleItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 角色编辑弹窗状态 */
const dialogVisible = ref(false)
const currentRole = ref<RoleItem | null>(null)

async function loadRoleData() {
  loading.value = true
  try {
    const res = await pageRoleApi(query)
    roleList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：重置回第 1 页 */
function handleSearch() {
  query.pageNo = 1
  loadRoleData()
}

/** 重置：恢复初始查询条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_ROLE_QUERY)
  loadRoleData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  loadRoleData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as RoleItem[]
}

/** 新增 */
function handleAdd() {
  currentRole.value = null
  dialogVisible.value = true
}

/** 编辑 */
function handleEdit(row: RoleItem) {
  currentRole.value = row
  dialogVisible.value = true
}

/** 弹窗保存完成：保留当前页刷新 */
function handleSaved() {
  loadRoleData()
}

/** 批量操作（1 删除 / 2 启用 / 3 停用） */
async function handleBatchOption(type: RoleBatchOptionType) {
  const check = checkRoleBatchOption(selectedRows.value, type)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  const meta = ROLE_BATCH_OPTION_META[type]
  try {
    await ElMessageBox.confirm(meta.confirmMsg, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (type === 1) {
    await deleteRoleBatchApi(check.ids)
  } else if (type === 2) {
    await enableRoleBatchApi(check.ids)
  } else {
    await disableRoleBatchApi(check.ids)
  }
  ElMessage.success(meta.successMsg)
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loadRoleData()
}

/** 单行启用/停用：保留当前页 */
async function handleToggleEnable(row: RoleItem) {
  const role = row
  // toStateFlag 防 Jackson null→"" 空串误判：空态与 0 一并不走「停用」动作
  const isEnabled = toStateFlag(role.state) === 1
  const actionText = isEnabled ? '停用' : '启用'
  try {
    await ElMessageBox.confirm(`您确定${actionText}【${role.roleName}】角色吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  if (isEnabled) {
    await disableRoleApi(role.roleId)
    ElMessage.success('已停用！')
  } else {
    await enableRoleApi(role.roleId)
    ElMessage.success('已启用！')
  }
  loadRoleData()
}

/** 单行删除：重置查询条件并回第 1 页（对齐旧 Role.vue:60 的 rolePageReload 语义） */
async function handleDelete(row: RoleItem) {
  const role = row
  try {
    await ElMessageBox.confirm(`您确认删除角色【${role.roleName}】吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await deleteRoleApi(role.roleId)
  ElMessage.success('删除成功！')
  Object.assign(query, DEFAULT_ROLE_QUERY)
  loadRoleData()
}

onMounted(() => {
  loadRoleData()
})
</script>

<template>
  <div class="system-role-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="角色名称：">
        <el-input
          v-model="query.roleName"
          placeholder="角色名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="roleList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="roleId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" :icon="Plus" @click="handleAdd">添加</el-button>
          <el-button :icon="Refresh" @click="handleReset">刷新</el-button>
          <el-button
            type="danger"
            plain
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="handleBatchOption(1)"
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
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="roleName" label="角色名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="roleDesc" label="角色描述" min-width="180" show-overflow-tooltip />
      <el-table-column prop="sort" label="排序" min-width="80" align="center" />
      <el-table-column label="状态" min-width="90">
        <template #default="{ row }">
          <!-- toStateFlag 防 Jackson null→"" 空串误判：空态走 '-' 分支而非误显已停用 -->
          <el-tag v-if="toStateFlag(row.state) === 0" type="danger">已停用</el-tag>
          <span v-else-if="toStateFlag(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="220" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleEdit(row as RoleItem)">编辑</el-button>
            <el-button
              v-if="toStateFlag(row.state) === 1"
              link
              type="warning"
              @click="handleToggleEnable(row as RoleItem)"
            >
              停用
            </el-button>
            <el-button
              v-else-if="toStateFlag(row.state) === 0"
              link
              type="success"
              @click="handleToggleEnable(row as RoleItem)"
            >
              启用
            </el-button>
            <el-button link type="danger" @click="handleDelete(row as RoleItem)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <RoleEditDialog v-model="dialogVisible" :role="currentRole" @saved="handleSaved" />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
