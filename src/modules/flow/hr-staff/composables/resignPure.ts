/**
 * 离职申请（/flow/resignApply）纯函数、映射表与校验链
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 D
 *
 * 对照旧前端 ResignApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 6 个交接环节 / 9 个归档环节判定：:979-999
 * - 6 张交接表单与保存接口映射：:719-760、:1567-1646
 * - 提交前校验 5 步链：:1234-1267；保存前校验 3 步链：:1305-1337
 * - 提交载荷组装：:1191-1231
 * - 证照回选合并：:1510-1528
 * - 交接汇总 25 个字段回填：:1661-1693
 *
 * 本文件只放纯函数与数据表，不发请求，便于单测（AGENTS.md §6 / D18）。
 */

import type {
  AdminExchangeForm,
  CertExchangeForm,
  CertFeeExchangeForm,
  DeptExchangeForm,
  FinanceExchangeForm,
  HrExchangeForm,
  ResignApplyEntity,
  ResignApplySavePayload,
  ResignHandoverSummary,
  ResignLicenceItem
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import { toTimeStamp, type HrStaffLicenceRow } from '../types'

/* ------------------------------------------------------------------ */
/* 一、交接 / 归档环节编码（旧 :979-999）                                */
/* ------------------------------------------------------------------ */

/** 6 个交接环节（旧 isHandOver :979-982） */
export const HANDOVER_TACHE_CODES = [
  'CertExchange',
  'CertFeeExchange',
  'AdminExchange',
  'FinanceExchange',
  'HRExchange',
  'DeptExchange'
] as const

export type HandoverTacheCode = (typeof HANDOVER_TACHE_CODES)[number]

/** 9 个归档类环节（旧 canReadPassOnSheet :984-999） */
export const ARCHIVE_TACHE_CODES = [
  'HRArchiveStep',
  'ProjectManagementCenterArchiveA',
  'ProjectManagementCenterArchiveB',
  'ProjectManagementCenterArchiveC',
  'ProjectManagementCenterArchiveD',
  'ProjectManagementCenterArchiveE',
  'ProjectOperationsCenterArchiveA',
  'ProjectOperationsCenterArchiveB',
  'ProjectOperationsCenterArchiveC'
] as const

/**
 * 是否为交接环节（决定「提交」按钮走交接弹窗而非直接调度）
 * 对照旧 ResignApply.vue:979-982
 */
export function isHandoverTacheCode(tacheCode: string | number | null | undefined): boolean {
  return HANDOVER_TACHE_CODES.includes(String(tacheCode ?? '') as HandoverTacheCode)
}

/**
 * 是否为归档类环节（可查看交接汇总）
 * 对照旧 ResignApply.vue:984-999
 */
export function canReadPassOnSheet(tacheCode: string | number | null | undefined): boolean {
  return ARCHIVE_TACHE_CODES.includes(
    String(tacheCode ?? '') as (typeof ARCHIVE_TACHE_CODES)[number]
  )
}

/* ------------------------------------------------------------------ */
/* 二、环节 → 交接表单 / 保存接口映射表（旧 switch :1407-1429）            */
/* ------------------------------------------------------------------ */

/** 6 张交接表单在状态对象中的键名 */
export type ResignExchangeFormKey =
  | 'certExchangeForm'
  | 'certFeeExchangeForm'
  | 'deptExchangeForm'
  | 'adminExchangeForm'
  | 'financeExchangeForm'
  | 'hrExchangeForm'

/** 交接环节元信息：表单键名 + 保存接口名 + 弹窗标题 */
export interface HandoverTacheMeta {
  formKey: ResignExchangeFormKey
  saveApiName:
    | 'saveCertExchangeApi'
    | 'saveCertFeeExchangeApi'
    | 'saveDeptExchangeApi'
    | 'saveAdminExchangeApi'
    | 'saveFinanceExchangeApi'
    | 'saveHrExchangeApi'
  dialogTitle: string
}

/** 环节 → 交接表单 / 保存接口映射表（弹窗标题取旧 b-modal title） */
export const HANDOVER_TACHE_MAP: Readonly<Record<HandoverTacheCode, HandoverTacheMeta>> = {
  CertExchange: {
    formKey: 'certExchangeForm',
    saveApiName: 'saveCertExchangeApi',
    dialogTitle: '资质部证书交接'
  },
  CertFeeExchange: {
    formKey: 'certFeeExchangeForm',
    saveApiName: 'saveCertFeeExchangeApi',
    dialogTitle: '资质部证书费用交接'
  },
  AdminExchange: {
    formKey: 'adminExchangeForm',
    saveApiName: 'saveAdminExchangeApi',
    dialogTitle: '行政部交接'
  },
  FinanceExchange: {
    formKey: 'financeExchangeForm',
    saveApiName: 'saveFinanceExchangeApi',
    dialogTitle: '财务部交接'
  },
  HRExchange: {
    formKey: 'hrExchangeForm',
    saveApiName: 'saveHrExchangeApi',
    dialogTitle: '人力资源部交接'
  },
  DeptExchange: {
    formKey: 'deptExchangeForm',
    saveApiName: 'saveDeptExchangeApi',
    dialogTitle: '部门内部交接'
  }
}

/** 按当前环节编码取交接元信息；非交接环节返回 null */
export function getHandoverTacheMeta(
  tacheCode: string | number | null | undefined
): HandoverTacheMeta | null {
  const code = String(tacheCode ?? '')
  return (HANDOVER_TACHE_MAP as Record<string, HandoverTacheMeta | undefined>)[code] ?? null
}

/* ------------------------------------------------------------------ */
/* 三、表单模型与默认值（旧 data :707-916）                              */
/* ------------------------------------------------------------------ */

/** 离职申请表单主体（旧 form :792-894，去掉 state/feedback 包装） */
export interface ResignFormModel {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle: string
  importance: number | string
  isHide: number | string
  nextStaffId?: number | string | null
  applyMan: number | string
  applyManName: string
  applyDate: string
  orgName: string
  stationName: string
  hireDate: string
  expectedDepartureTime: string
  dimissionTypeName: string
  haveCertificate: number | string
  haveCertificateName: string
  cause: string
  projectId?: number | string | null
  projectName: string
  handoverId: number | string
  [key: string]: unknown
}

/** 6 张交接表单（旧 data :719-760） */
export interface ResignExchangeForms {
  certExchangeForm: CertExchangeForm
  certFeeExchangeForm: CertFeeExchangeForm
  deptExchangeForm: DeptExchangeForm
  adminExchangeForm: AdminExchangeForm
  financeExchangeForm: FinanceExchangeForm
  hrExchangeForm: HrExchangeForm
}

/** 新建态默认值：importance '1' / isHide '0' / dimissionTypeName '辞职'（旧 :809-859） */
export function createResignForm(): ResignFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    isHide: '0',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    stationName: '',
    hireDate: '',
    expectedDepartureTime: '',
    dimissionTypeName: '辞职',
    haveCertificate: '',
    haveCertificateName: '',
    cause: '',
    projectId: '',
    projectName: '',
    handoverId: ''
  }
}

/** 6 张交接表单的空值初始化（旧 :719-760） */
export function createResignExchangeForms(): ResignExchangeForms {
  return {
    certExchangeForm: {
      professionalCertificatesEntry: '',
      jobTitleCertificatesEntry: '',
      functionalDepartmentCertificatesEntry: ''
    },
    certFeeExchangeForm: {
      socialSecurityStopPaymentProcessed: '',
      socialSecurityStopPaymentDate: '',
      professionalCertificatesPaymentSettled: '',
      jobTitleCertificatesPaymentSettled: '',
      functionalDepartmentCertificatesPaymentSettled: ''
    },
    deptExchangeForm: { handoverCompleted: '', documentsReturned: '' },
    adminExchangeForm: {
      officeSuppliesReturned: '',
      workUniformCleaned: '',
      dormitoryCheckout: '',
      borrowedMaterialsReturned: '',
      equipmentReturned: '',
      mealCardReturned: '',
      businessTravelRetrieved: ''
    },
    financeExchangeForm: {
      loanAndPaymentsSettled: '',
      borrowedDocumentsSettled: '',
      socialSecurityDeductionsSettled: ''
    },
    hrExchangeForm: {
      payrollProcessed: '',
      stopSalaryDate: '',
      socialSecurityStopPayment: '',
      stopInsuranceDate: '',
      trainingAgreementSettled: ''
    }
  }
}

/** 默认流程标题：部门_岗位_姓名_离职申请（旧 defWfTitle :1001-1003） */
export function buildResignDefWfTitle(
  form: Pick<ResignFormModel, 'orgName' | 'stationName' | 'applyManName'>
): string {
  return `${form.orgName ?? ''}_${form.stationName ?? ''}_${form.applyManName ?? ''}_离职申请`
}

/** haveCertificate → 展示名（旧 :1126，1 是 / 否） */
export function mapHaveCertificateName(value: unknown): string {
  return String(value ?? '') === '1' ? '是' : '否'
}

/** 是否需要展示「其它」离职类型填写框（旧 otherType :1004-1006） */
export function isOtherDimissionType(value: unknown): boolean {
  const text = String(value ?? '')
  return text !== '辞职' && text !== '合同期满'
}

/* ------------------------------------------------------------------ */
/* 四、校验链（旧 :1234-1267 提交 / :1305-1337 保存）                     */
/* ------------------------------------------------------------------ */

/** 旧 validateForm 的 isEmpty：0 不视为空（validator.js:474-476、486-488） */
function isEmptyValue(value: unknown): boolean {
  return value !== 0 && (value === null || value === undefined || value === '')
}

/** 表单必填字段与文案（旧 form.rules/ruleTexts :840-877，按对象键序） */
const RESIGN_REQUIRED_FIELDS: ReadonlyArray<{ key: keyof ResignFormModel; ruleText: string }> = [
  { key: 'hireDate', ruleText: '入职时间不能为空' },
  { key: 'expectedDepartureTime', ruleText: '预计离职时间不能为空' },
  { key: 'haveCertificate', ruleText: '请选择是否有证书在公司注册' },
  { key: 'cause', ruleText: '离职原因不能为空' }
]

/**
 * 表单必填校验：返回首个未通过字段的提示文案，全部通过返回 null
 * 对照旧 validateForm + validateFieldVal（validator.js:478-507、415-471）
 */
export function validateResignRequiredFields(form: ResignFormModel): string | null {
  const failed = RESIGN_REQUIRED_FIELDS.find((field) => isEmptyValue(form[field.key]))
  return failed ? failed.ruleText : null
}

/** 提交前校验入参 */
export interface ResignSubmitCheckInput {
  form: ResignFormModel
  licences: HrStaffLicenceRow[]
  attach: UploadedFileItem | null | undefined
}

/**
 * 提交前校验 5 步链（顺序严格复刻旧 :1249-1276）
 * 1. 入职时间晚于预计离职时间；2. 离职类型为「其它」未填具体类型；
 * 3. 有证书注册但未选证照；4. 未上传《离职申请表》附件；5. 表单必填校验。
 */
export function checkResignBeforeSubmit(input: ResignSubmitCheckInput): string | null {
  const { form, licences, attach } = input
  if (String(form.hireDate ?? '') > String(form.expectedDepartureTime ?? '')) {
    return '请检查并输入正确的入、离职时间'
  }
  if (form.dimissionTypeName === '其它') {
    return '请填写具体的离职类型'
  }
  if (String(form.haveCertificate ?? '') === '1' && licences.length === 0) {
    return '请选择您在公司注册的证照'
  }
  if (!attach || !attach.fileId) {
    return '请上传《离职申请表》附件'
  }
  return validateResignRequiredFields(form)
}

/**
 * 保存前校验 3 步链（顺序严格复刻旧 :1320-1337）
 * 注意保存与提交的文案不同：「请填写离职类型」≠「请填写具体的离职类型」，
 * 「请选择您的证照」≠「请选择您在公司注册的证照」，严禁合并。
 */
export function checkResignBeforeSave(input: {
  form: ResignFormModel
  licences: HrStaffLicenceRow[]
}): string | null {
  const { form, licences } = input
  if (form.dimissionTypeName === '其它') {
    return '请填写离职类型'
  }
  if (String(form.haveCertificate ?? '') === '1' && licences.length === 0) {
    return '请选择您的证照'
  }
  return validateResignRequiredFields(form)
}

/**
 * 交接表单完整性校验：任一字段为空字符串即不通过
 * 对照旧 validateHandoverRes :1648-1655（判据为严格等于 ''，原样保留）
 */
export function validateHandoverRes(form: Record<string, unknown>): boolean {
  for (const prop of Object.keys(form)) {
    if (form[prop] === '') {
      return false
    }
  }
  return true
}

/* ------------------------------------------------------------------ */
/* 五、提交载荷组装（旧 initformInfo :1191-1231）                        */
/* ------------------------------------------------------------------ */

/**
 * 组装离职申请保存 / 提交载荷
 * - resignApply 逐字段取值，删除 applyDate，wfCode 固定 'resignApply'；
 * - hireDate / expectedDepartureTime 经 toTimeStamp 转毫秒时间戳；
 * - licences 为 [{ licenceId, expiration }]，expiration 为毫秒时间戳；
 * - resignApply.attachId 取自附件 fileId；
 * - wfBaseMsg.wfTitle 取默认标题 defWfTitle（旧 :1218）。
 */
export function buildResignSavePayload(input: {
  form: ResignFormModel
  licences: HrStaffLicenceRow[]
  attach: UploadedFileItem | null | undefined
}): ResignApplySavePayload {
  const { form, licences, attach } = input

  const formInfo: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(form)) {
    formInfo[key] = value
  }
  delete formInfo.applyDate
  formInfo.wfCode = 'resignApply'
  formInfo.hireDate = toTimeStamp(form.hireDate)
  formInfo.expectedDepartureTime = toTimeStamp(form.expectedDepartureTime)
  formInfo.attachId = attach?.fileId

  const licenceItems: ResignLicenceItem[] = licences.map((item) => ({
    licenceId: item.licenceId ?? '',
    expiration: toTimeStamp(item.expiration)
  }))

  const wfBaseMsg: WfBaseMsgPayload = {
    wfInstId: form.wfInstId ?? undefined,
    wfId: form.wfId ?? undefined,
    wfTitle: buildResignDefWfTitle(form),
    importance: form.importance,
    isHide: form.isHide,
    nextStaffId: form.nextStaffId
  }

  return {
    resignApply: formInfo as unknown as ResignApplyEntity,
    wfBaseMsg,
    licences: licenceItems
  }
}

/* ------------------------------------------------------------------ */
/* 六、证照回选合并（旧 onEditOk :1510-1528）                            */
/* ------------------------------------------------------------------ */

/**
 * 证照选择弹窗回选合并
 * 复刻旧 onEditOk 两分支：选中数大于已有证照数时按 licenceId 去重合并；
 * 否则以选中列表整体替换（用于取消勾选移除证照）。
 */
export function mergeSelectedLicences<T extends HrStaffLicenceRow>(
  licences: T[],
  selected: T[]
): T[] {
  if (selected.length > licences.length) {
    const merged = [...licences]
    selected.forEach((item) => {
      const exists = merged.some(
        (it) => String(it.licenceId ?? '') === String(item.licenceId ?? '')
      )
      if (!exists) {
        merged.push(item)
      }
    })
    return merged
  }
  return [...selected]
}

/* ------------------------------------------------------------------ */
/* 七、交接汇总分组配置与回填（旧 :239-415 展示、:1661-1693 回填）         */
/* ------------------------------------------------------------------ */

/** 交接汇总分组：字段标签同时驱动 6 个交接弹窗与汇总区块，保证两处文案一致 */
export interface HandoverSummaryGroup {
  title: string
  formKey: ResignExchangeFormKey
  fields: ReadonlyArray<{ key: string; label: string }>
}

/** 6 组共 25 个交接字段（标签取旧交接汇总卡片 :239-415） */
export const HANDOVER_SUMMARY_GROUPS: ReadonlyArray<HandoverSummaryGroup> = [
  {
    title: '部门内部交接',
    formKey: 'deptExchangeForm',
    fields: [
      { key: 'handoverCompleted', label: '经办工作交接（详见工作交接清单）：' },
      { key: 'documentsReturned', label: '归还工作文档或工作资料：' }
    ]
  },
  {
    title: '行政部交接',
    formKey: 'adminExchangeForm',
    fields: [
      { key: 'officeSuppliesReturned', label: '归还行政部领用的办公用品、办公室及抽屉钥匙:' },
      { key: 'workUniformCleaned', label: '退还洗净的工作服装:' },
      { key: 'dormitoryCheckout', label: '住宿人员办理退宿、归还宿舍钥匙:' },
      { key: 'borrowedMaterialsReturned', label: '归还公司借阅的资料:' },
      { key: 'equipmentReturned', label: '归还个人领用的电脑及其他设备:' },
      { key: 'mealCardReturned', label: '归还餐卡：' },
      { key: 'businessTravelRetrieved', label: '收回在途商旅、OA账号的使用权限:' }
    ]
  },
  {
    title: '财务部交接',
    formKey: 'financeExchangeForm',
    fields: [
      { key: 'loanAndPaymentsSettled', label: '公司借款、以及其他未结清款项' },
      { key: 'borrowedDocumentsSettled', label: '归还财务借阅的资料、凭证、税票等:' },
      { key: 'socialSecurityDeductionsSettled', label: '社保扣款结清:' }
    ]
  },
  {
    title: '资质部证书交接',
    formKey: 'certExchangeForm',
    fields: [
      { key: 'professionalCertificatesEntry', label: '职业资格证:' },
      { key: 'jobTitleCertificatesEntry', label: '职称证:' },
      { key: 'functionalDepartmentCertificatesEntry', label: '职能部门证书:' }
    ]
  },
  {
    title: '资质部证书费用交接',
    formKey: 'certFeeExchangeForm',
    fields: [
      { key: 'socialSecurityStopPaymentProcessed', label: '是否停保:' },
      { key: 'socialSecurityStopPaymentDate', label: '停保时间:' },
      { key: 'professionalCertificatesPaymentSettled', label: '职业资格证未结清费用:' },
      { key: 'jobTitleCertificatesPaymentSettled', label: '职称证未结清费用:' },
      {
        key: 'functionalDepartmentCertificatesPaymentSettled',
        label: '职能部门证书补贴应扣回费用:'
      }
    ]
  },
  {
    title: '人力资源部交接',
    formKey: 'hrExchangeForm',
    fields: [
      { key: 'payrollProcessed', label: '停薪是否办理:' },
      { key: 'stopSalaryDate', label: '停薪日期:' },
      { key: 'socialSecurityStopPayment', label: '社会保险是否停缴:' },
      { key: 'stopInsuranceDate', label: '社会保险停缴日期:' },
      { key: 'trainingAgreementSettled', label: '培训协议费用是否结清:' }
    ]
  }
]

/** 取某张交接表单的字段配置（供交接弹窗渲染） */
export function getHandoverGroupFields(
  formKey: ResignExchangeFormKey
): ReadonlyArray<{ key: string; label: string }> {
  return HANDOVER_SUMMARY_GROUPS.find((group) => group.formKey === formKey)?.fields ?? []
}

/**
 * 交接汇总回填：把 getHandoverRes 返回值分发到 6 张交接表单
 * 对照旧 onHandoverResShow :1668-1692（逐字段直取，缺失字段保持 undefined）
 */
export function applyHandoverSummary(
  forms: ResignExchangeForms,
  summary: ResignHandoverSummary
): void {
  const source = summary as Record<string, unknown>
  HANDOVER_SUMMARY_GROUPS.forEach((group) => {
    const target = forms[group.formKey] as unknown as Record<string, unknown>
    group.fields.forEach((field) => {
      target[field.key] = source[field.key]
    })
  })
}
