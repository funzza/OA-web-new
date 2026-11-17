/**
 * 行政印章与证照类流程：Subagent C 三流程共享纯函数
 * 覆盖实验室项目合同用章、检测业务报告出具审批、南昌县分公司合同用章申报备案
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - admin_office/ProjectCachetApply.vue:473-475,507,545,523,536-538
 * - admin_office/ProjectCachetSubjectReport.vue:457-470,541-546,581-657
 * - sell_manage/ProjectContractCachetApply.vue:31-32,513-522
 * 说明：本文件仅放与框架无关的纯函数，便于单测；载荷构造与提交校验见 sealSpecialPayload.ts
 */

import { LAB_SERVICE_TYPE_TEXT_MAP, PROJECT_CACHET_TYPE_TITLES } from '../types'
import type {
  LabCcFormData,
  LabSubjectRow,
  ProjectCachetFormData,
  SubjectReportFormData,
  SubjectReportProjectOption,
  SubjectReportSubjectOption
} from '../types'

/** 创建实验室项目合同用章初始表单模型 */
export function createInitialLabCcForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): LabCcFormData {
  return {
    wfTitle: '',
    importance: '1',
    payType: '',
    projectName: '',
    projectAddr: '',
    totalServiceFee: '',
    projectContents: '',
    projectLeader: '',
    dateContract: '',
    contractType: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/** 创建检测业务报告出具初始表单模型 */
export function createInitialSubjectReportForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): SubjectReportFormData {
  return {
    wfTitle: '',
    importance: '1',
    projectId: '',
    projectName: '',
    subjectId: '',
    subjectName: '',
    client: '',
    reportCode: '',
    outputTime: '',
    remark: '',
    applyMan: '',
    applyManName: '',
    orgName: '',
    applyDate: '',
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/** 创建南昌县分公司合同用章初始表单模型 */
export function createInitialSellProjectCachetForm(
  typeContract: string = '',
  wfInstId: string | number = '',
  wfId: string | number = ''
): ProjectCachetFormData {
  return {
    wfTitle: '',
    importance: '1',
    contractPrice: '',
    contractNum: '',
    projectDesc: '',
    recReason: '',
    applyCompany: '',
    signatory: '',
    signingDate: '',
    declarationDate: '',
    projectName: '',
    recMan: '',
    inName: '',
    inAccount: '',
    inBank: '',
    outName: '',
    outAccount: '',
    outBank: '',
    outMoney: '',
    transferDate: '',
    contractType: '',
    contractTypeName: '',
    typeContract,
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/** item_service 混合数组元素类型：科目对象或 serviceType 原值（旧 L1 保旧行为） */
export type LabServiceItem = LabSubjectRow | number | string

/* ------------------------------------------------------------------ */
/* 一、流程标题与大标题                                                */
/* ------------------------------------------------------------------ */

/** 实验室项目合同用章默认标题（旧 ProjectCachetApply.vue:473-475 defWfTitle） */
export function buildLabWfTitle(
  applyManName: string | undefined,
  projectName: string | undefined
): string {
  return `${applyManName ?? ''}_${projectName ?? ''}_试验室项目合同用章申报审批`
}

/** 实验室项目合同用章新建态标题（旧 :507，新建时项目名称尚未填写） */
export function buildLabNewWfTitle(applyManName: string): string {
  return `${applyManName}_试验室项目合同用章申报审批`
}

/** 检测业务报告出具审批默认标题（旧 ProjectCachetSubjectReport.vue:457-459 defWfTitle） */
export function buildSubjectReportWfTitle(
  applyManName: string | undefined,
  projectName: string | undefined
): string {
  return `${applyManName ?? ''}_${projectName ?? ''}_检测公司业务报告出具审批`
}

/** 南昌县合同用章标题后缀（旧 ProjectContractCachetApply.vue:520-522 flow_remarkTitle） */
export function buildSellWfTitleSuffix(typeContract: string): string {
  return PROJECT_CACHET_TYPE_TITLES[typeContract] ?? PROJECT_CACHET_TYPE_TITLES['2']
}

/** 南昌县合同用章默认标题（旧 :513-516 ok computed，前缀取当前登录用户 userName） */
export function buildSellWfTitle(
  userName: string | undefined,
  projectName: string | undefined,
  typeContract: string | undefined
): string {
  return `${userName ?? ''}_${projectName ?? ''}${buildSellWfTitleSuffix(typeContract ?? '')}`
}

/** 南昌县合同用章表单大标题（旧 :31-32，按路由 typeContract 分支） */
export const SELL_CACHET_FORM_TITLES: Readonly<Record<string, string>> = {
  '1': '工程项目合同用章申报审批备案表',
  '2': '购销合同用章申报审批备案表'
}

/* ------------------------------------------------------------------ */
/* 二、合同类别只读文案                                                */
/* ------------------------------------------------------------------ */

/**
 * 合同类别只读文案（旧 ProjectCachetApply.vue:545：value == 0 ? '合同' : '委托单'）
 * 注意：旧代码对空值同样回落「委托单」，此处原样承接
 */
export function formatContractTypeText(value: unknown): string {
  return value === 0 || value === '0' ? '合同' : '委托单'
}

/* ------------------------------------------------------------------ */
/* 三、检测服务项目类别（实验室合同用章 checkbox group）                */
/* ------------------------------------------------------------------ */

/**
 * item_service 混合数组还原为 subjects（旧 getUploadData :637-651，核对表 L1 原样承接）
 * 有 seqId 的项按原对象提交，纯值项包装为 { serviceType }
 */
export function restoreLabSubjects(itemService: LabServiceItem[]): LabSubjectRow[] {
  return itemService.map((item) =>
    item !== null && typeof item === 'object' ? item : { serviceType: item }
  )
}

/** 混合数组中已勾选的 serviceType 原值（对象项取 serviceType，原值项取自身） */
export function getCheckedServiceTypes(itemService: LabServiceItem[]): Array<number | string> {
  return itemService.map((item) =>
    item !== null && typeof item === 'object' ? (item.serviceType as number | string) : item
  )
}

/**
 * 勾选组变更合并（对齐旧 b-form-checkbox-group 的数组语义，L1 原样承接）
 * - 取消勾选：仅移除原值项，保留详情回填的科目对象（对象提交时仍按 seqId 还原）
 * - 新增勾选：原值 push 到数组末尾
 */
export function mergeServiceTypeCheck(
  itemService: LabServiceItem[],
  nextValues: Array<number | string>
): LabServiceItem[] {
  const nextSet = new Set(nextValues.map((v) => String(v)))
  const kept = itemService.filter(
    (item) => (item !== null && typeof item === 'object') || nextSet.has(String(item))
  )
  nextValues.forEach((v) => {
    const exists = kept.some(
      (item) => item !== null && typeof item !== 'object' && String(item) === String(v)
    )
    if (!exists) kept.push(v)
  })
  return kept
}

/* ------------------------------------------------------------------ */
/* 四、检测业务报告：项目下拉与服务类别下拉                            */
/* ------------------------------------------------------------------ */

/** 项目下拉项（旧 ProjectCachetSubjectReport.vue:541-546：{ text: projectName, value: projectId }） */
export function buildSubjectReportProjectOptions(
  projectList: Array<{ projectId?: number | string; projectName?: string }>
): SubjectReportProjectOption[] {
  return projectList.map((item) => ({
    text: item.projectName ?? '',
    value: item.projectId ?? ''
  }))
}

/** 项目下拉搜索过滤（旧 :460-470 filterOptions：text.split(query).length > 1） */
export function filterSubjectReportProjects(
  options: SubjectReportProjectOption[],
  query: string
): SubjectReportProjectOption[] {
  return options.filter((opt) => String(opt.text).split(query).length > 1)
}

/** 服务类别下拉项（旧 :581-657 bindSubjectList：switch 映射收口为共享常量表） */
export function buildSubjectReportSubjectOptions(
  subjectList: LabSubjectRow[]
): SubjectReportSubjectOption[] {
  return subjectList.map((item) => ({
    value: item.seqId ?? '',
    id: item.serviceType ?? '',
    text: LAB_SERVICE_TYPE_TEXT_MAP[Number(item.serviceType)] ?? ''
  }))
}

/* ------------------------------------------------------------------ */
/* 五、万元金额一次性提示                                              */
/* ------------------------------------------------------------------ */

/** 万元金额提示判定（旧 ProjectContractCachetApply.vue:486-501：Number(value) >= 10000） */
export function shouldShowWanAmountTip(value: unknown): boolean {
  if (value === '' || value === null || value === undefined) return false
  const num = Number(value)
  return Number.isFinite(num) && num >= 10000
}

/* ------------------------------------------------------------------ */
/* 六、详情回填通用赋值                                                */
/* ------------------------------------------------------------------ */

/**
 * 详情回填：仅赋值目标表单模型中已声明的键
 * 对照旧前端各页 entries 循环 + hasOwnProperty 判定（如 ProjectCachetApply.vue:525-534）
 */
export function assignDetailFields<T extends object>(
  target: T,
  source: object | undefined | null
): void {
  if (!source) return
  for (const key of Object.keys(source) as Array<keyof T & keyof typeof source>) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      const value = source[key]
      if (value !== undefined) {
        target[key] = value as T[keyof T & keyof typeof source]
      }
    }
  }
}

/**
 * FlowFieldGrid 编辑回写
 * 把副本合并回原响应式对象，保持单一数据源，零弱类型。
 */
export function mergeFormUpdate<T extends object>(target: T, next: Partial<T>): void {
  Object.assign(target, next)
}
