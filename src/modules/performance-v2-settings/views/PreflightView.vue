<script setup lang="ts">
/**
 * 配置完整性检查页（T-0038，路由 /performance/settings/preflight）
 *
 * 对照旧前端（基准 76d3468）：src/views/performance/v2/preflight/Preflight.vue
 * - 权限：canRead=perf:progress:read、canRun=perf:preflight:run（旧 :384-392，
 *   经 usePermission 判定，进入页面时一次性判定）
 * - 周期发现复用 performance-shared/usePeriodDiscovery：路由路径命中
 *   entryClass=CONFIG（periodDiscoveryEntryClass.ts:26-36），CONFIG 初始周期
 *   优先 configWritable 项、route query 仅兜底（periodDiscovery.ts:299-331）
 * - 周期详情/执行/未知结果重放/错误映射/修复跳转：composables/usePreflight.ts
 * - 结果面板全部委托 models/completeness-groups（状态 tag、检查周期与记录
 *   时间、checkedAt 语义说明、五格汇总、结果 alert、待修复对象说明、分组
 *   问题表格、无问题空态、重新检查——旧 :133-241）
 */
import { onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { discoverPeriods, getCycleDetail, runPreflight } from '@/api/performance-v2-settings'
import { usePreflight } from '../composables/usePreflight'

const route = useRoute()
const router = useRouter()

const pf = usePreflight({
  discovery: {
    // 旧 mixin 内部 discoverPeriods 改为显式注入；route 仅作 query 兜底还原
    discover: discoverPeriods,
    route: { path: route.path, query: route.query as Record<string, unknown> }
  },
  api: { getCycleDetail, runPreflight },
  navigate: (location) => {
    void router.push(location)
  }
})

// 进入页面且具备读权限时自动发现周期（旧 :387-392 created）
onMounted(() => {
  if (pf.canRead.value) pf.retryDiscovery()
})

const {
  canRead,
  canRun,
  periodDiscovery,
  periodReady,
  noPeriodsAvailable,
  hasValidPeriod,
  selectedPeriod,
  selectedPeriodValue,
  handlePeriodChange,
  retryDiscovery,
  cycleLoading,
  cycleLoaded,
  cycleError,
  cycleErrorType,
  cycleDetail,
  cycleStatusTagType,
  cycleStatusLabel,
  isCycleFrozen,
  preflightLoading,
  preflightError,
  preflightErrorCode,
  preflightErrorType,
  unknownResultPending,
  hasCurrentResult,
  resultStatus,
  resultPeriodLabel,
  resultCheckedAt,
  resultSummary,
  resultGroups,
  resultIssueTotal,
  resultBlockedSubjects,
  resultBlockedObjects,
  resultIdentityNote,
  unresolvedItemLabel,
  unresolvedIssueLabel,
  formatPeriodLabel,
  loadCycleDetail,
  confirmAndRunPreflight,
  replayUnknownResult,
  handleStaleVersion,
  resetPreflightState,
  navigateToRepair
} = pf
</script>

<template>
  <div class="preflight-page container-fluid">
    <header class="page-header">
      <div>
        <h4 class="page-title">配置完整性检查</h4>
        <span v-if="hasValidPeriod" class="page-subtitle">{{
          formatPeriodLabel(selectedPeriod)
        }}</span>
      </div>
      <!-- 周期选择器（旧 :8-24）：未知结果待定时禁切 -->
      <div v-if="periodReady && periodDiscovery.items.length" class="period-selector">
        <span>考核周期</span>
        <el-select
          v-model="selectedPeriodValue"
          size="small"
          class="period-select"
          :disabled="unknownResultPending"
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

    <!-- 无权限态（旧 :28-32） -->
    <div v-if="!canRead" class="state-block">
      <el-result icon="warning" title="无访问权限" sub-title="您没有查看配置完整性检查的权限">
        <template #extra>
          <el-button type="primary" @click="router.go(-1)">返回</el-button>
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

    <!-- 周期发现错误（旧 :38-47） -->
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

    <!-- 无可用周期（旧 :50-52） -->
    <div v-else-if="noPeriodsAvailable" class="state-block">
      <el-empty description="当前没有可读取的考核周期"></el-empty>
    </div>

    <!-- 未选中合法周期（旧 :55-57） -->
    <div v-else-if="!hasValidPeriod" class="state-block">
      <el-empty description="请选择已发现的考核周期"></el-empty>
    </div>

    <!-- 主内容（旧 :60-243） -->
    <template v-else>
      <!-- 周期详情加载（旧 :62） -->
      <div
        v-if="cycleLoading"
        v-loading="true"
        class="state-block"
        element-loading-text="加载周期详情..."
      ></div>

      <!-- 周期详情错误（旧 :65-74） -->
      <el-alert
        v-else-if="cycleError"
        :title="cycleError"
        :type="cycleErrorType"
        :closable="false"
        show-icon
        class="page-alert"
      >
        <el-button size="small" @click="loadCycleDetail">重试</el-button>
      </el-alert>

      <template v-else-if="cycleLoaded">
        <!-- 周期状态带（旧 :79-87） -->
        <div class="cycle-band">
          <div class="cycle-info">
            <span class="cycle-label">周期状态</span>
            <el-tag :type="cycleStatusTagType" size="small">{{ cycleStatusLabel }}</el-tag>
          </div>
          <div v-if="cycleDetail && cycleDetail.status === 'FROZEN'" class="cycle-info">
            <el-alert
              title="该周期已冻结，无法执行配置完整性检查"
              type="warning"
              :closable="false"
              show-icon
            ></el-alert>
          </div>
        </div>

        <!-- 执行动作（旧 :90-101） -->
        <div
          v-if="!hasCurrentResult && !preflightLoading && !unknownResultPending"
          class="preflight-actions"
        >
          <el-button
            type="primary"
            size="small"
            :disabled="!canRun || isCycleFrozen || preflightLoading"
            :loading="preflightLoading"
            @click="confirmAndRunPreflight"
            >执行配置完整性检查</el-button
          >
          <span v-if="!canRun" class="permission-hint"
            >您没有执行配置完整性检查的权限，请联系管理员开通</span
          >
          <span v-else-if="isCycleFrozen" class="permission-hint">周期已冻结</span>
          <span v-else class="actions-hint">按当前所选周期执行一次完整检查，无需选择检查范围</span>
        </div>

        <!-- 检查执行加载（旧 :104） -->
        <div
          v-if="preflightLoading"
          v-loading="true"
          class="state-block"
          element-loading-text="正在执行配置完整性检查..."
        ></div>

        <!-- 未知结果（旧 :107-117）：同参数同幂等键原样重放 -->
        <el-alert
          v-if="unknownResultPending"
          title="配置完整性检查请求结果未知"
          type="warning"
          :closable="false"
          show-icon
          class="page-alert"
        >
          <p>网络异常导致无法确认配置完整性检查是否成功。请保持当前页面，使用相同参数重试。</p>
          <el-button size="small" type="primary" @click="replayUnknownResult"
            >使用相同参数重试</el-button
          >
        </el-alert>

        <!-- 已知业务错误（旧 :120-130） -->
        <el-alert
          v-if="preflightError && !unknownResultPending"
          :title="preflightError"
          :type="preflightErrorType"
          :closable="false"
          show-icon
          class="page-alert"
        >
          <el-button
            v-if="preflightErrorCode === 'PERF_STALE_VERSION'"
            size="small"
            type="primary"
            @click="handleStaleVersion"
            >刷新版本并重试</el-button
          >
          <el-button v-else size="small" @click="resetPreflightState">重新操作</el-button>
        </el-alert>

        <!-- 结果面板（旧 :133-241，全部委托 models/completeness-groups） -->
        <div v-if="hasCurrentResult" class="preflight-result">
          <div class="result-header">
            <h5>配置完整性检查结果</h5>
            <el-tag :type="resultStatus.tag" size="default">{{ resultStatus.label }}</el-tag>
          </div>

          <!-- 检查对象与记录时间（旧 :140-143） -->
          <div class="result-meta">
            <div class="meta-item">
              <span>检查周期</span><strong>{{ resultPeriodLabel }}</strong>
            </div>
            <div v-if="resultCheckedAt" class="meta-item">
              <span>检查记录生成时间</span><strong>{{ resultCheckedAt }}</strong>
            </div>
          </div>

          <!-- checkedAt 语义说明（旧 :145-149） -->
          <p class="checked-at-note">
            检查记录生成时间为该次检查的完成时间，不是本次查看时间。已开始办理的周期可能显示当初开办时的检查记录；之后的配置变更不会被该记录重新检查。
          </p>

          <!-- 五格业务汇总（旧 :152-168） -->
          <div v-if="resultSummary" class="result-summary">
            <div class="summary-item">
              <span>员工·通过</span
              ><strong class="text-success">{{ resultSummary.employees.eligible }}</strong>
            </div>
            <div class="summary-item">
              <span>员工·阻塞</span
              ><strong class="text-danger">{{ resultSummary.employees.blocked }}</strong>
            </div>
            <div class="summary-item">
              <span>部门·通过</span
              ><strong class="text-success">{{ resultSummary.departments.eligible }}</strong>
            </div>
            <div class="summary-item">
              <span>部门·阻塞</span
              ><strong class="text-danger">{{ resultSummary.departments.blocked }}</strong>
            </div>
            <div class="summary-item">
              <span>全局阻塞项</span
              ><strong class="text-danger">{{ resultSummary.globalErrors }}</strong>
            </div>
          </div>

          <!-- 结果 alert（旧 :170-176） -->
          <el-alert
            :title="resultStatus.label"
            :type="resultStatus.alert"
            :closable="false"
            show-icon
            class="eligible-alert"
          ></el-alert>

          <!-- 待修复对象说明（旧 :179-182） -->
          <p v-if="resultBlockedSubjects > 0" class="summary-note">
            <span v-if="resultBlockedObjects">待修复对象：{{ resultBlockedObjects }}。</span>
            {{ resultIdentityNote }}
          </p>

          <!-- 分组问题表格（旧 :185-231） -->
          <div v-if="resultGroups.length" class="subject-errors">
            <h6>问题分组（共 {{ resultIssueTotal }} 项）</h6>
            <div v-for="group in resultGroups" :key="group.key" class="issue-group">
              <div class="group-header">
                <strong class="group-title">{{ group.label }}</strong>
                <span class="group-count">共 {{ group.issueCount }} 项</span>
                <el-button
                  v-if="group.repairRoute"
                  link
                  type="primary"
                  size="small"
                  @click="navigateToRepair(group)"
                  >前往修复</el-button
                >
              </div>
              <el-table :data="group.issues" size="small" border stripe max-height="320">
                <el-table-column label="检查项" min-width="150">
                  <template #default="scope">
                    <span v-if="scope.row.label">{{ scope.row.label }}</span>
                    <span v-else class="unresolved-item">{{ unresolvedItemLabel }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="问题说明" min-width="220">
                  <template #default="scope">
                    <span v-if="scope.row.explanation">{{ scope.row.explanation }}</span>
                    <span v-else class="unresolved-item">{{ unresolvedIssueLabel }}</span>
                    <span v-if="!scope.row.explanation && scope.row.code" class="unresolved-code">{{
                      scope.row.code
                    }}</span>
                  </template>
                </el-table-column>
                <el-table-column label="字段" min-width="180">
                  <template #default="scope">{{ scope.row.fieldPath || '未提供字段' }}</template>
                </el-table-column>
                <el-table-column label="问题数量" width="90">
                  <template #default="scope">{{ scope.row.occurrences }}</template>
                </el-table-column>
                <el-table-column label="修复入口" width="100">
                  <template #default="scope">
                    <el-button
                      v-if="scope.row.repairRoute"
                      link
                      type="primary"
                      size="small"
                      @click="navigateToRepair(scope.row)"
                      >前往修复</el-button
                    >
                    <span v-else>—</span>
                  </template>
                </el-table-column>
              </el-table>
            </div>
          </div>

          <!-- 无问题空态（旧 :233-235） -->
          <div v-else class="state-block">
            <el-empty description="本次检查未返回配置问题"></el-empty>
          </div>

          <!-- 结果后动作（旧 :237-240） -->
          <div class="result-actions">
            <el-button size="small" @click="resetPreflightState">重新检查</el-button>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<!-- 样式：preflight-page.scss（设计令牌，行数门禁拆分，同 FlowShell.vue 先例） -->
<style scoped lang="scss" src="./preflight-page.scss"></style>
