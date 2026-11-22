<script setup lang="ts">
/**
 * 用户选择列表面板（T-0015）
 * 供 /system/authmanage（multi 模式 + 赋权筛选 + 考照赋权）、/system/userauth、
 * /system/usersearchauth（single 模式）以及权限复制源用户选择（sourcePickerMode）复用
 * 对照旧前端：src/views/system/auth_manage/UserGrid.vue:1-305、src/views/system/user_auth/RoleGrid.vue:1-249、
 * src/views/system/auth_manage/PageUserModal.vue（源用户选择）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  pageAuthUserApi,
  type AuthUserItem,
  type AuthUserPageQueryParams
} from '@/api/system/roleAuth'
import { formatUserTypeText, toStateFlag } from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    /** 面板标题 */
    caption?: string
    /** single：单选行（流程权限页）；multi：多选目标用户（权限管理页） */
    mode?: 'single' | 'multi'
    /** 是否显示「是否赋权」筛选下拉（authmanage 页） */
    showHasAuthFilter?: boolean
    /** 是否显示「考照赋权」按钮（authmanage 页） */
    showCopyButton?: boolean
    /** 权限复制源用户模式：只列已赋权用户、每页 5 条 */
    sourcePickerMode?: boolean
  }>(),
  {
    caption: '用户列表',
    mode: 'single',
    showHasAuthFilter: false,
    showCopyButton: false,
    sourcePickerMode: false
  }
)

const emit = defineEmits<{
  (e: 'select', row: AuthUserItem): void
  (e: 'copy', targets: AuthUserItem[]): void
  (e: 'refresh'): void
}>()

const loading = ref(false)
const userList = ref<AuthUserItem[]>([])
const total = ref(0)
/** 多选模式的复制目标用户 */
const selectedTargets = ref<AuthUserItem[]>([])
const currRow = ref<AuthUserItem | null>(null)

const query = reactive({
  pageNo: 1,
  pageSize: props.sourcePickerMode ? 5 : 10,
  loginName: '',
  hasAuth: '' as string | number
})

/** 是否赋权下拉选项（对齐旧 auth_manage/UserGrid.vue:16-21） */
const hasAuthOptions = [
  { value: '', label: '请选择' },
  { value: '1', label: '已赋权' },
  { value: '0', label: '未赋权' }
]

/** 是否多选模式 */
const isMulti = computed(() => props.mode === 'multi')

/**
 * 组装查询参数（对齐三份旧副本的 paramData）：
 * sourcePickerMode：{ pageNo, pageSize:5, entId:'', loginName, state:1, deleteMark:0, hasAuth:1 }
 * multi：{ pageNo, pageSize, entId:'', loginName, hasAuth, state:1, deleteMark:0 }
 * single：{ pageNo, pageSize, entId:'', loginName, state:1, deleteMark:0 }
 */
function buildQuery(): AuthUserPageQueryParams {
  const base: AuthUserPageQueryParams = {
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    entId: '',
    loginName: query.loginName,
    state: 1,
    deleteMark: 0
  }
  if (props.sourcePickerMode) {
    base.hasAuth = 1
  } else if (isMulti.value) {
    base.hasAuth = query.hasAuth
  }
  return base
}

async function loadData() {
  loading.value = true
  try {
    const res = await pageAuthUserApi(buildQuery())
    userList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 搜索：重置回第 1 页 */
function handleSearch() {
  query.pageNo = 1
  loadData()
}

/** 刷新：重置查询条件并回第 1 页 */
function handleRefresh() {
  query.pageNo = 1
  query.loginName = ''
  query.hasAuth = ''
  loadData()
  emit('refresh')
}

/** 赋权筛选变更即查询 */
function handleHasAuthChange() {
  query.pageNo = 1
  loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  loadData()
}

function handleRowClick(row: unknown) {
  currRow.value = row as AuthUserItem
  emit('select', currRow.value)
}

function handleSelectionChange(rows: unknown[]) {
  selectedTargets.value = rows as AuthUserItem[]
}

/** 考照赋权：发射选中的目标用户 */
function handleCopy() {
  if (!selectedTargets.value.length) {
    return
  }
  emit('copy', selectedTargets.value)
}

/** 装饰性勾选：仅当前选中行显示勾选且禁用（对齐旧 user_auth/RoleGrid.vue:26-31） */
function isCurrent(row: { userId?: number | string }) {
  if (!currRow.value) return false
  return String(currRow.value.userId) === String(row.userId)
}

defineExpose({ reload: loadData })

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="user-select-grid">
    <div class="panel-heading">
      <span class="panel-caption">{{ caption }}</span>
      <div class="panel-actions">
        <el-select
          v-if="showHasAuthFilter"
          v-model="query.hasAuth"
          class="has-auth-select"
          placeholder="是否赋权"
          @change="handleHasAuthChange"
        >
          <el-option
            v-for="item in hasAuthOptions"
            :key="String(item.value)"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-input
          v-model="query.loginName"
          class="user-search-input"
          placeholder="用户名称"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
        <el-button
          v-if="showCopyButton"
          type="primary"
          plain
          :disabled="selectedTargets.length === 0"
          @click="handleCopy"
        >
          考照赋权
        </el-button>
      </div>
    </div>

    <OaTable
      :list="userList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="userId"
      @pagination-change="handlePaginationChange"
      @row-click="handleRowClick"
      @selection-change="handleSelectionChange"
    >
      <el-table-column v-if="isMulti" type="selection" width="50" align="center" />
      <el-table-column v-else label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox :model-value="isCurrent(row)" disabled />
        </template>
      </el-table-column>
      <el-table-column prop="userName" label="用户名称" min-width="110" show-overflow-tooltip />
      <el-table-column prop="loginCode" label="登录账号" min-width="110" show-overflow-tooltip />
      <el-table-column label="账号类型" min-width="100">
        <template #default="{ row }">
          <span>{{ formatUserTypeText(row.userType) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="机构" min-width="120" show-overflow-tooltip />
      <el-table-column v-if="isMulti" label="是否赋权限" min-width="100">
        <template #default="{ row }">
          <!-- toStateFlag 防 Jackson null→"" 空串误判：空态走 '-' 分支而非误显未赋权 -->
          <el-tag v-if="toStateFlag(row.hasAuth) === 0" type="danger">未赋权</el-tag>
          <span v-else-if="toStateFlag(row.hasAuth) === 1">已赋权</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <template v-else>
        <el-table-column label="锁定状态" min-width="95">
          <template #default="{ row }">
            <span v-if="toStateFlag(row.lockState) === 0">未锁定</span>
            <span v-else-if="toStateFlag(row.lockState) === 1">已锁定</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column label="启用状态" min-width="95">
          <template #default="{ row }">
            <span v-if="toStateFlag(row.state) === 0">已停用</span>
            <span v-else-if="toStateFlag(row.state) === 1">已启用</span>
            <span v-else>-</span>
          </template>
        </el-table-column>
      </template>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.user-select-grid {
  min-width: 0;
  overflow: hidden;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;

  :deep(.oa-table) {
    min-width: 0;
    overflow: hidden;
  }

  :deep(.table-pagination) {
    max-width: 100%;
    overflow: hidden;
  }

  :deep(.table-pagination .el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px 0;
    max-width: 100%;
  }
}

.panel-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-caption {
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.has-auth-select {
  width: 120px;
}

.user-search-input {
  width: 150px;
}
</style>
