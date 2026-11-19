/**
 * 项目财务、结算与法务台账模块常量（任务卡 T-0033 / T-0068 拆分）
 * 本节由 src/modules/project-ledger/types.ts 第四节整体迁出：
 * types.ts 有效行已贴近 ESLint max-lines 400 门禁，且 T-0068 需为
 * GoodsPurFormModel 增补 totalNum/total 字段，故将下拉选项与字典 keyCode
 * 常量独立成文件（与表单模型/工厂无关，不构成循环依赖）。
 */

/** 是否与项目关联（旧 LegalStanding.vue:52-56 内联 options） */
export const IS_PROJECT_OPTIONS = [
  { value: '1', label: '是' },
  { value: '0', label: '否' }
]

/** 案件结案情况（旧 LegalStanding.vue:219-224 内联 options） */
export const CASE_CLOSE_OPTIONS = [
  { value: '', label: '请选择' },
  { value: '1', label: '已结案' },
  { value: '2', label: '未结案' }
]

/** 是否冻结账户 / 执行情况（旧 LegalStanding.vue:242-246、:256-261 内联 options，是=1/否=2） */
export const YES_NO_SELECT_OPTIONS = [
  { value: '', label: '请选择' },
  { value: '1', label: '是' },
  { value: '2', label: '否' }
]

/** 各页字典 keyCode 常量（旧 getDictValByKeyCode 入参） */
export const LEDGER_DICT_KEY = {
  depositType: 'depositType',
  invoiceCate: 'invoiceCate',
  metericalType: 'metericalType',
  unit: 'unit',
  equipment: 'equipment'
} as const
