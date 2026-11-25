/**
 * 离职申请（/flow/resignApply）纯函数与校验链
 * 交接/归档环节常量与 25 字段汇总表已抽离至 resignHandoverMeta.ts 并在此统一再导出。
 * 本文件只放纯函数与数据表，不发请求，便于单测（AGENTS.md §6 / D18）。
 */

import type {
  ResignApplyEntity,
  ResignApplySavePayload,
  ResignLicenceItem
} from '@/api/flow/hr-staff'
import type { UploadedFileItem } from '@/api/file'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import { toTimeStamp, type HrStaffLicenceRow } from '../types'

export * from './resignHandoverMeta'

/** 离职申请表单主体 */
export type ResignFormModel = {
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
}

/** 新建态默认值：importance '1' / isHide '0' / dimissionTypeName '辞职' */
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

/** 默认流程标题：部门_岗位_姓名_离职申请 */
export function buildResignDefWfTitle(
  form: Pick<ResignFormModel, 'orgName' | 'stationName' | 'applyManName'>
): string {
  return `${form.orgName ?? ''}_${form.stationName ?? ''}_${form.applyManName ?? ''}_离职申请`
}

/** haveCertificate → 展示名（1 是 / 其余 否） */
export function mapHaveCertificateName(value: unknown): string {
  return String(value ?? '') === '1' ? '是' : '否'
}

/** 是否需要展示「其它」离职类型填写框 */
export function isOtherDimissionType(value: unknown): boolean {
  const text = String(value ?? '')
  return text !== '辞职' && text !== '合同期满'
}

/** 表单必填字段与文案（按校验顺序排列） */
const RESIGN_REQUIRED_FIELDS: ReadonlyArray<{ key: keyof ResignFormModel; ruleText: string }> = [
  { key: 'hireDate', ruleText: '入职时间不能为空' },
  { key: 'expectedDepartureTime', ruleText: '预计离职时间不能为空' },
  { key: 'haveCertificate', ruleText: '请选择是否有证书在公司注册' },
  { key: 'cause', ruleText: '离职原因不能为空' }
]

/** 严格不 trim 判空（对齐旧 validator.js required 语义：0 与纯空格串不视为空） */
function isEmptyValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/** 表单必填校验：返回首个未通过字段的提示文案，全部通过返回 null */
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
 * 提交前校验 5 步链：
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
 * 保存前校验 3 步链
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
 * 组装离职申请保存 / 提交载荷
 * - resignApply 逐字段取值，删除 applyDate，wfCode 固定 'resignApply'；
 * - hireDate / expectedDepartureTime 经 toTimeStamp 转毫秒时间戳；
 * - licences 为 [{ licenceId, expiration }]，expiration 为毫秒时间戳；
 * - resignApply.attachId 取自附件 fileId；
 * - wfBaseMsg.wfTitle 取默认标题 defWfTitle。
 */
export function buildResignSavePayload(input: {
  form: ResignFormModel
  licences: HrStaffLicenceRow[]
  attach: UploadedFileItem | null | undefined
}): ResignApplySavePayload {
  const { form, licences, attach } = input

  const formInfo: ResignApplyEntity = {}
  for (const [key, value] of Object.entries(form)) {
    if (key === 'applyDate') continue
    Reflect.set(formInfo, key, value)
  }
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
    resignApply: formInfo,
    wfBaseMsg,
    licences: licenceItems
  }
}

/**
 * 证照选择弹窗回选合并：
 * 选中数大于已有证照数时按 licenceId 去重合并；否则以选中列表整体替换（取消勾选移除证照）。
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
