<script setup lang="ts">
/**
 * 角色选择列表面板（T-0015）
 * 供 /system/rolemenu 与 /system/roleauth 复用：角色名称搜索、分页、单行点击选中
 * 对照旧前端：src/views/system/role_menu/RoleGrid.vue:1-231、src/views/system/role_auth/RoleGrid.vue:1-250
 * onlyEnabled 切换两套查询参数：rolemenu 页 state 传空串；roleauth 页只列启用角色（state=1, deleteMark=0）
 */
import { onMounted, reactive, ref } from 'vue'
import { Refresh, Search } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageRoleApi, type RoleItem } from '@/api/system/roleAuth'
import { toStateFlag } from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    /** 面板标题 */
    caption?: string
    /** 是否只列启用角色（roleauth 页为 true） */
    onlyEnabled?: boolean
  }>(),
  {
    caption: '角色列表',
    onlyEnabled: false
  }
)

const emit = defineEmits<{
  (e: 'select', row: RoleItem): void
  (e: 'refresh'): void
}>()

const loading = ref(false)
const loadError = ref('')
const roleList = ref<RoleItem[]>([])
const total = ref(0)
/** 当前选中行（仅用于装饰性勾选列） */
const currRow = ref<RoleItem | null>(null)

const query = reactive({
  pageNo: 1,
  pageSize: 10,
  roleName: ''
})

/** 组装查询参数：entId 始终传空串（对齐旧代码看似冗余的参数） */
function buildQuery() {
  const base = {
    pageNo: query.pageNo,
    pageSize: query.pageSize,
    entId: '',
    roleName: query.roleName,
    state: props.onlyEnabled ? 1 : ''
  }
  return props.onlyEnabled ? { ...base, deleteMark: 0 } : base
}

async function loadData() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await pageRoleApi(buildQuery())
    roleList.value = res.list || []
    total.value = res.total || 0
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message.trim() : ''
    roleList.value = []
    total.value = 0
    loadError.value = message && !/^-?\d+$/.test(message) ? message : '角色列表加载失败，请稍后重试'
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
  query.roleName = ''
  loadData()
  emit('refresh')
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  loadData()
}

function handleCurrentPageChange(pageNo: number) {
  handlePaginationChange({ pageNo, pageSize: query.pageSize })
}

function handleRowClick(row: unknown) {
  currRow.value = row as RoleItem
  emit('select', currRow.value)
}

/** 装饰性勾选：仅当前选中行显示勾选且禁用（对齐旧 role_menu/RoleGrid.vue:26-31） */
function isCurrent(row: { roleId?: number | string }) {
  if (!currRow.value) return false
  return String(currRow.value.roleId) === String(row.roleId)
}

defineExpose({ reload: loadData })

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="role-select-grid">
    <div class="panel-heading">
      <span class="panel-caption">{{ caption }}</span>
      <div class="panel-actions">
        <el-input
          v-model="query.roleName"
          class="role-search-input"
          placeholder="角色名称"
          clearable
          @keyup.enter="handleSearch"
          @clear="handleSearch"
        />
        <el-button type="primary" :icon="Search" @click="handleSearch">搜索</el-button>
        <el-button :icon="Refresh" @click="handleRefresh">刷新</el-button>
      </div>
    </div>

    <OaTable
      :list="roleList"
      :total="total"
      :loading="loading"
      :error="loadError"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      :show-pagination="false"
      row-key="roleId"
      @pagination-change="handlePaginationChange"
      @row-click="handleRowClick"
      @retry="loadData"
    >
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox :model-value="isCurrent(row)" disabled />
        </template>
      </el-table-column>
      <el-table-column prop="roleName" label="角色名称" min-width="120" show-overflow-tooltip />
      <el-table-column label="状态" min-width="90" align="center">
        <template #default="{ row }">
          <!-- toStateFlag 防 Jackson null→"" 空串误判：空态走 '-' 分支而非误显已停用 -->
          <el-tag v-if="toStateFlag(row.state) === 0" type="danger">已停用</el-tag>
          <span v-else-if="toStateFlag(row.state) === 1">已启用</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
    </OaTable>

    <div v-if="total > 0 && !loadError" class="compact-pagination">
      <el-pagination
        :current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        :pager-count="5"
        size="small"
        background
        @current-change="handleCurrentPageChange"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.role-select-grid {
  min-width: 0;
  overflow: hidden;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  padding: 16px;

  :deep(.oa-table) {
    min-width: 0;
    padding: 0;
    border: none;
    box-shadow: none;
    background-color: transparent;
  }
}

.compact-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
  padding-top: 10px;
  border-top: 1px solid var(--line-soft);

  :deep(.el-pagination) {
    flex-wrap: nowrap;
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

.role-search-input {
  width: 150px;
}
</style>
