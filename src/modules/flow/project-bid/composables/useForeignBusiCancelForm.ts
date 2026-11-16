/**
 * 外地经营证明注销申请表单 composable
 * 对照旧前端 ForeignBusiCancel.vue（664 行，与 ForeignBusiCert.vue 逐行同构）
 * 实质差异仅三处（已逐行 diff 核对）：
 * - 页面标题与 defWfTitle 后缀：「外地经营证明注销审批申请」（旧 :34、:113-114、:339）
 * - furtherOper.wfCode：'furtherOperCancel'（旧 :448；开具为 'furtherOper'）
 * - 流程图显示分区 ID 后缀（旧 :113 forBusiCWfInstDisplayDivId，纯展示无行为影响）
 * 其余端点（/busi/furtherOper/{info,save,submit}）、字段、校验、联动与开具完全一致
 */

import { useForeignOperForm, type ForeignOperFormConfig } from './useForeignBusiCertForm'

/** 注销申请差异化配置 */
const CANCEL_CONFIG: ForeignOperFormConfig = {
  wfCode: 'furtherOperCancel',
  wfTitleSuffix: '外地经营证明注销审批申请'
}

export function useForeignBusiCancelForm() {
  return useForeignOperForm(CANCEL_CONFIG)
}
