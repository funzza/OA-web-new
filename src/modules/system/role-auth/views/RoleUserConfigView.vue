<script setup lang="ts">
/**
 * 角色用户配置视图（T-0015，/system/roleuser）
 * 对照旧前端：src/views/system/role_user/Index.vue:1-540（用户查询、全选去重、配置/清除角色）
 * LI-074：全选按 userId 去重；角色弹窗分页与页码跳转绑定角色分页自身（RoleAssignDialog 内落实）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { Plus, Minus } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  listAllUserRoleApi,
  clearRelaRoleApi,
  listOrgApi,
  type UserRoleItem,
  type OrgOptionItem
} from '@/api/system/roleAuth'
import { buildRoleNamesText, dedupeByIds } from '../composables/roleAuthPure'
import { DEFAULT_USER_ROLE_QUERY } from '../types'
import RoleAssignDialog from '../components/RoleAssignDialog.vue'

/** 查询参数（对齐旧 role_user/Index.vue 查询字段） */
const query = reactive({ ...DEFAULT_USER_ROLE_QUERY })

const loading = ref(false)
const userList = ref<UserRoleItem[]>([])
const total = ref(0)
const selectedUsers = ref<UserRoleItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
const allChecked = ref(false)

/** 所属部门下拉（旧 role_user/Index.vue:321-329：GET /sm/org/listOrg） */
const orgOptions = ref<OrgOptionItem[]>([])

/** 是否配置角色下拉选项（旧 role_user/Index.vue:9-13） */
const haveRoleOptions = [
  { value: '', label: '请选择' },
  { value: '1', label: '已配置' },
  { value: '0', label: '未配置' }
]

/** 角色配置弹窗状态 */
const assignDialogVisible = ref(false)
const assignTargetUser = ref<UserRoleItem | null>(null)
const assignBatchIds = ref<Array<number | string>>([])

/** 批量配置目标用户 ID：多选 + 全选合并后按 userId 去重（LI-074） */
const batchUserIds = computed(() =>
  dedupeByIds(selectedUsers.value, (item) => item.userId).map((item) => item.userId)
)

async function loadUserData() {
  loading.value = true
  try {
    const res = await listAllUserRoleApi(query)
    userList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

async function loadOrgData() {
  const list = await listOrgApi()
  orgOptions.value = Array.isArray(list) ? list : []
}

function handleSearch() {
  query.pageNo = 1
  loadUserData()
}

function handleReset() {
  Object.assign(query, DEFAULT_USER_ROLE_QUERY)
  loadUserData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  loadUserData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedUsers.value = rows as UserRoleItem[]
  if (allChecked.value && selectedUsers.value.length < userList.value.length) {
    allChecked.value = false
  }
}

/** 全选/取消：选中集合按 userId 去重（LI-074） */
function handleToggleAll() {
  allChecked.value = !allChecked.value
  if (allChecked.value) {
    selectedUsers.value = dedupeByIds(
      [...selectedUsers.value, ...userList.value],
      (item) => item.userId
    )
    userList.value.forEach((row) => {
      tableRef.value?.toggleRowSelection(row, true)
    })
  } else {
    selectedUsers.value = []
    tableRef.value?.clearSelection()
  }
}

/** 单行配置角色 */
function handleConfigRole(row: UserRoleItem) {
  assignTargetUser.value = row
  assignBatchIds.value = []
  assignDialogVisible.value = true
}

/** 批量配置角色 */
function handleBatchConfigRole() {
  assignTargetUser.value = null
  assignBatchIds.value = batchUserIds.value.slice()
  assignDialogVisible.value = true
}

/** 单行清除角色 */
async function handleClearRole(row: UserRoleItem) {
  const target = row
  try {
    await ElMessageBox.confirm(`您确认清除用户【${target.userName}】的角色吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await clearRelaRoleApi(target.userId)
  ElMessage.success('清除成功！')
  loadUserData()
}

/** 弹窗保存完成 */
function handleAssignSaved() {
  assignDialogVisible.value = false
  selectedUsers.value = []
  allChecked.value = false
  tableRef.value?.clearSelection()
  loadUserData()
}

onMounted(() => {
  loadOrgData()
  loadUserData()
})
</script>

<template>
  <div class="role-user-config-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="是否配置角色：">
        <el-select v-model="query.haveRole" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="item in haveRoleOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="所属部门：">
        <el-select v-model="query.orgId" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="item in orgOptions"
            :key="String(item.orgId)"
            :label="item.orgName"
            :value="item.orgId"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="用户名称：">
        <el-input
          v-model="query.userName"
          placeholder="用户名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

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
          <el-button
            :type="allChecked ? 'warning' : undefined"
            :plain="allChecked"
            :icon="allChecked ? Minus : Plus"
            @click="handleToggleAll"
          >
            {{ allChecked ? '取消' : '全选' }}
          </el-button>
          <el-button
            type="primary"
            :disabled="batchUserIds.length === 0"
            @click="handleBatchConfigRole"
          >
            批量配置角色
          </el-button>
        </div>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="loginCode" label="登录账号" min-width="120" show-overflow-tooltip />
      <el-table-column prop="userName" label="用户名称" min-width="110" show-overflow-tooltip />
      <el-table-column prop="orgName" label="机构" min-width="130" show-overflow-tooltip />
      <el-table-column prop="stationName" label="岗位" min-width="110" show-overflow-tooltip />
      <el-table-column label="角色配置情况" min-width="200">
        <template #default="{ row }">
          <span>{{ buildRoleNamesText(row.roles) || '-' }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="160" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" @click="handleConfigRole(row as UserRoleItem)">
              配置角色
            </el-button>
            <el-button link type="danger" @click="handleClearRole(row as UserRoleItem)">
              清除角色
            </el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <RoleAssignDialog
      v-model="assignDialogVisible"
      :user="assignTargetUser"
      :batch-user-ids="assignBatchIds"
      @saved="handleAssignSaved"
    />
  </div>
</template>

<style scoped lang="scss">
.query-select {
  width: 160px;
}

.query-input {
  width: 160px;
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
