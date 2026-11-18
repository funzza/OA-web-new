<template>
  <div class="employee-config-page">
    <!-- 页头：标题 + 副标题 + 周期选择器（旧 EmployeeConfigs.vue:3-25） -->
    <div class="page-header">
      <div>
        <h4 class="page-title">员工考核设置</h4>
        <span v-if="configServiceHint" class="page-subtitle">{{ configServiceHint }}</span>
        <span v-else-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span class="period-label">配置期</span>
        <el-select
          :model-value="selectedPeriodValue"
          size="small"
          class="period-select"
          @change="handlePeriodChange"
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

    <!-- 无访问权限（旧 :28-32，本页首个状态分支） -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看员工考核设置的权限">
        <template #extra>
          <el-button type="primary" @click="goBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <!-- 周期发现加载（旧 :35） -->
    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>

    <!-- 周期发现失败（旧 :38-47） -->
    <el-alert
      v-else-if="periodDiscovery.error"
      :title="periodDiscovery.error"
      type="error"
      :closable="false"
      show-icon
      class="page-alert"
    >
      <el-button size="small" @click="retryDiscovery">重试</el-button>
    </el-alert>

    <!-- 无可读周期（旧 :50-52） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可读取的员工配置周期"></el-empty>
    </div>

    <!-- 未选合法周期（旧 :55-57） -->
    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <!-- 主内容（旧 :60-260） -->
    <template v-else>
      <!-- 数据范围拒绝（旧 :62-69） -->
      <el-alert
        v-if="readPermissionDenied"
        title="当前数据范围不允许读取员工配置"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      ></el-alert>

      <!-- 加载失败 + 重试（旧 :72-81） -->
      <el-alert
        v-else-if="loadError"
        :title="loadError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="loadList">重试</el-button>
      </el-alert>

      <!-- 列表加载（旧 :84） -->
      <div
        v-else-if="listLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载员工配置..."
      ></div>

      <main v-else class="main-content">
        <!-- 筛选栏（旧 :89-116；筛选冻结于服务端分页口径） -->
        <div class="filter-bar">
          <el-select
            v-model="filters.status"
            placeholder="配置状态"
            size="small"
            clearable
            class="filter-item"
            @change="handleFilterChange"
          >
            <el-option label="待完善配置" value="INCOMPLETE"></el-option>
            <el-option label="配置就绪" value="READY"></el-option>
            <el-option label="已冻结" value="FROZEN"></el-option>
          </el-select>

          <el-input
            v-model="filters.staffKeyword"
            placeholder="搜索员工姓名"
            size="small"
            clearable
            class="filter-item search-input"
            @keyup.enter="handleFilterChange"
            @clear="handleFilterChange"
          >
            <template #append>
              <el-button :icon="Search" @click="handleFilterChange"></el-button>
            </template>
          </el-input>

          <el-button :icon="Refresh" size="small" @click="loadList">刷新</el-button>
        </div>

        <!-- 汇总带：总人数为当前筛选全量，就绪/待完善为本页口径（旧 :119-125） -->
        <div class="summary-band">
          <div class="summary-item">
            <span>总人数（当前筛选全量）</span>
            <strong>{{ pagination.total }}</strong>
          </div>
          <div class="summary-item">
            <span>本页就绪</span>
            <strong>{{ summaryCounts.ready }}</strong>
          </div>
          <div class="summary-item" :class="{ warning: summaryCounts.incomplete > 0 }">
            <span>本页待完善</span>
            <strong>{{ summaryCounts.incomplete }}</strong>
          </div>
        </div>

        <!-- 只读提示（旧 :128-135；与周期可写无关，仅看平台写授权） -->
        <el-alert
          v-if="!canWrite"
          title="当前为只读模式，您没有员工配置写入权限"
          type="info"
          :closable="false"
          show-icon
          class="page-alert"
        ></el-alert>

        <!-- 空列表（旧 :138） -->
        <el-empty
          v-if="items.length === 0"
          description="当前周期和筛选条件下没有员工配置"
        ></el-empty>

        <!-- 配置表（旧 :141-222；列单元格全部走 models/employee-config-display 纯函数） -->
        <el-table
          v-else
          :data="items"
          border
          stripe
          size="small"
          class="config-table"
          @row-click="(row: EmployeeConfigSummary) => openDetail(row)"
          @selection-change="handleSelectionChange"
        >
          <el-table-column
            v-if="canWriteSelectedPeriod"
            type="selection"
            width="45"
          ></el-table-column>
          <el-table-column label="员工" min-width="100">
            <template #default="scope">
              <span>{{ resolveStaffDisplayName(scope.row) }}</span>
              <el-tag
                v-if="scope.row.readiness === 'INCOMPLETE'"
                size="small"
                type="warning"
                class="ml-4"
                >待完善</el-tag
              >
            </template>
          </el-table-column>
          <el-table-column label="部门" min-width="120">
            <template #default="scope">
              <span>{{ resolveOrgDisplayName(scope.row) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="enabled" label="启用" width="70" align="center">
            <template #default="scope">
              <el-tag :type="scope.row.enabled ? 'success' : 'info'" size="small">
                {{ scope.row.enabled ? '是' : '否' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="周期类型" width="90" align="center">
            <template #default="scope">
              <span v-if="cycleTypeLabel(scope.row)">{{ cycleTypeLabel(scope.row) }}</span>
              <span v-else class="text-muted">未设置</span>
            </template>
          </el-table-column>
          <el-table-column label="模板" min-width="120">
            <template #default="scope">
              <span v-if="bindingCellText(scope.row, 'templateId', 'templateName')">
                {{ bindingCellText(scope.row, 'templateId', 'templateName') }}
              </span>
              <span v-else class="text-muted">未选择</span>
            </template>
          </el-table-column>
          <el-table-column label="个人方案" min-width="120">
            <template #default="scope">
              <span v-if="bindingCellText(scope.row, 'personalSchemeId', 'personalSchemeName')">
                {{ bindingCellText(scope.row, 'personalSchemeId', 'personalSchemeName') }}
              </span>
              <span v-else class="text-muted">未选择</span>
            </template>
          </el-table-column>
          <el-table-column label="考核人" min-width="150">
            <template #default="scope">
              <span v-if="evaluatorNamesText(scope.row)">{{ evaluatorNamesText(scope.row) }}</span>
              <span v-else class="text-muted">未配置</span>
            </template>
          </el-table-column>
          <el-table-column label="发布组" min-width="100">
            <template #default="scope">
              <span v-if="bindingCellText(scope.row, 'publisherGroupId', 'publisherGroupName')">
                {{ bindingCellText(scope.row, 'publisherGroupId', 'publisherGroupName') }}
              </span>
              <span v-else class="text-muted">未分组</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100" align="center">
            <template #default="scope">
              <el-tag :type="parseReadiness(scope.row.readiness).type" size="default">
                {{ parseReadiness(scope.row.readiness).label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="缺失项" min-width="150">
            <template #default="scope">
              <span
                v-if="scope.row.missingRequirements && scope.row.missingRequirements.length"
                class="text-warning"
              >
                {{ formatMissingRequirements(scope.row.missingRequirements) }}
              </span>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" align="center" fixed="right">
            <template #default="scope">
              <el-button
                link
                type="primary"
                size="small"
                @click.stop="openDetail(scope.row as EmployeeConfigSummary)"
              >
                {{ rowActionLabel(scope.row as EmployeeConfigSummary) }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <!-- 分页（旧 :225-235；layout 与旧一致，无 jumper） -->
        <div v-if="pagination.total > 0" class="pagination-bar">
          <el-pagination
            layout="total, sizes, prev, pager, next"
            :total="pagination.total"
            :page-size="pagination.pageSize"
            :current-page="pagination.page"
            :page-sizes="[10, 20, 50, 100]"
            @current-change="handlePageChange"
            @size-change="handlePageSizeChange"
          ></el-pagination>
        </div>

        <!-- 批量操作条（旧 :238-241） -->
        <div v-if="canWriteSelectedPeriod && selectedRows.length > 0" class="batch-bar">
          <span>已选 {{ selectedRows.length }} 人</span>
          <el-button size="small" type="primary" @click="openBatchDialog">批量配置</el-button>
        </div>

        <!-- 批量校验失败：全成全败展示（旧 :244-258） -->
        <el-alert
          v-if="batchErrors.length > 0"
          type="error"
          :closable="true"
          show-icon
          class="page-alert"
          @close="batchErrors = []"
        >
          <template #title>批量配置校验失败，全批未保存</template>
          <div class="batch-error-list">
            <div v-for="(err, idx) in batchErrors" :key="idx" class="batch-error-item">
              <strong>{{ err.staffName || err.staffId }}</strong
              >: {{ err.reason || err.code }}
            </div>
          </div>
        </el-alert>
      </main>
    </template>

    <!-- 批量弹窗（旧 :263-362）：key 重建实例等价旧"全新选项态 + token 失效"（G4.md 差异汇总 3） -->
    <batch-config-dialog
      :key="batchDialogKey"
      v-model:visible="batchDialogVisible"
      :saving="batchSaving"
      :period="currentSelectedPeriod"
      @confirm="submitBatch"
    ></batch-config-dialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 员工考核设置主视图（T-0038 G4，/performance/settings/employees）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigs.vue`（只读参照
 * 基准 commit 76d3468，1049 行）等价改写：列表/批量管道抽入
 * composables/useEmployeeConfigs.ts，批量弹窗拆入
 * components/employees/BatchConfigDialog.vue（选项分页下拉复用地基
 * PaginatedOptionSelect + useOptionList）。
 *
 * 行为要点（逐条对照旧文件）：
 * - 权限（旧 :486-494）：perf:empcfg:read / perf:empcfg:save，进入页面
 *   一次性判定；仅 canRead 才加载周期发现；
 * - 状态分支顺序（旧 :28-60）：!canRead → 周期 loading → 周期 error →
 *   无周期 → !hasValidPeriod → 主内容，主内容内 readPermissionDenied →
 *   loadError → listLoading → main 链式互斥；
 * - 行/操作按钮跳转（旧 :654-666）：path=/performance/settings/employees/
 *   {staffId}，query 仅 periodType/periodKey（绝不携带周期状态）；
 * - 行操作文案（旧 :676-679）：只读周期"查看"/ INCOMPLETE"配置考核"/
 *   否则"编辑"；
 * - 批量弹窗打开即重拉模板/方案（无 status 过滤）与发布组
 *   （ENABLED, pageSize 100）选项；提交管道见 useEmployeeConfigs.ts。
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Refresh, Search } from '@element-plus/icons-vue'
import { formatConfigServiceHint } from '@/modules/performance-shared'
import type { EmployeeConfigSummary } from '@/api/performance-v2-settings'
import {
  bindingCellText,
  cycleTypeLabel,
  evaluatorNamesText,
  formatMissingRequirements,
  parseReadiness,
  resolveOrgDisplayName,
  resolveStaffDisplayName
} from '../models/employee-config-display'
import { formatPeriodLabel, useEmployeeConfigs } from '../composables/useEmployeeConfigs'
import { isPresentValue } from '../models/valueGuards'
import BatchConfigDialog from '../components/employees/BatchConfigDialog.vue'

const route = useRoute()
const router = useRouter()

// —— 列表与批量管道（周期发现经 options.route 注入，settings/employees → CONFIG） ——
const {
  period,
  canRead,
  canWrite,
  canWriteSelectedPeriod,
  items,
  listLoading,
  loadError,
  readPermissionDenied,
  filters,
  pagination,
  summaryCounts,
  selectedRows,
  batchDialogVisible,
  batchDialogKey,
  batchSaving,
  batchErrors,
  loadList,
  handleFilterChange,
  handlePageChange,
  handlePageSizeChange,
  handleSelectionChange,
  openBatchDialog,
  currentSelectedPeriod,
  submitBatch,
  rowActionLabel
} = useEmployeeConfigs({ route })

const {
  periodDiscovery,
  selectedPeriod,
  periodReady,
  noPeriodsAvailable,
  hasValidPeriod,
  loadDiscoveredPeriods,
  applyPeriodFromDiscovery
} = period

/** 页头副标题：本期配置服务提示（旧 configServiceHint :465-467） */
const configServiceHint = computed(() => formatConfigServiceHint(selectedPeriod))

/** 周期选择器绑定值（旧 :449-457：set 空操作，由 handlePeriodChange 处理） */
const selectedPeriodValue = computed(function () {
  if (!selectedPeriod.periodType) return ''
  return selectedPeriod.periodType + '|' + selectedPeriod.periodKey
})

/** 周期选择器变化：拆分 type|key 后从发现列表应用（旧 handlePeriodChange :504-516） */
function handlePeriodChange(value: string): void {
  if (!value) return
  const parts = value.split('|')
  if (parts.length !== 2) return
  const found = periodDiscovery.items.find(function (item) {
    return item.periodType === parts[0] && item.periodKey === parts[1]
  })
  if (found) {
    applyPeriodFromDiscovery(found)
  }
}

/** 周期发现重试（旧 retryDiscovery :526-528：失败静默，错误态由模板渲染） */
function retryDiscovery(): void {
  void loadDiscoveredPeriods().catch(function () {
    // 错误已写入 periodDiscovery.error
  })
}

/** 无权限返回（旧 :30 this.$router.go(-1)） */
function goBack(): void {
  router.back()
}

/**
 * 行/操作按钮进入既有编辑器（旧 openDetail :654-666）。query 仅请求/
 * 恢复周期身份：绝不声明周期的周期状态，编辑器自行对当前服务端发现结果
 * 重验可写性后才放行保存。参数收窄到跳转实际消费的 staffId（兼容
 * el-table 透传的 DefaultRow 行）。
 */
function openDetail(row: { staffId: string | number } | null | undefined): void {
  if (!row || !isPresentValue(row.staffId)) return
  router.push({
    path: '/performance/settings/employees/' + row.staffId,
    query: {
      periodType: selectedPeriod.periodType,
      periodKey: selectedPeriod.periodKey
    }
  })
}
</script>

<!-- 样式：employee-configs-page.scss（设计令牌，行数门禁拆分，同 PreflightView/FlowShell 先例） -->
<style scoped lang="scss" src="./employee-configs-page.scss"></style>
