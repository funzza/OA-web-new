/**
 * 当期汇总导出失败文案模型（T-0040）
 *
 * 忠实移植旧 `summary/summaryExportModel.js`（只读参照 76d3468 基准）中页面
 * 消费的纯函数：EXPORT_ERROR_TEXTS / EXPORT_BLOCKER_LABELS / blockerLinesOf。
 * Blob 下载、失败 JSON 解析与文件名解析已由 src/core/http/transfer.ts 公共
 * 下载通道承接（D17），此处不重复实现（见 api/performance-v2-hr/summary.ts）。
 */
/** PERF_EXPORT_NOT_READY 九类固定阻断目录（API contract §5.8.1；未知码原样展示） */
export const EXPORT_BLOCKER_LABELS: Record<string, string> = {
  PERIOD_NOT_FROZEN: '周期未冻结',
  SUBJECT_BLOCKED: '应考人员被阻断',
  FORM_MISSING: '缺少考核表单',
  SCORE_PENDING: '评分未完成',
  DEPARTMENT_PENDING: '部门评定未完成',
  PUBLICATION_PENDING: '结果待发布',
  CONFIRMATION_PENDING: '结果待确认',
  OBJECTION_UNRESOLVED: '存在未解决异议',
  RESULT_INVALID: '存在失效结果'
}

/**
 * 导出失败文案表（旧 :45-57）。映射外的 reason 以后端 Result.message 为唯一
 * 面向用户文本（resultReasons.pageErrorText 兜底）。
 */
export const EXPORT_ERROR_TEXTS: Record<string, string> = {
  PERF_EXPORT_NOT_READY: '本期考核尚未全部完成，暂不能导出汇总表',
  PERF_EXPORT_EMPTY: '所选周期没有可导出的考核结果',
  PERF_EXPORT_FILTER_INVALID: '导出条件无效，请重新选择周期后重试',
  PERF_EXPORT_SOURCE_INCOMPLETE: '导出所需考核数据不完整，请联系管理员核查',
  PERF_EXPORT_VERSION_CHANGED: '考核结果刚发生更新，请稍后重试导出',
  PERF_PERIOD_REQUIRED: '请选择考核周期后重试',
  PERF_INVALID_PERIOD: '考核周期无效，请重新选择',
  PERF_PERIOD_NOT_FOUND: '考核周期不存在或不可用，请重新选择',
  PERF_PERIOD_SELECTOR_INVALID: '筛选条件无效，请调整后重试',
  PERF_FORBIDDEN: '您没有导出考核结果汇总的权限',
  PERF_DATA_SCOPE_DENIED: '您没有导出该范围考核结果的权限'
}

/** 非工作簿且非业务 JSON 的响应体文案（旧 Summary.vue:386，绝不落盘） */
export const EXPORT_UNREACHABLE_MESSAGE = '导出服务响应异常，请稍后重试'

/** PERF_EXPORT_NOT_READY 阻断条目（服务端 data.blockers 原始形状） */
export interface ExportBlockerItem {
  reasonCode?: unknown
  count?: unknown
}

/**
 * 渲染 `data.blockers` 为中文清单行（「类别 ×数量」，旧 :139-156）：
 * 目录外码原样展示；无正整数计数仅展示类别。
 */
export function blockerLinesOf(data: unknown): string[] {
  const blockers =
    data && Array.isArray((data as { blockers?: unknown }).blockers)
      ? ((data as { blockers: unknown[] }).blockers as unknown[])
      : []
  const lines: string[] = []
  blockers.forEach((blocker) => {
    const item = blocker as ExportBlockerItem | null
    const code = item && item.reasonCode
    if (!code || typeof code !== 'string') return
    const label = EXPORT_BLOCKER_LABELS[code] || code
    const count = item?.count
    if (typeof count === 'number' && isFinite(count) && Math.floor(count) === count && count > 0) {
      lines.push(label + ' ×' + count)
    } else {
      lines.push(label)
    }
  })
  return lines
}
