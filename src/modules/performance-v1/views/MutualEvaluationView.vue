<script setup lang="ts">
/**
 * 部门互评（T-0037 department-eval 组，/performance/MutualEvaluation）
 * 对照旧 src/views/performance/departmentEvaluation/MutualEvaluation.vue（基准 76d3468）：
 * - 启用守卫 + 3 秒倒计时返回（旧 :2、115-118、166-190）→ useCountdownGuard
 * - 汇总条幅三行与 fillData 装配（旧 :4-17、237-255）
 * - 待考核部门 criterion/comment 必填校验、confirm 确认、整卡提交（旧 :197-230）
 * - 已完成部门只读卡片（旧 :68-112）
 * 与旧差异（已登记核对表差异 1 与疑似问题表）：旧 :210/:225 拼接文案读
 * org.orgName 会显示 undefined，新实现改读数据行 evaluatedOrgName。
 */
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getCompleteContent,
  getEvaluatedOrgListByEvaluatingOrgId,
  saveMutualEvaluationContent,
  type CompleteContentItem,
  type EvaluatedOrgItem
} from '@/api/performance-v1'
import { useCountdownGuard } from '../composables/useCountdownGuard'
import { usePerformanceSettings } from '../composables/usePerformanceSettings'
import {
  assembleMutualSummary,
  buildMutualConfirmMessage,
  hasEvaluationText,
  isDepartmentEvalEnabled,
  type MutualSummary
} from '../composables/departmentEvaluationPure'

const GUARD_MESSAGE = '当前未启用部门工作情况互评'

const { settings, loadPerformanceSettings } = usePerformanceSettings()
const { seconds, startCountdown } = useCountdownGuard(GUARD_MESSAGE)

const enabled = computed(() =>
  isDepartmentEvalEnabled(settings.value, [
    'enableDepartmentPerformance',
    'enableDepartmentMutualEvaluation'
  ])
)

const evaluatedOrgList = ref<EvaluatedOrgItem[]>([])
const completeContentList = ref<CompleteContentItem[]>([])
const summary = ref<MutualSummary | null>(null)

/** 对照旧 init（:159-164）：设置 → 待考核列表 → 已完成列表 → 装配，前步异常即中止 */
async function init() {
  try {
    await loadPerformanceSettings()
  } catch {
    // 与旧一致：设置加载失败即中止后续请求，页面维持默认启用展示（旧 data 默认 true）
    return
  }
  if (!enabled.value) {
    startCountdown()
  }
  try {
    evaluatedOrgList.value = await getEvaluatedOrgListByEvaluatingOrgId()
    completeContentList.value = await getCompleteContent()
  } catch {
    // 与旧一致：列表加载失败时不再执行汇总装配
    return
  }
  summary.value = assembleMutualSummary(evaluatedOrgList.value, completeContentList.value)
}

/** 对照旧 submitEvaluation（:197-230） */
async function submitEvaluation(org: EvaluatedOrgItem) {
  if (!hasEvaluationText(org.criterion)) {
    ElMessage.error('考核指标为必填项， 请确认填写后再次提交')
    return
  }
  if (!hasEvaluationText(org.comment)) {
    ElMessage.error('考核结果为必填项， 请确认填写后再次提交')
    return
  }
  // 旧 :210/:225 此处读 org.orgName（数据行无该字段，显示 undefined）；
  // 新实现改读 evaluatedOrgName，属已登记差异（接口契约零改动）
  const orgName = org.evaluatedOrgName
  try {
    await ElMessageBox.confirm(
      buildMutualConfirmMessage(orgName, org.criterion, org.comment),
      '提示',
      {
        type: 'warning'
      }
    )
  } catch {
    return
  }
  try {
    await saveMutualEvaluationContent({
      // 旧 :219 原样透传 relationId（行数据缺失时 JSON 序列化剔除，与旧一致）
      relationId: org.relationId as number | string,
      criterion: org.criterion,
      comment: org.comment
    })
  } catch {
    // 与旧一致：保存失败无提示、不刷新
    return
  }
  ElMessage.success(`${orgName ?? ''} 考核完成`)
  // 与旧一致：保存成功后全量刷新（重走 init 四步）
  await init()
}

onMounted(() => {
  void init()
})
</script>

<template>
  <div v-if="enabled">
    <el-card class="summary-card">
      <div class="summary-row summary-row--line">
        <h6 class="summary-label">需考核部门：</h6>
        <span class="summary-value summary-value--primary">
          {{ summary?.evaluatedOrgNames }} ({{ summary?.evaluatedOrgSize }})
        </span>
      </div>
      <div class="summary-row summary-row--line">
        <h6 class="summary-label">未考核部门：</h6>
        <span class="summary-value summary-value--danger">
          {{ summary?.unCompleteEvaluatedOrgNames }} ({{ summary?.unCompleteEvaluatedOrgSize }})
        </span>
      </div>
      <div class="summary-row">
        <h6 class="summary-label">已考核部门：</h6>
        <span class="summary-value summary-value--success">
          {{ summary?.completeEvaluatedOrgNames }} ({{ summary?.completeEvaluatedOrgSize }})
        </span>
      </div>
    </el-card>

    <el-card class="block-card">
      <template
        v-for="(org, index) in evaluatedOrgList"
        :key="org.evaluatedOrgId ?? org.relationId ?? index"
      >
        <div class="org-header">
          待考核部门：<strong>{{ org.evaluatedOrgName }}</strong>
        </div>
        <div class="field-row">
          <label class="field-label">考核指标：</label>
          <el-input
            v-model="org.criterion"
            type="textarea"
            class="custom-textarea"
            :maxlength="256"
            :rows="3"
            placeholder="请输入考核指标内容..."
          />
        </div>
        <div class="field-row field-row--footer">
          <label class="field-label">考核结果：</label>
          <el-input
            v-model="org.comment"
            type="textarea"
            class="custom-textarea"
            :maxlength="256"
            :rows="3"
            placeholder="请输入考核结果..."
          />
          <el-button type="primary" class="submit-btn" @click="submitEvaluation(org)"
            >提交</el-button
          >
        </div>
        <hr v-if="index < evaluatedOrgList.length - 1" class="divider" />
      </template>
    </el-card>

    <el-card>
      <template
        v-for="(org, index) in completeContentList"
        :key="org.evaluatedOrgId ?? org.relationId ?? index"
      >
        <div class="org-header">
          已完成考核部门：<strong>{{ org.evaluatedOrgName }}</strong>
        </div>
        <div class="field-row">
          <label class="field-label">考核条目：</label>
          <el-input
            v-model="org.criterion"
            type="textarea"
            class="custom-textarea"
            :maxlength="256"
            :rows="3"
            placeholder="请输入考核条目内容..."
            disabled
          />
        </div>
        <div class="field-row">
          <label class="field-label">考核结果：</label>
          <el-input
            v-model="org.comment"
            type="textarea"
            class="custom-textarea"
            :maxlength="256"
            :rows="3"
            placeholder="请输入考核结果..."
            disabled
          />
        </div>
        <hr v-if="index < completeContentList.length - 1" class="divider" />
      </template>
    </el-card>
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

.org-header {
  font-weight: 600;
  color: var(--text);
}

.field-row {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-top: 12px;
}

.field-row--footer {
  align-items: flex-end;
}

.field-label {
  flex: none;
  width: 96px;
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

.submit-btn {
  flex: none;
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
