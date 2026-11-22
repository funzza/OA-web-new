<template>
  <div class="department-schemes-page">
    <!-- 页头：标题 + 周期选择器（旧 DepartmentSchemes.vue:3-23） -->
    <div class="page-header">
      <h4 class="page-title">部门考核系数设置</h4>
      <div v-if="periodReady && periodDiscovery.items.length > 0" class="period-selector">
        <span class="period-label">考核周期：</span>
        <el-select
          :model-value="selectedPeriodValue"
          style="width: 200px"
          :disabled="!canRead"
          size="small"
          @change="handlePeriodSelectChange"
        >
          <el-option
            v-for="p in periodDiscovery.items"
            :key="p.periodType + '|' + p.periodKey"
            :label="formatPeriodLabel(p)"
            :value="p.periodType + '|' + p.periodKey"
          ></el-option>
        </el-select>
      </div>
    </div>

    <!-- 加载态（旧 :25-26） -->
    <div
      v-if="periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <!-- 周期发现失败（旧 :28-38） -->
    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="error-alert"
    >
      <el-button size="small" @click="loadDiscoveredPeriods">重试</el-button>
    </el-alert>

    <!-- 显式空态：当前无可用考核周期（旧 :40-45） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前无可用考核周期">
        <p class="empty-hint">请联系管理员配置考核周期</p>
      </el-empty>
    </div>

    <!-- 无访问权限（旧 :47-54） -->
    <div v-else-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看部门考核系数方案的权限">
        <template #extra>
          <el-button type="primary" @click="router.back()">返回</el-button>
        </template>
      </el-result>
    </div>

    <!-- 主内容（旧 :56-141） -->
    <div v-else-if="periodReady && hasValidPeriod" class="main-content">
      <div class="filter-bar">
        <el-select
          v-model="filters.status"
          placeholder="状态筛选"
          clearable
          size="small"
          style="width: 150px"
          @change="handleFilterChange"
        >
          <el-option label="草稿" value="DRAFT"></el-option>
          <el-option label="已启用" value="ENABLED"></el-option>
          <el-option label="已停用" value="DISABLED"></el-option>
        </el-select>
        <el-button v-if="canWriteSelectedPeriod" type="primary" size="small" @click="handleCreate"
          >新建方案</el-button
        >
        <el-button size="small" @click="loadSchemes">刷新</el-button>
      </div>

      <el-table
        v-loading="listLoading"
        :data="schemes"
        border
        stripe
        style="width: 100%"
        empty-text="暂无方案数据"
      >
        <el-table-column prop="name" label="方案名称" min-width="160">
          <template #default="scope">
            <el-link type="primary" @click="handleViewDetail(scope.row)">{{
              scope.row.name
            }}</el-link>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="90">
          <template #default="scope">
            <el-tag :type="getStatusType(scope.row.status)" size="small">{{
              getStatusLabel(scope.row.status)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="version" label="版本" width="170">
          <template #default="scope">
            <span>v{{ scope.row.version }}</span>
            <span v-if="scope.row.activeVersion" class="version-info"
              >(启用: v{{ scope.row.activeVersion }})</span
            >
            <span v-if="scope.row.currentDraftVersion" class="version-info"
              >(草稿: v{{ scope.row.currentDraftVersion }})</span
            >
          </template>
        </el-table-column>
        <!-- 旧 :95 列头裸英文 rootVersion，属纯前端缺陷，按 D17 中文化为「根版本」 -->
        <el-table-column prop="rootVersion" label="根版本" width="100"></el-table-column>
        <el-table-column prop="threshold" label="连续月阈值" width="100">
          <template #default="scope">{{
            isPresentValue(scope.row.threshold) ? `${scope.row.threshold} 个月` : '-'
          }}</template>
        </el-table-column>
        <el-table-column prop="associatedCount" label="关联部门" width="90">
          <template #default="scope">{{ scope.row.associatedCount || 0 }} 个</template>
        </el-table-column>
        <el-table-column prop="effectiveFromPeriod" label="生效周期" width="120">
          <template #default="scope">{{
            formatPeriodLabel(scope.row.effectiveFromPeriod) || '-'
          }}</template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="scope">
            <el-button link type="primary" size="small" @click="handleViewDetail(scope.row)"
              >查看</el-button
            >
            <el-button
              v-if="canWriteSelectedPeriod"
              link
              type="primary"
              size="small"
              @click="handleCopy(scope.row)"
              >复制</el-button
            >
            <el-dropdown
              v-if="canWriteSelectedPeriod && rowCommands(scope.row).length > 0"
              trigger="click"
              @command="(cmd: string | number | object) => handleCommand(String(cmd), scope.row)"
            >
              <el-button link type="primary" size="small">
                更多<el-icon><arrow-down /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <!-- 旧 :112-125：DRAFT → 编辑/启用/删除；ENABLED → 停用 -->
                  <el-dropdown-item
                    v-for="item in rowCommands(scope.row)"
                    :key="item.command"
                    :command="item.command"
                  >
                    {{ item.label }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>

      <el-pagination
        v-if="pagination.total > 0"
        class="pagination"
        :current-page="pagination.current"
        :page-sizes="[10, 20, 50, 100]"
        :page-size="pagination.pageSize"
        layout="total, sizes, prev, pager, next, jumper"
        :total="pagination.total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      ></el-pagination>
    </div>

    <!-- 详情抽屉（旧 :143-156） -->
    <department-scheme-detail-drawer
      v-model:visible="detailVisible"
      :scheme-id="currentSchemeId"
      :period="detailPeriod"
      :can-write="canWriteSelectedPeriod"
      @edit="handleEditFromDetail"
      @copy="handleCopyFromDetail"
      @lifecycle="handleLifecycleFromDetail"
    />

    <!-- 新建/编辑/复制弹窗（旧 :158-165） -->
    <department-scheme-editor-dialog
      v-model:visible="editorVisible"
      :scheme-id="editorSchemeId"
      :copy-from-id="copyFromId"
      :period="detailPeriod"
      @saved="handleEditorSaved"
    />

    <!-- 生命周期确认弹窗（旧 :167-180，复用共享 SchemeLifecycleDialog）；
         取消/右上角关闭 → closeLifecycle（旧 :177 lifecycleModal.visible=false） -->
    <scheme-lifecycle-dialog
      ref="lifecycleDialogRef"
      :visible="lifecycleVisible"
      :action="lifecycleAction"
      :scheme-name="lifecycleSchemeName"
      :period-label="lifecyclePeriodLabel"
      @update:visible="(value: boolean) => (value ? undefined : closeLifecycle())"
      @confirm="confirmLifecycle"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * 部门考核系数设置主视图（T-0038 G2，/performance/settings/department-schemes）
 *
 * 自旧 `src/views/performance/v2/schemes/DepartmentSchemes.vue`（只读参照
 * 基准 commit 76d3468，413 行）等价改写：列表/周期管道抽入
 * composables/useDepartmentSchemes.ts；生命周期确认弹窗与提交管道复用
 * 共享 SchemeLifecycleDialog + useSchemeLifecycle（注入部门侧 api）。
 *
 * 行为要点（逐条对照旧文件）：
 * - 权限码与个人方案页相同（旧 :244-248）：读 perf:scheme:read、写
 *   perf:scheme:save；写按钮另需选中周期合法且周期状态允许配置写
 *   （canWriteSelectedPeriod = canWrite && hasValidPeriod &&
 *   selectedPeriodWritable，旧 :237-242，后端越期拒绝 PERF_PERIOD_FROZEN）。
 * - 列表列（旧 :77-128）：方案名称/状态/版本/根版本/连续月阈值/关联部门/
 *   生效周期/操作；根版本列头由裸英文 rootVersion 中文化（D17 纯前端缺陷
 *   修复，见核对表差异汇总）。
 * - 生命周期动作（旧 :300-347）：enable 需勾选确认、disable/delete 需填
 *   原因；expectedVersion = rootVersion；幂等键每次 open 生成一次。
 * - 无「编辑新版本」按钮：与个人方案新版的有意差异（旧部门页详情/列表均
 *   仅支持编辑当前 DRAFT），见核对表差异汇总。
 * - 切周期清旧行与迟到响应守卫由 useDepartmentSchemes 修复（旧 :268、
 *   :272-289 两项纯前端缺陷，D17 授权，对照旧 PersonalSchemes.vue:330-347）。
 */
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowDown } from '@element-plus/icons-vue'
import {
  enableDepartmentScheme,
  disableDepartmentScheme,
  deleteDepartmentScheme
} from '@/api/performance-v2-settings'
import type { PeriodRef, SchemeRecord } from '@/api/performance-v2-settings'
import { usePermission } from '@/core/permission'
import {
  formatPeriodLabel,
  getStatusType,
  getStatusLabel,
  toLifecycleRecord,
  useDepartmentSchemes,
  type SchemeRowLike
} from '../composables/useDepartmentSchemes'
import { useSchemeLifecycle, type LifecycleDialogExposed } from '../composables/useSchemeLifecycle'
import { isPresentValue } from '../models/valueGuards'
import SchemeLifecycleDialog from '../components/schemes/SchemeLifecycleDialog.vue'
import DepartmentSchemeDetailDrawer from '../components/schemes/DepartmentSchemeDetailDrawer.vue'
import DepartmentSchemeEditorDialog from '../components/schemes/DepartmentSchemeEditorDialog.vue'

const route = useRoute()
const router = useRouter()

// 权限（旧 :244-248 created）：setup 同步取，等价 created 时机
const { hasPermission } = usePermission()
const canRead = hasPermission('perf:scheme:read')
const canWrite = hasPermission('perf:scheme:save')

// —— 详情抽屉 / 编辑弹窗状态（旧 :205-210 data） ——
const detailVisible = ref(false)
const currentSchemeId = ref<string | number | null>(null)
const editorVisible = ref(false)
const editorSchemeId = ref<string | number | null>(null)
const copyFromId = ref<string | number | null>(null)

// —— 列表与周期管道（切周期时同步关闭详情抽屉，对照旧 PersonalSchemes.vue:338） ——
const {
  period,
  detailPeriod,
  schemes,
  listLoading,
  filters,
  pagination,
  loadSchemes,
  handleFilterChange,
  handleSizeChange,
  handleCurrentChange
} = useDepartmentSchemes({
  route,
  onPeriodSwitchCleanup: () => {
    detailVisible.value = false
  }
})
const { periodDiscovery, periodReady, noPeriodsAvailable, hasValidPeriod, loadDiscoveredPeriods } =
  period

// —— 生命周期（启用/停用/删除；旧 :300-398） ——
const lifecycleDialogRef = ref<LifecycleDialogExposed | null>(null)
const {
  visible: lifecycleVisible,
  action: lifecycleAction,
  schemeName: lifecycleSchemeName,
  open: openLifecycle,
  handleConfirm: confirmLifecycle,
  close: closeLifecycle
} = useSchemeLifecycle({
  api: {
    enable: enableDepartmentScheme,
    disable: disableDepartmentScheme,
    delete: deleteDepartmentScheme
  },
  getPeriodParams: (): PeriodRef | null => {
    const params = period.getPeriodParams()
    return params.periodType && params.periodKey
      ? { periodType: params.periodType, periodKey: params.periodKey }
      : null
  },
  dialogRef: lifecycleDialogRef,
  onActionSuccess: () => loadSchemes(),
  onRefreshNeeded: () => loadSchemes()
})

/** 写权限 = 平台授权 + 已选合法周期 + 周期状态允许配置写（旧 :237-242） */
const canWriteSelectedPeriod = computed(
  () => canWrite && hasValidPeriod.value && period.selectedPeriodWritable.value
)

/** 周期选择器显示值（旧 :228-236；旧 set 为空操作，故单向 :model-value 等价） */
const selectedPeriodValue = computed(() =>
  period.selectedPeriod.periodType && period.selectedPeriod.periodKey
    ? period.selectedPeriod.periodType + '|' + period.selectedPeriod.periodKey
    : ''
)

/** 生命周期弹窗的周期辅助行（共享弹窗展示 prop，不改提交行为） */
const lifecyclePeriodLabel = computed(() => formatPeriodLabel(detailPeriod.value))

/** 读取权限时即加载周期（旧 :247：if (this.canRead) this.loadDiscoveredPeriods()） */
if (canRead) void loadDiscoveredPeriods()

/** 周期选择器变化：拆分 type|key 后从发现列表应用（旧 :262-267） */
function handlePeriodSelectChange(value: string): void {
  const parts = value.split('|')
  if (parts.length === 2)
    period.applyPeriodFromDiscovery({ periodType: parts[0], periodKey: parts[1] })
}

/** 打开编辑弹窗（旧 :290-292/:392-393）：关抽屉 + 设定编辑/复制来源 */
function openEditor(editId: string | number | null, copyId: string | number | null): void {
  detailVisible.value = false
  editorSchemeId.value = editId
  copyFromId.value = copyId
  editorVisible.value = true
}

function handleCreate(): void {
  openEditor(null, null)
}
function handleCopy(record: SchemeRowLike): void {
  handleCopyFromDetail(toLifecycleRecord(record).schemeId)
}
function handleEdit(record: SchemeRowLike): void {
  handleEditFromDetail(toLifecycleRecord(record).schemeId)
}

/** 查看详情（旧 :293） */
function handleViewDetail(record: SchemeRowLike): void {
  const id = toLifecycleRecord(record).schemeId
  if (!isPresentValue(id)) return
  currentSchemeId.value = id
  detailVisible.value = true
}

/** 行内「更多」下拉命令（旧 :112-125：DRAFT → 编辑/启用/删除；ENABLED → 停用） */
function rowCommands(record: SchemeRowLike): Array<{ command: string; label: string }> {
  const status = record.status as string | undefined
  return [
    { command: 'edit', label: '编辑', visible: status === 'DRAFT' },
    { command: 'enable', label: '启用', visible: status === 'DRAFT' },
    { command: 'delete', label: '删除', visible: status === 'DRAFT' },
    { command: 'disable', label: '停用', visible: status === 'ENABLED' }
  ].filter((item) => item.visible)
}

/** 操作列下拉命令（旧 :294-299） */
function handleCommand(command: string, record: SchemeRowLike): void {
  if (command === 'edit') return handleEdit(record)
  if (command === 'enable' || command === 'disable' || command === 'delete') {
    handleLifecycleFromDetail({ action: command, record })
  }
}

/** 编辑弹窗保存成功：关弹窗并重载列表（旧 :391） */
function handleEditorSaved(): void {
  editorVisible.value = false
  loadSchemes()
}

/** 详情抽屉 → 编辑（旧 :392） */
function handleEditFromDetail(schemeId: string | number): void {
  if (!isPresentValue(schemeId)) return
  openEditor(schemeId, null)
}

/** 详情抽屉 → 复制为新方案（旧 :393） */
function handleCopyFromDetail(schemeId: string | number): void {
  if (!isPresentValue(schemeId)) return
  openEditor(null, schemeId)
}

/** 详情抽屉 → 生命周期动作（旧 :394-398） */
function handleLifecycleFromDetail(payload: {
  action: 'enable' | 'disable' | 'delete'
  record: SchemeRecord
}): void {
  const lifecycleRecord = toLifecycleRecord(payload.record)
  if (!isPresentValue(lifecycleRecord.schemeId)) return
  openLifecycle(payload.action, lifecycleRecord)
}
</script>

<style scoped>
.department-schemes-page {
  padding: 16px 24px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.page-title {
  margin: 0;
  font-weight: 600;
}

.filter-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.state-block {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 300px;
}

.error-alert {
  margin-bottom: 16px;
}

.version-info {
  color: var(--muted);
  font-size: var(--font-size-mini);
  margin-left: 4px;
}

.pagination {
  margin-top: 16px;
  text-align: right;
}

.empty-hint {
  color: var(--muted);
  margin-top: 8px;
}
</style>
