/**
 * 万元金额五位数提示弹窗状态机（任务卡 T-0051）
 * 对照旧前端各表单 watch + hasShowX 标志位模式
 * - BidProject.vue（projectCost / deposit）
 * - BailPayApply.vue（deposit / bidAmount / transferAmount）
 * - BailBackApply.vue（backAmount）
 * - LetterOfGuaranteeApply.vue（guaranteeAmountYuan >= 100000000 提示一次）
 * - ProjectPayApply.vue（8 个金额字段）
 * - ProjectFundsApply.vue（6 个金额字段）
 * - FinMonthPlan.vue（6 个金额字段）
 * - ProjectContractApply.vue（5 个金额字段）
 * - AccountBusi.vue（bidPrice）
 *
 * 旧语义：每个字段在同一单据生命周期内，当处于编辑态（isFormEdit）且数值达阈值（默认 >=10000）时，
 * 仅弹出一次「金额单位为万元，您确定输入金额正确吗？」提示。
 */

import { ref } from 'vue'
import { shouldPromptWanAmount } from '../utils/projectBidPure'

export function useWanAmountPrompt() {
  const visible = ref(false)
  const shownKeys = ref<{ [fieldKey: string]: boolean }>({})

  /**
   * 检查某字段当前值是否触发五位数提示；触发则置 visible=true 并记入已提示集合
   * @param fieldKey 字段名（如 'deposit'、'bidAmount'）
   * @param value 当前输入值
   * @param isFormEdit 是否处于可编辑态
   */
  function checkAmount(fieldKey: string, value: unknown, isFormEdit = true): boolean {
    if (!isFormEdit) return false
    if (shownKeys.value[fieldKey]) return false
    if (!shouldPromptWanAmount(value)) return false
    shownKeys.value = { ...shownKeys.value, [fieldKey]: true }
    visible.value = true
    return true
  }

  /** 关闭提示弹窗（旧 closeModal / hideTipModal） */
  function confirm() {
    visible.value = false
  }

  /** 跨单切换或重新初始化时重置弹窗与已提示集合 */
  function reset() {
    visible.value = false
    shownKeys.value = {}
  }

  return {
    visible,
    shownKeys,
    checkAmount,
    confirm,
    reset
  }
}
