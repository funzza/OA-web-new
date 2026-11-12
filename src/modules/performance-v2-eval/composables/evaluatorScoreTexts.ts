/**
 * 考核人评分页面错误文案映射（T-0039 移植）
 *
 * 移植自旧 `EvaluatorScore.vue:564-601`（基准 76d3468578c79a71bf2c14c58f364049fc76109a，
 * 行为零改动）。自有流程失败映射为准确的中文指引；未映射原因回退
 * pageErrorText 的 fallback，后端英文原文绝不直达用户。
 */

/** 本页 26 个 PERF_* reason 的中文指引（旧 EvaluatorScore.vue:564-590） */
export const EVALUATOR_SCORE_ERROR_TEXTS: Record<string, string> = {
  PERF_SCORE_NOT_VISIBLE: '该员工尚未提交自评，暂不能评分',
  PERF_NOT_ASSIGNED_EVALUATOR: '您当前没有该员工的评分任务',
  PERF_ALREADY_SUBMITTED: '该评分已报送，不能再修改',
  PERF_SCORE_NOT_EDITABLE: '该评分当前不能修改，请刷新后重试',
  PERF_SCORE_INCOMPLETE: '存在尚未评分或缺少已保存内容的评分，请补齐后再报送',
  PERF_SCORE_EXPLANATION_REQUIRED: '有员工的个人系数不等于1，需至少填写一条评分说明后再报送',
  PERF_SCORE_INVALID: '各项分数需为非负整数且合计不超过 100，加分需为 0~20 的整数',
  PERF_STALE_VERSION: '评分任务或评分内容已被更新，请核对后重试',
  PERF_CONCURRENT_UPDATE: '评分内容已被更新，请刷新核对后重试',
  PERF_WITHDRAW_SET_MISMATCH: '评分集合已发生变化，请刷新任务后重试',
  PERF_SUBMISSION_SET_MISMATCH: '报送集合已发生变化，请刷新任务后重试',
  PERF_PERIOD_CLOSED: '本期考核周期已关闭，不能再评分或报送',
  PERF_HARD_LOCKED: '本期考核已锁定，不能再评分或报送',
  PERF_STAGE_CLOSED: '本期评分阶段已结束，不能再评分或报送',
  PERF_STAGE_NOT_OPEN: '本期评分阶段尚未开放',
  PERF_ALREADY_COMPLETED: '该评分任务已完成或已关闭',
  PERF_KPI_SCORE_INVALID: '各项分数需为非负整数且合计不超过 100，加分需为 0~20 的整数',
  PERF_BONUS_INVALID: '加分需为 0~20 的整数',
  PERF_DEDUCTION_INVALID: '减分需为非负整数',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂不能评分',
  PERF_FORBIDDEN: '您没有执行该操作的权限',
  PERF_DATA_SCOPE_DENIED: '您没有执行该操作的权限'
}

/** 结构化拒收明细的逐 code 文案；内部 scoreCopyIds 永不展示（旧 :594-597） */
const SCORE_ISSUE_TEXTS: Record<string, string> = {
  COEFFICIENT_EXPLANATION_REQUIRED:
    '个人系数不等于1，需至少填写一条评分说明（考核项评分说明、加分原因、减分原因或整体评分备注任一处即可）',
  PERF_SCORE_INCOMPLETE: '尚未开始评分或缺少已保存的评分内容，补齐后再报送'
}

/** 单条结构化拒收的业务文案（旧 :599-601） */
export function scoreIssueText(reasonCode: string): string {
  return SCORE_ISSUE_TEXTS[reasonCode] || '评分内容需补齐后再报送'
}
