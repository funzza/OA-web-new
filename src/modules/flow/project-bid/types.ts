/**
 * 投标、检测与工程项目资金/保函/外经证类流程表单公共业务类型（任务卡 T-0051）
 * 本文件为模块内 14 条流程表单的共享类型；接口契约类型见 src/api/flow/project-bid/types.ts。
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 各表单 data.form 的 wfBaseMsg/公共字段段（如 BailPayApply.vue:287-456）
 * - 各表单 computed isFormEdit/isRecall/isOprate/isCancel/isH/isAdmin（六状态，D15）
 */

/** 路由查询参数（新建/审批/归档态判定，旧代码 this.$route.query） */
export interface ProjectBidRouteQuery {
  wfInstId?: string | number | null
  wfId?: string | number | null
  procInstId?: string | number | null
  tacheCode?: string | null
  taskId?: string | number | null
  isH?: string | number | null
  userId?: string | number | null
  /** 总/分公司区分：1 分公司（跳过合作方/保证金描述等校验），2 总公司 */
  branch?: string | number | null
  [key: string]: unknown
}

/** 14 条流程表单的公共字段基座（旧代码每个表单 data.form 均含的同名字段） */
export interface ProjectBidFlowFormBase {
  wfInstId?: string | number | null
  wfId?: string | number | null
  wfTitle?: string
  /** 紧急程度，旧默认值 '1' */
  importance?: string | number
  nextStaffId?: string | number | null
  applyMan?: string | number
  applyManName?: string
  applyDate?: string
  attachs?: unknown[]
  [key: string]: unknown
}

/** 流程基础信息（wfBaseMsg，旧 initformInfo 统一构造的四键结构） */
export interface ProjectBidFormWfBaseMsg {
  wfId?: string | number | null
  wfTitle?: string
  importance?: string | number
  nextStaffId?: string | number | null
}

/** 数据字典选项项（GET /sm/dict/...，旧 getDictValByKeyCode 的 res.data 行） */
export interface ProjectBidDictItem {
  keyValue?: string | number
  valueName?: string
  [key: string]: unknown
}

/** 万元金额五位数提示状态（旧各表单 watch + hasShowX 标志位模式） */
export interface WanAmountPromptState {
  visible: boolean
  shownKeys: Record<string, boolean>
}

/** 表单字段值容器（旧 data.form 每个字段的 { value, state, feedback, ruleTexts, rules } 结构） */
export interface ProjectBidFormField {
  value?: unknown
  state?: boolean
  feedback?: string
  ruleTexts?: string
  rules?: string
  [key: string]: unknown
}
