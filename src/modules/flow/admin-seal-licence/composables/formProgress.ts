/**
 * 印章证照类流程：填写进度判定、分态底部提示与流程标题展示净化纯函数
 * 说明：
 * - hasNonEmptyValue：防后端 Jackson null -> "" 陷阱（数字 0 视为有值，纯空格串视为空）
 * - resolveSealLicenceSaveHint：编辑态动态列缺失必填项；只读/审批/已归档态切换对应提示
 * - formatDisplayWfTitle：仅用于界面只读展示层清理新建空段双下划线（__），不改动提交载荷
 */

import type { FlowState } from '@/flow/types'
import { formatDisplayWfTitle, hasFlowFieldValue } from '@/flow/utils/flowProgress'

export { formatDisplayWfTitle, hasFlowFieldValue as hasNonEmptyValue }

/** 分态动态底部提示文案（编辑态缺失必填项 / 审批办理态 / 已归档或只读查阅态） */
export function resolveSealLicenceSaveHint(
  state: Pick<FlowState, 'isFormEdit' | 'isOprate' | 'isH'>,
  missingLabels: string[]
): string {
  if (!state.isFormEdit) {
    if (state.isOprate) {
      return '当前为审批办理态，可填写处理意见后办理或回退。'
    }
    if (state.isH) {
      return '当前为已归档只读查阅态，仅支持流转查阅与打印。'
    }
    return '当前为只读查阅态，仅支持流转查阅与打印。'
  }
  if (missingLabels.length === 0) {
    return '必填信息已完整，可保存或提交申请。'
  }
  return `还差 ${missingLabels.length} 项必填：${missingLabels.join('、')}`
}
