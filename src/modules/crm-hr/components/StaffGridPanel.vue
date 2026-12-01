<script setup lang="ts">
/**
 * 员工管理-员工列表面板（T-0022：/crm/staff 右栏）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/StaffGrid.vue（查询栏 + 工具栏 + 表格 + 分页）
 */
import { computed, ref } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { CrmStaffItem } from '@/api/crm/hr'

const props = withDefaults(
  defineProps<{
    list: CrmStaffItem[]
    total: number
    loading: boolean
    error?: string | boolean
    pageNo: number
    pageSize: number
    staffName: string
    stationName: string
    /** 只显示有效员工（勾选时 state=1，否则 ''） */
    onlyValid: boolean
    selectedRows: CrmStaffItem[]
    /** 跨企业写保护（选中机构 entId 与登录用户 entId 不同时禁用操作） */
    crossEnterprise: boolean
    selectedStaffId: number | string
  }>(),
  {
    error: false
  }
)

const emit = defineEmits<{
  (e: 'update:staff-name', val: string): void
  (e: 'update:station-name', val: string): void
  (e: 'update:only-valid', val: boolean): void
  (e: 'search'): void
  (e: 'reset'): void
  (e: 'add'): void
  (e: 'edit', row: CrmStaffItem): void
  (e: 'delete', row: CrmStaffItem): void
  (e: 'enable', row: CrmStaffItem): void
  (e: 'disable', row: CrmStaffItem): void
  (e: 'batch', op: 'delete' | 'enable' | 'disable'): void
  (e: 'row-click', row: CrmStaffItem): void
  (e: 'selection-change', rows: unknown[]): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
  (e: 'retry'): void
}>()

const batchDisabled = computed(() => props.selectedRows.length === 0 || props.crossEnterprise)

const batchDisabledHint = computed(() => {
  if (props.crossEnterprise) return '请先在左侧机构树选择本企业部门'
  if (props.selectedRows.length === 0) return '勾选员工后可批量操作'
  return ''
})

const tableRef = ref<{ clearSelection: () => void } | null>(null)
defineExpose({ tableRef })
</script>

<template>
  <div class="staff-grid-panel">
    <OaSearchBar :search-loading="loading" @search="emit('search')" @reset="emit('reset')">
      <el-form-item label="姓名：">
        <el-input
          :model-value="staffName"
          placeholder="员工名称"
          clearable
          class="query-input"
          @update:model-value="(val) => emit('update:staff-name', String(val ?? ''))"
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item label="岗位名称：">
        <el-input
          :model-value="stationName"
          placeholder="岗位名称"
          clearable
          class="query-input"
          @update:model-value="(val) => emit('update:station-name', String(val ?? ''))"
          @keyup.enter="emit('search')"
        />
      </el-form-item>
      <el-form-item>
        <el-checkbox
          :model-value="onlyValid"
          @update:model-value="(val) => emit('update:only-valid', Boolean(val))"
        >
          只显示有效员工
        </el-checkbox>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :error="error"
      error-title="员工列表加载失败"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="staffId"
      highlight-current-row
      @selection-change="emit('selection-change', $event)"
      @pagination-change="emit('pagination-change', $event)"
      @row-click="emit('row-click', $event as CrmStaffItem)"
      @retry="emit('retry')"
    >
      <template #toolbar-left>
        <el-tooltip
          content="请先在左侧机构树选择本企业部门"
          :disabled="!crossEnterprise"
          placement="top"
        >
          <span class="toolbar-btn-wrap">
            <el-button type="primary" :icon="Plus" :disabled="crossEnterprise" @click="emit('add')">
              新增
            </el-button>
          </span>
        </el-tooltip>
        <el-tooltip :content="batchDisabledHint" :disabled="!batchDisabled" placement="top">
          <span class="toolbar-btn-wrap">
            <el-button
              :type="batchDisabled ? 'default' : 'danger'"
              :plain="!batchDisabled"
              class="batch-action-btn"
              :icon="Delete"
              :disabled="batchDisabled"
              @click="emit('batch', 'delete')"
            >
              批量删除
            </el-button>
          </span>
        </el-tooltip>
        <el-tooltip :content="batchDisabledHint" :disabled="!batchDisabled" placement="top">
          <span class="toolbar-btn-wrap">
            <el-button
              :type="batchDisabled ? 'default' : 'success'"
              :plain="!batchDisabled"
              class="batch-action-btn"
              :icon="Check"
              :disabled="batchDisabled"
              @click="emit('batch', 'enable')"
            >
              批量启用
            </el-button>
          </span>
        </el-tooltip>
        <el-tooltip :content="batchDisabledHint" :disabled="!batchDisabled" placement="top">
          <span class="toolbar-btn-wrap">
            <el-button
              :type="batchDisabled ? 'default' : 'warning'"
              :plain="!batchDisabled"
              class="batch-action-btn"
              :icon="Close"
              :disabled="batchDisabled"
              @click="emit('batch', 'disable')"
            >
              批量停用
            </el-button>
          </span>
        </el-tooltip>
        <span v-if="batchDisabledHint" class="toolbar-hint">{{ batchDisabledHint }}</span>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="staffName" label="员工姓名" min-width="110" show-overflow-tooltip />
      <el-table-column prop="stationName" label="岗位" min-width="140" show-overflow-tooltip />
      <el-table-column prop="mobile" label="移动电话" min-width="140">
        <template #default="{ row }">
          <OaSensitiveText :value="row.mobile" type="phone" />
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="机构" min-width="160" show-overflow-tooltip />
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <!-- @click.stop：阻止冒泡触发表格 @row-click 改变选中员工（LI-024 行内操作不依赖冒泡） -->
          <el-button
            link
            type="primary"
            size="small"
            :disabled="crossEnterprise"
            @click.stop="emit('edit', row as CrmStaffItem)"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            size="small"
            :disabled="crossEnterprise"
            @click.stop="emit('delete', row as CrmStaffItem)"
          >
            删除
          </el-button>
          <el-button
            v-if="String(row.state) === '1'"
            link
            type="warning"
            size="small"
            :disabled="crossEnterprise"
            @click.stop="emit('disable', row as CrmStaffItem)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            size="small"
            :disabled="crossEnterprise"
            @click.stop="emit('enable', row as CrmStaffItem)"
          >
            启用
          </el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.staff-grid-panel {
  height: 100%;
}

.query-input {
  width: 180px;
}

.toolbar-btn-wrap {
  display: inline-flex;
}

.batch-action-btn.is-disabled {
  background-color: var(--surface-2);
  border-color: var(--line);
  color: var(--muted);
}

.toolbar-hint {
  margin-left: 4px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}
</style>
