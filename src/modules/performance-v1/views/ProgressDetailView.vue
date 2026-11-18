<template>
  <div class="progress-detail-view">
    <!-- 摘要栏（旧 Detail.vue :4-22）：考核负责人/需考核人数/状态；旧页无返回按钮，靠浏览器后退 -->
    <div class="summary-card">
      <span class="summary-label">考核负责人: {{ summary.examinerName }}</span>
      <span class="summary-label">需考核人数: {{ summary.performanceEnableCount }}</span>
      <span class="summary-label">状态: {{ summary.stateDesc }}</span>
    </div>

    <!-- 表格（旧 :24-53）：三态文案列 + 评分/等级列 -->
    <div class="table-card">
      <el-table :data="formList" border :empty-text="loading ? '正在加载' : '没有数据'">
        <el-table-column prop="orgName" label="部门" />
        <el-table-column prop="stationName" label="岗位" />
        <el-table-column prop="staffName" label="姓名" />
        <el-table-column label="考核周期">
          <template #default="{ row }">{{ displayCycleLabel(row.performanceCycle) }}</template>
        </el-table-column>
        <el-table-column label="员工是否填报绩效考核">
          <template #default="{ row }">
            <span :class="{ 'stopped-text': row.disableAssessment == 1 }">{{
              displayEmployeeFillIn(row)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="是否已打分">
          <template #default="{ row }">
            <span :class="{ 'stopped-text': row.disableAssessment == 1 }">{{
              displayLeaderFillIn(row)
            }}</span>
          </template>
        </el-table-column>
        <el-table-column label="评分/等级">
          <template #default="{ row }">{{ getScoreDisplay(row) }}</template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 报送进度详情（T-0037 result-progress 组）
 *
 * 对照旧 src/views/performance/progressManagement/Detail.vue（151 行，只读基准
 * 76d3468）。接口契约：POST /performance/result/getSubordinatePerformanceAssessmentList
 * 仅传 {evaluatorStaffId}，不传 performanceCycle（与 Score.vue 同接口不同参数，
 * 差异保留）；前端过滤 Number(disableAssessment) !== 1（旧 :137）。
 * query.param 旧直接 JSON.parse 缺参抛错中断渲染，新仓安全解析失败保持空白展示。
 * 纯逻辑抽至 composables/progressPure.ts（可单测）。
 */
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getSubordinatePerformanceAssessmentList } from '@/api/performance-v1'
import type { SubordinateAssessmentItem } from '@/api/performance-v1'
import { getScoreDisplay } from '@/modules/performance-shared'
import {
  displayCycleLabel,
  displayEmployeeFillIn,
  displayLeaderFillIn,
  filterActiveSubordinates,
  parseProgressParam,
  resolveExaminerParam,
  type ExaminerSummary
} from '../composables/progressPure'

const route = useRoute()
const ownPath = route.path
let loadSeq = 0

const summary = ref<ExaminerSummary>({
  examinerName: '',
  performanceEnableCount: '',
  stateDesc: '未完成',
  evaluatorStaffId: ''
})
const formList = ref<SubordinateAssessmentItem[]>([])
const loading = ref(false)

/** 解析当前 query.param、全量复位摘要与列表并在有参时发起查询 */
function loadFromRouteQuery(): void {
  const seq = ++loadSeq
  formList.value = []
  loading.value = false
  // 旧 mounted :114-120：解析 query.param → 组装摘要 → 拉取列表；解析失败则保持空白展示
  const parsed = parseProgressParam(route.query.param)
  summary.value = resolveExaminerParam(parsed)
  if (!parsed) return
  void loadData(seq)
}

onMounted(() => {
  loadFromRouteQuery()
})

watch(
  () => route.query,
  () => {
    if (route.path !== ownPath) return
    loadFromRouteQuery()
  }
)

/** 列表查询（旧 loadData :132-141）：仅传 evaluatorStaffId + 前端停用过滤 */
async function loadData(seq: number): Promise<void> {
  loading.value = true
  try {
    const res = await getSubordinatePerformanceAssessmentList({
      evaluatorStaffId: summary.value.evaluatorStaffId
    })
    if (seq !== loadSeq) return
    formList.value = filterActiveSubordinates(res)
  } catch {
    // 旧 :138-140：错误由 http 层默认处理器提示，此处静默
  } finally {
    if (seq === loadSeq) {
      loading.value = false
    }
  }
}
</script>

<style scoped lang="scss">
.progress-detail-view {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.summary-card,
.table-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px;
}

.summary-card {
  display: flex;
  gap: 24px;
}

.summary-label {
  color: var(--text);
  font-weight: bold;
}

/* 旧 c-yellow 停用态警示色改令牌（差异说明 5） */
.stopped-text {
  color: var(--perf-warning-hint);
}
</style>
