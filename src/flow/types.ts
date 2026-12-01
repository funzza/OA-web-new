/**
 * 流程公共框架类型定义
 * 依据：docs/tasks/T-0007.md 与 docs/phase0-flow-and-vform.md
 */

import type { LocationQuery } from 'vue-router'

/** 路由传入的审批/新建态查询参数字段 */
export interface FlowQueryStateFields {
  wfInstId?: number | string | null
  procInstId?: number | string | null
  tacheCode?: string | null
  taskId?: number | string | null
  isH?: number | string | null
  userId?: number | string | null
  wfId?: number | string | null
  wfModId?: number | string | null
}

/** 路由传入的审批/新建态查询参数（兼容 vue-router LocationQuery 与手动构造参数） */
export type FlowQueryStateParams = FlowQueryStateFields | LocationQuery

/** 用户信息（用于状态机计算） */
export interface FlowUserState {
  userId?: number | string | null
  userType?: number | string | null
}

/** 流程核心 6 状态量与派生态 */
export interface FlowState {
  /** 是否系统管理员 (userType === 1 || userType === 2) */
  isAdmin: boolean
  /** 是否已归档 (isH === 1) */
  isH: boolean
  /** 表单是否可编辑（未归档 && 当前用户为创建人 && (无 procInstId 或处于发起节点 wfApply)） */
  isFormEdit: boolean
  /** 发起人撤回权限（未归档 && 流程已发起 && 当前用户为创建人 && 离开发起节点） */
  isRecall: boolean
  /** 环节处理/调度权限（未归档 && 流程已发起 && 离开发起节点 && (当前用户为处理人 || 管理员)） */
  isOprate: boolean
  /** 流程撤销权限（四分支判定） */
  isCancel: boolean
  /** 页面状态徽标文案（按优先级派生：已归档 / 填写中 / 待办理 / 查看中） */
  statusBadgeText: string
  /** 审批意见填写框显隐（switchType === 1 && !isH && (isCancel || isOprate)） */
  showOpinionBox: boolean
}

/** 审批动作栏按钮显隐 */
export interface FlowActionVisibility {
  showSave: boolean
  showSubmit: boolean
  showFinishProc: boolean
  showBackDirect: boolean
  showRecall: boolean
  showCancel: boolean
  showPrint: boolean
}

/** 审批动作栏扩展覆盖项（如报销流程状态扩展） */
export interface FlowActionOverrides {
  /** 账户信息是否异常（报销流程：账户异常时阻断提交、回退、撤销） */
  accountInvalidFlag?: boolean
  /** 是否出纳节点（出纳节点不可普通提交，由专用出纳按钮处理） */
  isCashier?: boolean
  /** 是否交单节点（报销等流程打印开启标志） */
  isSubmitPaperDocuments?: boolean
  /** 是否关联项目（加班/出差等表单状态扩展标记） */
  hasProjectRela?: boolean
  /** 是否显式允许打印 */
  canPrint?: boolean
  /** 是否允许更正账户信息 */
  canUpdateAccount?: boolean
  /** 显式禁用保存 */
  disableSave?: boolean
  /** 显式禁用提交 */
  disableSubmit?: boolean
}

/** 字段多态渲染 Schema 定义 */
export interface FlowFieldSchema {
  /** 字段键名，绑定 modelValue[key] */
  key: string
  /** 字段中文标签 */
  label: string
  /** 控件类型：默认为 text */
  type?: 'text' | 'textarea' | 'number' | 'select' | 'dict-select' | 'date' | 'slot'
  /** 栅格跨列：1 单列 / 2 整行通栏（默认 1） */
  span?: 1 | 2
  /** 是否必填（展示红色星号并支持表单校验） */
  required?: boolean
  /** 固有只读字段（如标题、申请人、申请日期），无论处于何种流程状态均只读展示 */
  readonly?: boolean
  /** 显式指定可编辑状态；若未指定则默认跟随 isFormEdit */
  editable?: boolean
  /** 输入占位提示 */
  placeholder?: string
  /** 文本最大长度（textarea 会渲染字数统计） */
  maxlength?: number
  /** 文本域行数（默认 3） */
  rows?: number
  /** 单位后缀（如 '天'、'元'） */
  unit?: string
  /** 普通下拉选项 */
  options?: Array<{ label: string; value: string | number }>
  /** 字典类型编码（用于 dict-select 联动） */
  dictType?: string
  /** 字典键值编码（对齐 OaDictSelect keyCode） */
  keyCode?: string
  /** 字典数据源（用于 dict-select：默认 'sm' 系统字典，可指定 'custom' 自定义字典，F-005） */
  dictSource?: 'sm' | 'custom'
  /** 只读时用于展示的文本键名（如编辑绑 holidayType，只读取 holidayTypeName） */
  displayKey?: string
  /** 自定义插槽名称（默认使用 field-<key>） */
  slotName?: string
  /** 标签右侧可选说明提示文案 */
  hint?: string
  /** 校验错误文本 */
  error?: string
  /** 敏感隐私字段只读脱敏类型（仅在非编辑只读态渲染 OaSensitiveText，严禁影响可编辑输入） */
  sensitiveType?: 'idCard' | 'bankCard' | 'phone' | 'salary'
}

/** 分节填写状态（可选，供 FlowNavRail / FlowSection 展示填写进度） */
export type FlowSectionStatus = 'done' | 'todo' | 'optional'

/** 分节状态映射表（键为 FlowSectionItem.id） */
export type FlowSectionStatusMap = Record<string, FlowSectionStatus>

/** 分节待填必填数量映射表（键为 FlowSectionItem.id，供 FlowNavRail 展示「待填 n」微标） */
export type FlowSectionPendingMap = Record<string, number>

/** 流程页头元信息头条项（T-0104 FlowMetaStrip） */
export interface FlowMetaStripItem {
  label: string
  value?: string | number | null
  emptyText?: string
}

/** 表单分节定义（用于右侧填写导航与分节容器） */
export interface FlowSectionItem {
  id: string
  number: string
  title: string
  subtitle?: string
}
