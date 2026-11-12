/**
 * 员工自评页错误文案与时间格式化（T-0039）
 *
 * 对照旧 `SelfForm.vue:309-329` 的 SELF_FORM_ERROR_TEXTS（19 个 PERF_* reason
 * → 准确中文指引，原样逐条承接）；未映射原因回退 performance-shared
 * pageErrorText 的 fallback。`Result.message` 是唯一后端用户文案，本表仅为
 * 自有流程失败补充更准确的操作指引。
 */

/** 自有流程失败 → 中文指引映射（旧 SelfForm.vue:309-329 原样） */
export const SELF_FORM_ERROR_TEXTS: Record<string, string> = {
  PERF_STALE_VERSION: '表单已在别处更新，请核对最新内容后重试',
  PERF_CONCURRENT_UPDATE: '内容已被更新，请刷新核对后重试',
  PERF_PREVIEW_STALE: '表单已被更新，请核对最新内容后重试',
  PERF_PREVIEW_EXPIRED: '表单已被更新，请核对最新内容后重试',
  PERF_SELF_REPORT_INCOMPLETE: '自评内容不完整，请填写全部考核项分数、加分与减分后再提交',
  PERF_PERIOD_CLOSED: '本期考核周期已关闭，不能再保存或提交',
  PERF_HARD_LOCKED: '本期考核已锁定，不能再保存或提交',
  PERF_STAGE_CLOSED: '本期填报阶段已结束，不能再保存或提交',
  PERF_STAGE_NOT_OPEN: '本期填报阶段尚未开放',
  PERF_ALREADY_COMPLETED: '本期自评已完成或已关闭，不能再保存或提交',
  PERF_KPI_SCORE_INVALID: '各项分数需为非负整数且合计不超过 100，加分需为 0~20 的整数',
  PERF_BONUS_INVALID: '加分需为 0~20 的整数',
  PERF_DEDUCTION_INVALID: '减分需为非负整数',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_EMPLOYEE_ASSESSMENT_DISABLED: '本期员工考核未开启，暂不能填报',
  PERF_FORBIDDEN: '您没有执行该操作的权限',
  PERF_DATA_SCOPE_DENIED: '您没有执行该操作的权限'
}

/** 任务时间展示：`2026-08-01T18:00:00` → `2026-08-01 18:00`（旧 :545-548 原样） */
export function formatDateTime(time: unknown): string {
  if (!time) return ''
  return String(time).replace('T', ' ').substring(0, 16)
}
