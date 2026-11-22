<script setup lang="ts">
/**
 * 部门考核打分（T-0037 department-eval 组，/performance/DepartmentScoring）
 * 对照旧 src/views/performance/departmentEvaluation/Scoring.vue（基准 76d3468）：
 * - 启用守卫仅 enableDepartmentPerformance（旧 :2、166-169、258-277）
 * - 列表态：汇总条幅（旧 :3-18）+ 打分部门表格（旧 :20-75），等级文案空显「待考核」
 * - 打分态：部门标题 + 取消/保存 + 页面本地等级单选（不带系数，旧 :100-103、221-226）
 *   + note textarea（旧 :105-120）+ 考评部门只读参考（旧 :124-160、310-321）
 * - 保存：整行对象原样提交且未选等级无校验（旧 :328-335，旧行为保留，疑似问题表登记）
 * - curScoringOrg 直接引用列表行对象，取消不回滚已编辑值（旧 :319/:323-326）
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import {
  getAllEvaluatedOrgList,
  getEvaluationContentByOrgId,
  saveDepartmentScore,
  type EvaluationContentItem
} from '@/api/performance-v1'
import { useCountdownGuard } from '../composables/useCountdownGuard'
import { usePerformanceSettings } from '../composables/usePerformanceSettings'
import {
  assembleScoreSummary,
  DEPARTMENT_SCORE_LEVEL_OPTIONS,
  getDepartmentScoreLevelText,
  isDepartmentEvalEnabled,
  normalizeDepartmentScoreRow,
  parseMarkLevelForRadio,
  type DepartmentScoreFormRow,
  type ScoreSummary
} from '../composables/departmentEvaluationPure'

const GUARD_MESSAGE = '当前未启用部门绩效考核打分'

const { settings, loadPerformanceSettings } = usePerformanceSettings()
const { seconds, startCountdown } = useCountdownGuard(GUARD_MESSAGE)

const enabled = computed(() =>
  isDepartmentEvalEnabled(settings.value, ['enableDepartmentPerformance'])
)

const evaluatedOrgList = ref<DepartmentScoreFormRow[]>([])
const summary = ref<ScoreSummary | null>(null)
const isScoring = ref(false)
const evaluationContentList = ref<EvaluationContentItem[]>([])
// 与旧一致（Scoring.vue:319）：直接引用列表行对象，编辑直接落在行上，取消不回滚
const curScoringOrg = ref<DepartmentScoreFormRow | null>(null)

/**
 * 考核等级单选双向代理：后端返回字符串 '0'/'1'/'2'/'3'（OrgMarkScore.markLevel 为 String），
 * 而 Element Plus el-radio 的 :value 为数字 0/1/2/3；通过纯函数将字符串转为数字回填，写回原行对象。
 */
const selectedMarkLevel = computed<number | undefined>({
  get: () => parseMarkLevelForRadio(curScoringOrg.value?.markLevel),
  set: (value) => {
    if (curScoringOrg.value) {
      curScoringOrg.value.markLevel = value
    }
  }
})

/** 对照旧 getAllEvaluatedOrgList（:284-308）：加载列表并内联完成汇总装配 */
async function loadScoreList() {
  try {
    const rows = await getAllEvaluatedOrgList()
    evaluatedOrgList.value = rows.map(normalizeDepartmentScoreRow)
    summary.value = assembleScoreSummary(rows)
  } catch {
    // 与旧一致：列表加载失败时维持现状
  }
}

/** 对照旧 scoring（:310-321）：进入打分态并拉取考评参考（不等待返回） */
function scoring(row: DepartmentScoreFormRow) {
  void getEvaluationContentByOrgId({
    // 旧 :313 原样透传 orgId（行数据缺失时 JSON 序列化剔除，与旧一致）
    evaluatedOrgId: row.orgId as number | string
  }).then((res) => {
    evaluationContentList.value = res
  })
  curScoringOrg.value = row
  isScoring.value = true
}

/** 对照旧 cancelScoring（:323-326）：清当前行回列表态（不回滚行上已编辑值） */
function cancelScoring() {
  curScoringOrg.value = null
  isScoring.value = false
}

/** 对照旧 saveMarkData（:328-335）：整行原样提交、无校验 */
async function saveMarkData() {
  const row = curScoringOrg.value
  if (!row) {
    return // 防御：旧页保存按钮仅在打分态可达
  }
  try {
    // 旧 :329：整行对象原样提交（含接口返回的其余字段），未选等级也不拦截
    await saveDepartmentScore(row)
  } catch {
    // 与旧一致：保存失败无提示、停留打分态（旧 .then 无 catch）
    return
  }
  ElMessage.success('完成考核打分！')
  curScoringOrg.value = null
  isScoring.value = false
  await loadScoreList()
}

onMounted(() => {
  // 与旧 created（Scoring.vue:243-246）一致：设置与打分列表两请求并发
  void loadPerformanceSettings()
    .then(() => {
      if (!enabled.value) {
        startCountdown()
      }
    })
    .catch(() => {
      // 与旧一致：设置加载失败不启动倒计时，页面维持默认启用展示
    })
  void loadScoreList()
})
</script>

<template>
  <div v-if="enabled">
    <template v-if="!isScoring">
      <el-card class="summary-card">
        <div class="summary-row summary-row--line">
          <h6 class="summary-label">需考核打分部门：</h6>
          <span class="summary-value summary-value--primary">
            {{ summary?.allOrgNames }} ({{ summary?.allOrgSize }})
          </span>
        </div>
        <div class="summary-row summary-row--line">
          <h6 class="summary-label">未完成考核打分部门：</h6>
          <span class="summary-value summary-value--danger">
            {{ summary?.unCompleteMarkOrgNames }} ({{ summary?.unCompleteMarkOrgSize }})
          </span>
        </div>
        <div class="summary-row">
          <h6 class="summary-label">已完成考核打分部门：</h6>
          <span class="summary-value summary-value--success">
            {{ summary?.completeMarkOrgNames }} ({{ summary?.completeMarkOrgSize }})
          </span>
        </div>
      </el-card>

      <el-card class="block-card">
        <el-table :data="evaluatedOrgList" stripe border style="width: 100%">
          <el-table-column prop="orgName" label="部门名称" min-width="60" />
          <el-table-column prop="markLevel" label="考核等级" min-width="50">
            <template #default="scope">
              {{ getDepartmentScoreLevelText(scope.row.markLevel) }}
            </template>
          </el-table-column>
          <el-table-column prop="note" label="工作意见" min-width="210">
            <template #default="scope">
              <span v-if="scope.row.note">{{ scope.row.note }}</span>
              <span v-else>待考核</span>
            </template>
          </el-table-column>
          <el-table-column prop="monthYear" label="考核周期" min-width="50">
            <template #default="scope">
              <span v-if="scope.row.monthYear">{{ scope.row.monthYear }}</span>
              <span v-else>待考核</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" min-width="50">
            <template #default="scope">
              <el-button type="primary" size="small" @click="scoring(scope.row)">考核</el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </template>

    <template v-else-if="isScoring && curScoringOrg">
      <el-card class="block-card">
        <div class="scoring-header">
          <h2 class="scoring-title">打分部门：{{ curScoringOrg.orgName }}</h2>
          <div>
            <el-button type="primary" @click="cancelScoring">取消</el-button>
            <el-button type="primary" @click="saveMarkData">保存</el-button>
          </div>
        </div>
      </el-card>

      <el-card class="block-card">
        <div class="field-row">
          <label class="field-label">请选择考核等级:</label>
          <el-radio-group v-model="selectedMarkLevel">
            <el-radio
              v-for="option in DEPARTMENT_SCORE_LEVEL_OPTIONS"
              :key="option.value"
              :value="option.value"
            >
              {{ option.text }}
            </el-radio>
          </el-radio-group>
        </div>
        <div class="field-row">
          <label class="field-label">请批示工作意见:</label>
          <el-input
            v-model="curScoringOrg.note"
            type="textarea"
            class="custom-textarea"
            :maxlength="2048"
            :rows="5"
            placeholder="请批示工作意见..."
          />
        </div>
      </el-card>

      <el-card>
        <template
          v-for="(content, index) in evaluationContentList"
          :key="content.evaluationId ?? content.evaluatingOrgId ?? content.evaluationOrgId ?? index"
        >
          <div class="org-header">
            考评部门：<strong>{{ content.evaluatingOrgName }}</strong>
          </div>
          <div class="field-row">
            <label class="field-label">考核条目：</label>
            <el-input
              v-model="content.criterion"
              type="textarea"
              class="custom-textarea"
              :rows="3"
              placeholder="请输入考核条目内容..."
              disabled
            />
          </div>
          <div class="field-row field-row--last">
            <label class="field-label">考核结果：</label>
            <el-input
              v-model="content.comment"
              type="textarea"
              class="custom-textarea"
              :rows="3"
              placeholder="请输入考核结果..."
              disabled
            />
          </div>
          <hr v-if="index < evaluationContentList.length - 1" class="divider" />
        </template>
      </el-card>
    </template>
  </div>

  <div v-else class="guard-container">
    <p>{{ GUARD_MESSAGE }}</p>
    <p>{{ seconds }}秒后自动返回</p>
  </div>
</template>

<style scoped lang="scss">
.summary-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
}

.summary-row--line {
  border-bottom: 1px solid var(--line);
}

.summary-label {
  margin: 0;
  font-weight: 600;
  color: var(--text);
}

.summary-value--primary {
  color: var(--blue);
}

.summary-value--danger {
  color: var(--red);
}

.summary-value--success {
  color: var(--green);
}

.block-card {
  margin-top: 12px;
}

.scoring-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.scoring-title {
  margin: 0;
  font-size: 20px;
  color: var(--text);
}

.field-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 12px;
}

.field-row--last {
  margin-bottom: 12px;
}

.field-label {
  flex: none;
  width: 128px;
  color: var(--perf-muted-title);
  font-size: var(--font-size-base-fixed);
  line-height: 32px;
}

.custom-textarea {
  flex: 1;
}

.custom-textarea :deep(.el-textarea__inner) {
  resize: none;
  background-color: var(--bg);
  border-color: var(--line);
  color: var(--text);
}

.org-header {
  font-weight: 600;
  color: var(--text);
}

.divider {
  border: none;
  border-top: 1px solid var(--line);
  margin: 16px 0;
}

.guard-container {
  text-align: center;
  padding: 20px;
  background-color: var(--card);
  border-radius: var(--radius-card);
}
</style>
