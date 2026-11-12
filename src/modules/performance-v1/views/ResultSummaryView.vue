<template>
  <div class="summary-view">
    <p class="table-title">绩效考核成绩汇总表</p>
    <div class="header-bar">
      <span class="org-label">
        <span>&nbsp;&nbsp;&nbsp;部门:</span>
        <span v-if="selectedOrg">{{ selectedOrg.orgName }}</span>
        <span v-else>请选择部门</span>
      </span>
      <span class="month-area">
        <span>&nbsp;&nbsp; 考核月度:</span>
        <el-date-picker
          v-model="selectedMonth"
          type="month"
          placeholder="选择月度"
          format="YYYY年MM月"
          value-format="YYYY-MM"
          @change="handleMonthChange"
        />
        <el-button type="success" @click="onExport">导出数据</el-button>
      </span>
    </div>

    <!-- LI-119/D6.6：ag-grid → el-table，本地排序，无分页（旧 :28-34） -->
    <el-table :data="tableItem" :height="600" border>
      <el-table-column
        v-for="col in columns"
        :key="col.prop"
        :prop="col.prop"
        :label="col.label"
        :width="col.width"
        sortable
      />
    </el-table>

    <!-- 部门横条（旧 :38-50）：横向滚动、active 加粗、点击切换 -->
    <div class="department-switcher">
      <div ref="namesRef" class="department-names">
        <span
          v-for="(org, index) in orgList"
          :key="index"
          class="department-name"
          :class="{ active: selectedOrg === org }"
          @click="switchOrg(org)"
        >
          {{ org.orgName }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 绩效考核成绩汇总（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/resultManagement/Summary.vue（289 行，只读基准
 * 76d3468）。LI-119/D6.6：旧 ag-grid-vue 改 el-table（全列本地排序、无分页，
 * 旧页无合并单元格——核对确认无 rowSpan 不实现）；导出改 Blob 鉴权下载。
 * 纯逻辑抽至 composables/summaryPure.ts（可单测）。
 */
import { computed, nextTick, onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { EVALUATION_TYPE, getSummaryColumnDefs } from '@/modules/performance-shared'
import { exportSummaryByOrg, getSummaryByOrg, listValidOrg } from '@/api/performance-v1'
import type { OrgSimpleItem, SummaryByOrgItem } from '@/api/performance-v1'
import {
  buildExportParams,
  buildSummaryParams,
  hasSalaryAuthFor,
  resolveBatchEvaluationType,
  toSummaryTableColumns,
  type SummaryTableColumn
} from '../composables/summaryPure'

const authStore = useAuthStore()
const orgList = ref<OrgSimpleItem[]>([])
const selectedOrg = ref<OrgSimpleItem | null>(null)
/** 考核月度（旧 selectedMonth 默认 ''：查询/导出均不传 monthYear） */
const selectedMonth = ref('')
const tableItem = ref<SummaryByOrgItem[]>([])
/** 批次主导评价方式（旧 batchEvaluationType，按返回数据动态切换，空数据回落分数制） */
const batchEvaluationType = ref<number>(EVALUATION_TYPE.SCORE)
/** 部门横条容器（旧用 document.querySelector('.department-name.active')，此处限定组件内） */
const namesRef = ref<HTMLElement | null>(null)

/**
 * 薪酬权限（旧 :144-149 String(roleId) ∈ {'1','2'}）。
 * SECURITY NOTE（LI-014 裁定保留）：仅前端隐藏列，薪酬数据仍随 getSummaryByOrg
 * 返回到浏览器；后端字段级权限缺口另行登记维护任务，本卡不改接口契约。
 */
const hasSalaryAuth = computed(() => hasSalaryAuthFor(authStore.userInfo?.roleId))

/** 列定义（旧 columnDefs :152-157）：共享层 ag-grid colDef → el-table 列配置 */
const columns = computed<SummaryTableColumn[]>(() =>
  toSummaryTableColumns(
    getSummaryColumnDefs({
      hasSalaryAuth: hasSalaryAuth.value,
      evaluationType: batchEvaluationType.value
    })
  )
)

onMounted(() => {
  getOrgList()
})

/** 部门列表装载后自动选中第一个部门并查询（旧 getOrgList :228-238） */
async function getOrgList(): Promise<void> {
  try {
    orgList.value = (await listValidOrg()) || []
    if (orgList.value.length > 0 && !selectedOrg.value) {
      switchOrg(orgList.value[0] as OrgSimpleItem)
    }
  } catch {
    orgList.value = []
  }
}

/** 切换部门（旧 switchOrg :161-165）：选中 + 滚动居中 + 重查 */
function switchOrg(org: OrgSimpleItem): void {
  selectedOrg.value = org
  centerSelectedOrg()
  void getPerformanceResultSummaryByOrg()
}

/** 汇总查询（旧 getPerformanceResultSummaryByOrg :167-187） */
async function getPerformanceResultSummaryByOrg(): Promise<void> {
  if (!selectedOrg.value) return
  try {
    const res = await getSummaryByOrg(
      // orgId 理论必有（行选中）；兜底空串同旧页「未选部门传空串」口径
      buildSummaryParams(selectedOrg.value.orgId ?? '', selectedMonth.value)
    )
    tableItem.value = res || []
    // 检测批次中是否存在等级制员工，动态更新评价方式（旧 :176-182）
    batchEvaluationType.value = resolveBatchEvaluationType(res || [])
  } catch {
    tableItem.value = []
    batchEvaluationType.value = EVALUATION_TYPE.SCORE
  }
}

/** 月份变更（旧 handleMonthChange :240-247）：已选部门时重查 */
function handleMonthChange(value: string | null): void {
  selectedMonth.value = value || ''
  if (selectedOrg.value) {
    void getPerformanceResultSummaryByOrg()
  }
}

/** 导出（旧 exportSummaryByOrg :189-203 → LI-119 Blob 鉴权下载，token 走请求头） */
async function onExport(): Promise<void> {
  await exportSummaryByOrg(buildExportParams(selectedOrg.value?.orgId ?? null, selectedMonth.value))
}

/** 滚动居中（旧 centerSelectedOrg :205-226）：nextTick 后把 active 部门平滑滚到容器中心 */
function centerSelectedOrg(): void {
  void nextTick(() => {
    const container = namesRef.value
    const target = container?.querySelector<HTMLElement>('.department-name.active')
    if (!container || !target) return
    if (typeof container.scrollTo !== 'function') return // 非浏览器环境（jsdom）无 Element.scrollTo
    const targetRect = target.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const offset =
      targetRect.left + targetRect.width / 2 - (containerRect.left + containerRect.width / 2)
    container.scrollTo({ left: container.scrollLeft + offset, behavior: 'smooth' })
  })
}
</script>

<style scoped lang="scss">
.summary-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

/* 旧页标题 18px 无对应字号令牌，就近用 --font-size-base 加粗（差异说明 4） */
.table-title {
  margin: 0;
  text-align: center;
  font-size: var(--font-size-base);
  font-weight: bold;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.month-area {
  display: flex;
  align-items: center;
  gap: 8px;
}

.department-switcher {
  display: flex;
  align-items: center;
}

.department-names {
  display: flex;
  overflow-x: auto; /* 横向滚动（旧 :267-271） */
  white-space: nowrap; /* 防止换行 */
}

.department-name {
  cursor: pointer;
  padding: 8px;
  margin-right: 8px;
}

.department-name.active {
  font-weight: bold;
}
</style>
