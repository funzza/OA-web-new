/**
 * 考核人评分页面任务目录刷新（T-0039）
 *
 * 对应旧 `EvaluatorScore.vue` loadAssignments（基准
 * 76d3468578c79a71bf2c14c58f364049fc76109a :1108-1184，语义零改动）。
 * preserveDirtyTarget 未保存草稿保护：已打开且 dirty 的员工在任务刷新
 * （成功/失败/空目录/排除型报送后的刷新）中不重开不重置；save/reject 写
 * 成功或写失败则解除保护正常重开。
 */
import { ElMessage } from 'element-plus'
import { getScoreAssignments } from '@/api/performance-v2-eval'
import {
  isPermissionError,
  pageErrorText,
  pinnedHandlingPeriod
} from '@/modules/performance-shared'
import type { PeriodDiscoveryState } from '@/modules/performance-shared'
import { parseAssignmentsEnvelope } from './evaluatorScoreModel'
import { EVALUATOR_SCORE_ERROR_TEXTS } from './evaluatorScoreTexts'
import type { EvaluatorScoreState } from './evaluatorScoreState'

/** 任务目录刷新入参 */
export interface EvaluatorScoreAssignmentsOptions {
  state: EvaluatorScoreState
  periodDiscovery: PeriodDiscoveryState
  /** 打开一名员工（数据装配层提供；刷新后重开当前目标） */
  openAssignment: (item: { staffId?: unknown } | null) => Promise<unknown>
  /** 重置详情面（装配层提供） */
  resetTargetSurface: () => void
}

/** 任务目录刷新返回面 */
export interface EvaluatorScoreAssignmentsApi {
  /**
   * 加载评分任务目录。reopen=false 的刷新（或既有 preserveDirtyTarget
   * 保护）绝不重开（并重置）当前已打开员工的未保存草稿；reopen=true
   * （save/reject 写成功后的刷新）恢复正常重开。
   */
  loadAssignments(reopen?: boolean): Promise<unknown>
}

export function useEvaluatorScoreAssignments(
  options: EvaluatorScoreAssignmentsOptions
): EvaluatorScoreAssignmentsApi {
  const state = options.state
  const periodDiscovery = options.periodDiscovery

  /** 刷新响应仍包含当前打开员工时返回其条目（旧 currentAssignmentItem :1203-1210） */
  function currentAssignmentItem(parsed: {
    items: Array<{ staffId: number }>
  }): { staffId: number } | null {
    if (!parsed || !Array.isArray(parsed.items) || state.selectedStaffId.value == null) return null
    const current = parsed.items.find(function (item) {
      return item.staffId === state.selectedStaffId.value
    })
    return current || null
  }

  function loadAssignments(reopen?: boolean): Promise<unknown> {
    const period = pinnedHandlingPeriod(periodDiscovery)
    if (!period) return Promise.resolve()
    const seq = state.assignmentsRequestSeq.value + 1
    state.assignmentsRequestSeq.value = seq
    state.assignmentsLoading.value = true
    state.assignmentsError.value = null
    state.serverValidationDetails.value = []
    state.serverScoreIssues.value = []
    state.submitBlockers.value = []
    // 未选中且 dirty 的已打开员工草稿在每次任务刷新（成功/失败/漂移恢复）
    // 中存活：刷新绝不重开（重置）工作表单，失败与空目录路径保留编辑。
    const preserveDirtyTarget =
      state.dirty.value === true &&
      state.selectedStaffId.value != null &&
      (state.preserveDirtyTarget.value === true || reopen === false)
    return getScoreAssignments(period)
      .then(function (envelope) {
        if (seq !== state.assignmentsRequestSeq.value) return undefined
        const parsed = parseAssignmentsEnvelope({ data: envelope })
        state.assignments.value = parsed
        state.assignmentsLoading.value = false
        if (parsed.items.length > 0) {
          if (preserveDirtyTarget) {
            return undefined
          }
          if (typeof state.selectedStaffId.value === 'number') {
            const current = currentAssignmentItem(parsed)
            if (current) {
              return options.openAssignment(current)
            }
            state.detailError.value = '您当前没有该员工的评分任务'
            state.detailErrorCode.value = 'PERF_NOT_ASSIGNED_EVALUATOR'
            state.evaluatorForm.value = null
            state.score.value = null
            state.renderReady.value = false
            return undefined
          }
          return undefined
        }
        if (preserveDirtyTarget) {
          // 目录已空：不再有可报送对象，但未保存编辑保留在屏上并明确告知。
          ElMessage.warning('本期已无可报送评分任务；当前员工的未保存修改已保留')
          return undefined
        }
        state.scoreViewOpen.value = false
        state.selectedStaffId.value = null
        options.resetTargetSurface()
        return undefined
      })
      .catch(function (error: unknown) {
        if (seq !== state.assignmentsRequestSeq.value) return undefined
        state.assignmentsLoading.value = false
        state.assignments.value = null
        // 刷新失败关闭报送（assignments 置 null）但保留已打开员工的未保存
        // 编辑而非静默重置工作表单；错误条说明失败并给出重试。
        if (preserveDirtyTarget) {
          state.assignmentsError.value = isPermissionError(error)
            ? '无权限访问评分任务'
            : pageErrorText(error, EVALUATOR_SCORE_ERROR_TEXTS, '加载评分任务失败，请重试')
          return undefined
        }
        state.scoreViewOpen.value = false
        state.selectedStaffId.value = null
        options.resetTargetSurface()
        if (isPermissionError(error)) {
          state.assignmentsError.value = '无权限访问评分任务'
          return undefined
        }
        state.assignmentsError.value = pageErrorText(
          error,
          EVALUATOR_SCORE_ERROR_TEXTS,
          '加载评分任务失败，请重试'
        )
        return undefined
      })
  }

  return {
    loadAssignments: loadAssignments
  }
}
