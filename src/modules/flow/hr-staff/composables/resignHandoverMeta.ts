/**
 * 离职申请：交接 / 归档环节编码、6 张交接表单元信息与 25 字段汇总回填纯函数
 */

import type {
  AdminExchangeForm,
  CertExchangeForm,
  CertFeeExchangeForm,
  DeptExchangeForm,
  FinanceExchangeForm,
  HrExchangeForm,
  ResignHandoverSummary
} from '@/api/flow/hr-staff'

/** 6 个交接环节 */
export const HANDOVER_TACHE_CODES = [
  'CertExchange',
  'CertFeeExchange',
  'AdminExchange',
  'FinanceExchange',
  'HRExchange',
  'DeptExchange'
] as const

export type HandoverTacheCode = (typeof HANDOVER_TACHE_CODES)[number]

/** 9 个归档类环节 */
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

/** 是否为交接环节（决定「提交」按钮走交接弹窗而非直接调度） */
export function isHandoverTacheCode(tacheCode: string | number | null | undefined): boolean {
  return HANDOVER_TACHE_CODES.includes(String(tacheCode ?? '') as HandoverTacheCode)
}

/** 是否为归档类环节（可查看交接汇总） */
export function canReadPassOnSheet(tacheCode: string | number | null | undefined): boolean {
  return ARCHIVE_TACHE_CODES.includes(
    String(tacheCode ?? '') as (typeof ARCHIVE_TACHE_CODES)[number]
  )
}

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

/** 环节 → 交接表单 / 保存接口映射表 */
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

/** 6 张交接表单集合 */
export interface ResignExchangeForms {
  certExchangeForm: CertExchangeForm
  certFeeExchangeForm: CertFeeExchangeForm
  deptExchangeForm: DeptExchangeForm
  adminExchangeForm: AdminExchangeForm
  financeExchangeForm: FinanceExchangeForm
  hrExchangeForm: HrExchangeForm
}

/** 6 张交接表单的空值初始化 */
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

/** 交接表单完整性校验：任一字段为严格空字符串即不通过（保持契约口径） */
export function validateHandoverRes(form: object): boolean {
  for (const value of Object.values(form)) {
    if (value === '') {
      return false
    }
  }
  return true
}

/** 交接汇总分组：字段标签同时驱动 6 个交接弹窗与汇总区块，保证两处文案一致 */
export interface HandoverSummaryGroup {
  title: string
  formKey: ResignExchangeFormKey
  fields: ReadonlyArray<{ key: string; label: string }>
}

/** 6 组共 25 个交接字段 */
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

/** 交接汇总回填：把 getHandoverRes 返回值分发到 6 张交接表单（缺失字段保持 undefined） */
export function applyHandoverSummary(
  forms: ResignExchangeForms,
  summary: ResignHandoverSummary
): void {
  HANDOVER_SUMMARY_GROUPS.forEach((group) => {
    const target = forms[group.formKey]
    group.fields.forEach((field) => {
      Reflect.set(target, field.key, Reflect.get(summary, field.key))
    })
  })
}
