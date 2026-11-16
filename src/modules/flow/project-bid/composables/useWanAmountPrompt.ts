/**
 * 万元金额五位数提示 composable（任务卡 T-0051）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）各表单 watch 模式：
 * - BidProject.vue:650-666（projectCost/costIncome，>= 10000 且 isFormEdit 弹一次）
 * - BailPayApply.vue:458-483（deposit/bidAmount/transferAmount）
 * - BailBackApply.vue:128、ProjectPayApply.vue:229-257、ProjectFundsApply.vue:262-282、
 *   FinMonthPlan.vue:188-203、ProjectContractApply.vue:343-355、AccountBusi.vue:243、
 *   LetterOfGuaranteeApply.vue:631（单位为元）
 * 行为口径：同一字段仅提示一次（hasShowX 标志位），非编辑态不提示；
 * 弹窗为 ok-only 提示（旧 :ok-only="true"，按钮文案「我知道了」）。
 */

import { ref } from 'vue'
import { shouldPromptWanAmount } from '../utils/projectBidPure'

export function useWanAmountPrompt() {
  /** 提示弹窗显隐 */
  const visible = ref(false)
  /** 各字段是否已提示过（旧 hasShowDeposit/hasShowBidAmount 等标志位） */
  const shownKeys = ref<Record<string, boolean>>({})

  /**
   * 字段值变更时调用；命中条件返回 true（已弹出提示）
   * @param key 字段键（同一键只提示一次）
   * @param value 字段当前值
   * @param editable 是否处于可编辑态（旧 isFormEdit）
   */
  function checkAmount(key: string, value: unknown, editable: boolean): boolean {
    if (!editable || shownKeys.value[key]) return false
    if (!shouldPromptWanAmount(value)) return false
    shownKeys.value[key] = true
    visible.value = true
    return true
  }

  /** 关闭提示（旧 ok-only 弹窗确认） */
  function confirm() {
    visible.value = false
  }

  return {
    visible,
    shownKeys,
    checkAmount,
    confirm
  }
}
