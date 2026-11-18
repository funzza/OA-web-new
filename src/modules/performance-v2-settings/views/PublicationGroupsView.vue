<template>
  <div class="publication-groups-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">发布组设置</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriodItem)
        }}</span>
      </div>
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          v-model="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="editor.unknownResultPending || editor.saving"
          @change="handlePeriodChange"
        >
          <el-option
            v-for="period in periodDiscovery.items"
            :key="period.periodType + '|' + period.periodKey"
            :label="formatPeriodLabel(period)"
            :value="period.periodType + '|' + period.periodKey"
          ></el-option>
        </el-select>
      </div>
    </header>

    <!-- 无读取权限（旧 :28-32） -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看发布组设置的权限">
        <template #extra>
          <el-button type="primary" @click="routerBack">返回</el-button>
        </template>
      </el-result>
    </div>

    <!-- 周期发现三态（旧 :35-57） -->
    <div
      v-else-if="periodDiscovery.loading"
      v-loading="true"
      class="state-block"
      element-loading-text="加载周期信息..."
    ></div>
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
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可读取的考核周期"></el-empty>
    </div>
    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <!-- 主内容（旧 :60-228） -->
    <template v-else>
      <div
        v-if="list.listLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载发布组..."
      ></div>
      <el-alert
        v-else-if="list.listError"
        :title="list.listError"
        type="error"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="list.loadList()">重试</el-button>
      </el-alert>
      <template v-else>
        <group-checks-band
          :checks="list.checks"
          :duplicate-rows="list.duplicateMembershipRows"
          :can-write="canWriteSelectedPeriod"
          @create-for="openCreate($event)"
          @edit="openUpdate($event)"
        ></group-checks-band>
        <group-list-table
          :items="list.items"
          :loading="list.listLoading"
          :can-write="canWrite"
          :can-write-selected-period="canWriteSelectedPeriod"
          :pagination="list.pagination"
          :status-filter="list.statusFilter"
          @status-filter-change="onStatusFilterChange"
          @page-change="list.handlePageChange($event)"
          @create="openCreate($event)"
          @edit="openUpdate($event)"
          @recovery="openRecoveryDialog"
        ></group-list-table>
      </template>
    </template>

    <!-- 新建/编辑弹窗（旧 :230-455） -->
    <group-editor-dialog :editor="editor" :period-label="selectedPeriodLabel"></group-editor-dialog>

    <!-- 恢复弹窗（旧 :457-804） -->
    <recovery-dialog :flow="flow" @go-publication="goPublicationPage"></recovery-dialog>
  </div>
</template>

<script setup lang="ts">
/**
 * 发布组设置页（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准，2700 行）：权限接线（旧 :1136-1143）、周期发现
 * （共享 usePeriodDiscovery，entryClass 经路由解析为 CONFIG）、周期切换守卫
 * （unknown/saving 否决 + 关弹窗 + 重置 page/statusFilter + 重载，旧
 * :1214-1232）、列表/诊断/表格编排（旧 :60-228）与编辑、恢复两弹窗互斥
 * （打开恢复先关编辑器，旧 :1797）。2700 行拆分：本视图仅做编排，区块见
 * components/publication-groups/*，状态管道见 composables/use*。
 */
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { usePermission } from '@/core/permission'
import {
  discoverPeriods,
  listPublicationGroups,
  listMemberCandidates,
  listPublisherCandidates,
  createPublicationGroup,
  updatePublicationGroup,
  previewPublicationGroupRecovery,
  executePublicationGroupRecovery
} from '@/api/performance-v2-settings'
import { usePeriodDiscovery } from '@/modules/performance-shared'
import type { PublicationGroupItem } from '@/api/performance-v2-settings'
import { formatPeriodLabel } from '../models/publication-group-core'
import { isPresentValue } from '../models/valueGuards'
import { useGroupList } from '../composables/useGroupList'
import { useGroupEditor } from '../composables/useGroupEditor'
import { useRecoveryFlow } from '../composables/useRecoveryFlow'
import GroupChecksBand from '../components/publication-groups/GroupChecksBand.vue'
import GroupListTable from '../components/publication-groups/GroupListTable.vue'
import GroupEditorDialog from '../components/publication-groups/GroupEditorDialog.vue'
import RecoveryDialog from '../components/publication-groups/RecoveryDialog.vue'

const route = useRoute()
const router = useRouter()
const { hasPermission } = usePermission()

// ===== 权限（旧 :1137-1138，权限码与旧页一致） =====
const canRead = hasPermission('perf:pubgroup:read')
const canWrite = hasPermission('perf:pubgroup:save')

/** 当前选中周期身份（仅发现列表内合法；编辑器/列表 fail closed 用） */
function currentPeriod(): { periodType: string; periodKey: string } | null {
  if (!hasValidPeriod.value) return null
  return { periodType: selectedPeriod.periodType || '', periodKey: selectedPeriod.periodKey || '' }
}

// ===== 列表（编辑器 stale 刷新链依赖其状态，先建） =====
const list = useGroupList({
  listPublicationGroups: listPublicationGroups,
  getPeriod: function () {
    return discovery ? currentPeriod() : null
  }
})

// ===== 编辑器 =====
const editor = useGroupEditor({
  api: {
    listMemberCandidates: listMemberCandidates,
    listPublisherCandidates: listPublisherCandidates,
    createPublicationGroup: createPublicationGroup,
    updatePublicationGroup: updatePublicationGroup
  },
  getPeriod: currentPeriod,
  getChecks: function () {
    return list.checks
  },
  list: list,
  onLoadList: function () {
    list.loadList()
  }
})

// ===== 恢复流 =====
const flow = useRecoveryFlow({
  api: {
    discoverPeriods: discoverPeriods,
    listPublicationGroups: listPublicationGroups,
    listMemberCandidates: listMemberCandidates,
    listPublisherCandidates: listPublisherCandidates,
    previewPublicationGroupRecovery: previewPublicationGroupRecovery,
    executePublicationGroupRecovery: executePublicationGroupRecovery
  },
  onLoadList: function () {
    list.loadList()
  }
})

// ===== 周期发现（旧 mixin 职责由共享 usePeriodDiscovery 承接，discover 注入本模块 api） =====
const discovery = usePeriodDiscovery({
  discover: discoverPeriods,
  route: route,
  beforePeriodChange: function () {
    // 周期切换守卫（旧 :1221-1232）：unknown/saving 否决
    if (editor.unknownResultPending) {
      ElMessage.warning('保存结果未确认，请先处理后再切换周期')
      return false
    }
    if (editor.saving) {
      ElMessage.warning('正在保存，请稍候')
      return false
    }
    return true
  },
  onPeriodChanged: function () {
    // 旧 :1214-1220：关编辑器 + 重置 page/statusFilter + 重载
    editor.closeEditor()
    list.resetForPeriodChange()
  }
})
const {
  periodDiscovery,
  selectedPeriod,
  periodReady,
  noPeriodsAvailable,
  hasValidPeriod,
  selectedPeriodItem,
  selectedPeriodWritable,
  loadDiscoveredPeriods,
  applyPeriodFromDiscovery
} = discovery

// 仅 canRead 时加载周期（旧 :1139-1143）
if (canRead) {
  loadDiscoveredPeriods().catch(function () {
    // 错误态由模板承接
  })
}

/** 写入口闸门 = 平台授权 + 有效周期 + 周期域可写（旧 :1040-1042） */
const canWriteSelectedPeriod = computed(
  () => canWrite && hasValidPeriod.value && selectedPeriodWritable.value
)

/** 选择器值（get 派生；选择经 @change 守卫后落地，旧 :969-977 空 setter 同形） */
const selectedPeriodValue = computed({
  get: function () {
    if (!selectedPeriod.periodType) return ''
    return selectedPeriod.periodType + '|' + selectedPeriod.periodKey
  },
  set: function () {
    // 选择落地由 handlePeriodChange 承接（旧 :974-976）
  }
})

const selectedPeriodLabel = computed(() => formatPeriodLabel(selectedPeriodItem.value))

/** 周期切换（旧 :1205-1213）：仅发现列表内的周期可落地 */
function handlePeriodChange(value: string): void {
  const parts = value.split('|')
  if (parts.length !== 2) return
  const found = periodDiscovery.items.find(function (item) {
    return item.periodType === parts[0] && item.periodKey === parts[1]
  })
  if (found) applyPeriodFromDiscovery(found)
}

function retryDiscovery(): void {
  loadDiscoveredPeriods().catch(function () {
    // 错误态由模板承接
  })
}

function onStatusFilterChange(value: string): void {
  list.statusFilter = value
  list.handleStatusFilterChange()
}

// ===== 编辑器打开守卫（D17 修复：与按钮同一闸门，见核对表差异汇总 1） =====
function openCreate(prefillStaffId?: unknown): void {
  if (!canWriteSelectedPeriod.value) return
  editor.openCreate(isPresentValue(prefillStaffId) ? prefillStaffId : null)
}

function openUpdate(row: unknown): void {
  const group = row as PublicationGroupItem | null
  if (!canWriteSelectedPeriod.value || !group || !isPresentValue(group.groupId)) return
  editor.openUpdate(group)
}

// ===== 恢复入口（旧 :1787-1800）：仅 canWrite，不受周期可写限制；两弹窗互斥 =====
function openRecoveryDialog(): void {
  if (!canWrite) return
  if (editor.unknownResultPending) {
    ElMessage.warning('保存结果未确认，请先处理后再恢复发布组')
    return
  }
  if (editor.saving) {
    ElMessage.warning('正在保存，请稍候')
    return
  }
  editor.closeEditor()
  flow.openDialog()
}

/** 恢复成功跳转（旧 :2412-2415）：路由属办理域不在本卡，原样 push 由全局占位承接 */
function goPublicationPage(): void {
  flow.closeRecoveryDialog()
  router.push('/performance/results/publication')
}

function routerBack(): void {
  router.go(-1)
}
</script>

<style scoped>
.publication-groups-page {
  padding: 20px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}

.page-title {
  margin: 0;
  display: inline-block;
}

.page-subtitle {
  margin-left: 12px;
  color: var(--perf-neutral-text);
  font-size: var(--font-size-caption);
}

.period-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.period-select {
  width: 200px;
}

.state-block {
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.page-alert {
  margin-bottom: 16px;
}
</style>
