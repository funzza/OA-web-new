<template>
  <div class="perf-score-view">
    <div class="perf-card">
      <!-- 周期切换（旧 Score.vue:5-12：月度考核 0 / 季度考核 1，切换全量刷新） -->
      <div class="cycle-switch">
        <el-button
          :type="performanceCycle == 0 ? 'primary' : 'default'"
          @click="changePerformanceCycle(0)"
        >
          月度考核
        </el-button>
        <el-button
          :type="performanceCycle == 1 ? 'primary' : 'default'"
          @click="changePerformanceCycle(1)"
        >
          季度考核
        </el-button>
      </div>

      <!-- 报送截止条幅与报送按钮（旧 :14-17：超时追加「（已超时）」，isSubmissionExpired/haveSubmitted 禁用） -->
      <div class="submission-bar">
        <span>报送截止时间：{{ deadlineMsg }}</span>
        <el-button
          type="primary"
          :disabled="isSubmissionExpired || haveSubmitted"
          @click="checkSubordinatePerformanceList"
        >
          报送
        </el-button>
      </div>

      <!-- 下属考核列表（旧 :19-64 b-table 9 列；旧页无加载态，空数据恒「没有数据」） -->
      <OaTable :list="formList" :show-pagination="false" empty-text="没有数据" row-key="staffId">
        <el-table-column prop="orgName" label="部门" min-width="120" show-overflow-tooltip />
        <el-table-column prop="stationName" label="岗位" min-width="110" show-overflow-tooltip />
        <el-table-column prop="staffName" label="姓名" min-width="90" show-overflow-tooltip />
        <el-table-column label="状态" min-width="100" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="statusTagType(row)">{{ statusText(row) }}</el-tag>
          </template>
        </el-table-column>
        <!-- 员工是否填报绩效考核（旧 :28-33 四态，已停用黄字走令牌 --perf-warning-hint） -->
        <el-table-column label="员工是否填报绩效考核" min-width="150" align="center">
          <template #default="{ row }">
            <span v-if="row.disableAssessment == 1" class="perf-color-warning">已停用</span>
            <span v-else-if="row.formId == ''">未配置考核表</span>
            <span v-else-if="row.employeeFormState == 1"
              >已于{{ row.employeeFormFillInTime }}填写</span
            >
            <span v-else> 否</span>
          </template>
        </el-table-column>
        <!-- 是否已打分（旧 :35-40 四态） -->
        <el-table-column label="是否已打分" min-width="130" align="center">
          <template #default="{ row }">
            <span v-if="row.disableAssessment == 1" class="perf-color-warning">已停用</span>
            <span v-else-if="row.formId == ''">未配置考核表</span>
            <span v-else-if="row.leaderFormFillInTime == ''">否</span>
            <span v-else> 已于{{ row.leaderFormFillInTime }}打分</span>
          </template>
        </el-table-column>
        <!-- 评分/等级（旧 :42-44 getScoreDisplay） -->
        <el-table-column label="评分/等级" min-width="90" align="center">
          <template #default="{ row }">
            <span>{{ scoreDisplay(row) }}</span>
          </template>
        </el-table-column>
        <!-- 部门考核评级（旧 :46-51 getOrgPerformanceLevelText） -->
        <el-table-column label="部门考核评级" min-width="110" align="center">
          <template #default="{ row }">
            <span>{{ orgPerformanceLevelText(row.orgPerformanceScoreLevel) }}</span>
          </template>
        </el-table-column>
        <!-- 操作（旧 :54-60：查看/评分/关联部门绩效/取消关联） -->
        <el-table-column label="操作" width="250" align="center" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="examine(row.staffId)">查看</el-button>
              <el-button
                link
                type="success"
                :disabled="notAssessable(row)"
                @click="rating(row.staffId)"
              >
                评分
              </el-button>
              <el-button
                v-if="!row.bindOrgPerformance"
                link
                type="warning"
                :disabled="
                  row.employeeFormState != 1 ||
                  haveSubmitted ||
                  row.orgPerformanceScoreLevel == null ||
                  row.orgPerformanceScoreLevel == undefined ||
                  row.orgPerformanceScoreLevel === ''
                "
                title="关联后，该员工最终绩效考核系数为员工本人绩效考核系数*部门绩效考核系数"
                @click="bindItem(row)"
              >
                关联部门绩效
              </el-button>
              <el-button
                v-else
                link
                type="primary"
                :disabled="row.employeeFormState != 1 || haveSubmitted"
                @click="unBindItem(row.staffId)"
              >
                取消关联
              </el-button>
            </div>
          </template>
        </el-table-column>
      </OaTable>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 绩效考核打分（T-0037 subordinate 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/views/performance/subordinatePerformanceMangement/Score.vue（369 行）：
 * - 月度/季度周期切换（:5-12、:324-327）
 * - 报送截止条幅与报送按钮（:14-17、:140-162）
 * - 列表 9 列与四类自定义单元格（:19-64、:107-117）
 * - 行按钮：查看/评分/关联部门绩效/取消关联（:54-60、:207-242）
 * - 报送校验链（:262-322，逻辑在 useSubordinateScore）
 * 状态/等级展示复用 performance-shared（getSubordinateStatus / STATUS_DISPLAY_TEXT /
 * STATUS_TAG_TYPE / getScoreDisplay / getOrgPerformanceLevelText / isSubordinateNotAssessable）。
 */
import { onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { useSubordinateScore } from '../composables/useSubordinateScore'

const {
  performanceCycle,
  formList,
  haveSubmitted,
  isSubmissionExpired,
  deadlineMsg,
  init,
  changePerformanceCycle,
  statusText,
  statusTagType,
  scoreDisplay,
  orgPerformanceLevelText,
  notAssessable,
  examine,
  rating,
  bindItem,
  unBindItem,
  checkSubordinatePerformanceList
} = useSubordinateScore()

// 挂载自动并发拉取下属列表、报送状态与绩效扩展设置（旧 Score.vue:165-191）
onMounted(() => {
  void init()
})
</script>

<style scoped lang="scss">
.perf-score-view {
  .perf-card {
    background-color: var(--card);
    border: 1px solid var(--line);
    border-radius: var(--radius-card);
    padding: 16px;
  }

  .cycle-switch {
    display: flex;
    gap: 4px;
    margin-bottom: 12px;
  }

  .submission-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
    color: var(--text);
  }

  .row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  /* 已停用黄字（旧 :29/:36 class="c-yellow"，色值走绩效警示令牌） */
  .perf-color-warning {
    color: var(--perf-warning-hint);
  }
}
</style>
