/**
 * 员工入职 / 员工合同签署共用纯函数：合同行模型、字段校验链、用印清单与载荷组装
 * 任务卡：docs/tasks/T-0048.md §2.2 分片 B
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 初始合同行：StaffEntryApply.vue:635-651、StaffContractSignApply.vue:372-388
 * - 增删合同行：StaffEntryApply.vue:926-938、StaffContractSignApply.vue:754-762,781-783
 * - 表单字段校验（validateForm + validateFieldVal）：StaffEntryApply.vue:478-632,1237-1249、
 *   StaffContractSignApply.vue:338-343,511-524；正则复刻旧 common/js/utils/validator.js:14,40,42
 * - 合同行校验链：StaffEntryApply.vue:1253-1294、StaffContractSignApply.vue:528-561
 * - 载荷组装 initformInfo：StaffEntryApply.vue:1334-1397、StaffContractSignApply.vue:611-667
 * - 详情映射：StaffEntryApply.vue:875-923、StaffContractSignApply.vue:566-608
 * - 动态标题 defWfTitle：StaffEntryApply.vue:820-829、StaffContractSignApply.vue:461-469
 * - 身份证反推生日/年龄：StaffEntryApply.vue:745-772,1399-1407
 * - 签章详情入口门禁：StaffContractSignApply.vue:428-432
 *
 * 说明：本文件不放任何 Vue 响应式与副作用，全部供 composable 与单测直接调用。
 */

import { HR_STAFF_CONTRACT_TYPE_OPTIONS, formatDateText, toTimeStamp } from '../../types'
import type { HrStaffContractAttach, HrStaffContractRow } from '../../types'
import type { WfBaseMsgPayload } from '@/api/flow/form-factory'
import type {
  StaffBaseExtendEntity,
  StaffContractItem,
  StaffEntrySavePayload
} from '@/api/flow/hr-staff/staff-entry'
import type {
  StaffContractSignEntity,
  StaffContractSignItem,
  StaffContractSignSavePayload
} from '@/api/flow/hr-staff/staff-contract-sign'

/** 旧 validator.js:40 手机号正则（原样复刻，含国际码分支） */
const PHONE_REGEX = /^((\+?[0-9]{1,4})|(\(\+86\)))?(13|14|15|16|17|18|19)\d{9}$/
/** 旧 validator.js:14 邮箱正则（原样复刻：无 i 标志，域名段允许任意字符） */
const EMAIL_REGEX = /^[a-z0-9]+([._\\-]*[a-z0-9])*@([a-z0-9]+[-a-z0-9]*[a-z0-9]+.){1,63}[a-z0-9]+$/
/** 旧 validator.js:42 身份证正则（原样复刻：15 位 / 18 位 / 17 位+末位 X） */
const ID_CARD_REGEX = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/

/** 校验结果（旧 onCheckForm 的 false 早退 + msg.toast 文案） */
export interface ValidateResult {
  valid: boolean
  message: string
}

/**
 * 员工入职表单字段规则表
 * 复刻旧 StaffEntryApply.vue:478-632 的 rules/ruleTexts，顺序即旧 data 插入序
 * （旧 validateForm 取 Object.values 首个失败字段，故顺序决定提示先后）
 */
const STAFF_ENTRY_FIELD_RULES: ReadonlyArray<{
  key: string
  ruleTexts: string
  format?: 'phone' | 'email' | 'idCard'
}> = [
  { key: 'staffState', ruleTexts: '入职员工状态不能为空' },
  { key: 'staffName', ruleTexts: '入职员工姓名不能为空' },
  { key: 'sex', ruleTexts: '入职员工性别不能为空' },
  { key: 'orgId', ruleTexts: '入职员工机构不能为空' },
  { key: 'superiorId', ruleTexts: '入职员工上级不能为空' },
  { key: 'postId', ruleTexts: '入职员工职务不能为空' },
  { key: 'stationId', ruleTexts: '入职员工岗位不能为空' },
  { key: 'company', ruleTexts: '入职员工所在公司不能为空' },
  { key: 'project', ruleTexts: '入职员工所在项目不能为空' },
  { key: 'jobLevel', ruleTexts: '入职员工员工职级不能为空' },
  { key: 'officeDate', ruleTexts: '入职员工入职日期不能为空' },
  { key: 'birthday', ruleTexts: '入职员工出生日期不能为空' },
  { key: 'mobile', ruleTexts: '入职员工移动电话必须有效', format: 'phone' },
  { key: 'email', ruleTexts: '入职员工个人邮箱必须有效', format: 'email' },
  { key: 'emergency', ruleTexts: '入职员工紧急联系人不能为空' },
  { key: 'emergencyPhone', ruleTexts: '入职员工紧急联系人电话必须有效', format: 'phone' },
  { key: 'province', ruleTexts: '入职员工户籍省份不能为空' },
  { key: 'county', ruleTexts: '入职员工户籍县市不能为空' },
  { key: 'idCard', ruleTexts: '入职员工身份证号必须有效', format: 'idCard' },
  { key: 'address', ruleTexts: '入职员工现居地不能为空' }
]

/** 旧 StaffContractSignApply.vue:338-343 唯一必填字段及其文案 */
export const SIGN_BY_STAFF_REQUIRED_MESSAGE = '待签署员工必选'

/**
 * 旧 validator.js:474-476 isEmpty：0 与 '0' 视为非空，null/undefined/'' 视为空
 * （jobLevel 选 0「基层员工」、sex 旧值 0「男」均依赖该口径）
 */
export function isFieldEmpty(value: unknown): boolean {
  if (value === 0 || value === '0') return false
  return value === null || value === undefined || value === ''
}

/** 格式校验（旧 _testHook.is_phone / is_email / is_idCard） */
function matchFormat(value: unknown, format: 'phone' | 'email' | 'idCard'): boolean {
  const text = String(value)
  if (format === 'phone') return PHONE_REGEX.test(text)
  if (format === 'email') return EMAIL_REGEX.test(text)
  return ID_CARD_REGEX.test(text)
}

/**
 * 员工入职表单必填/格式校验
 * 复刻旧 StaffEntryApply.vue:1241-1249：validateForm 首个失败字段，
 * 文案取 feedback || ruleTexts（格式不符时旧代码回落 ruleTexts，两条路径文案一致）
 */
export function validateStaffEntryFields(form: Record<string, unknown>): ValidateResult {
  for (const rule of STAFF_ENTRY_FIELD_RULES) {
    const value = form[rule.key]
    if (isFieldEmpty(value)) return { valid: false, message: rule.ruleTexts }
    if (rule.format && !matchFormat(value, rule.format)) {
      return { valid: false, message: rule.ruleTexts }
    }
  }
  return { valid: true, message: '' }
}

/**
 * 员工合同签署「待签署员工」必填校验
 * 复刻旧 StaffContractSignApply.vue:517-524（validateForm 仅 signByStaffId 带 rules）
 */
export function validateSignByStaffId(form: Record<string, unknown>): ValidateResult {
  if (isFieldEmpty(form.signByStaffId)) {
    return { valid: false, message: SIGN_BY_STAFF_REQUIRED_MESSAGE }
  }
  return { valid: true, message: '' }
}

/** 合同行校验选项 */
export interface ValidateContractRowsOptions {
  /**
   * 是否要求合同行非空
   * 旧 StaffEntryApply.vue:1253-1256 有「请填写员工入职所需签署合同/协议信息」一条；
   * 旧 StaffContractSignApply.vue:511-563 初始恒有一行、无此条（任务卡要求不得统一）
   */
  requireNonEmptyRows?: boolean
}

/**
 * 合同/协议行校验链
 * 复刻旧 StaffEntryApply.vue:1258-1293 / StaffContractSignApply.vue:528-561 的顺序与文案：
 * 起始时间 → 结束时间 → 合同类别 → 附件 → 逐附件签章
 */
export function validateContractRows(
  rows: HrStaffContractRow[],
  options: ValidateContractRowsOptions = {}
): ValidateResult {
  if (options.requireNonEmptyRows && rows.length <= 0) {
    return { valid: false, message: '请填写员工入职所需签署合同/协议信息' }
  }
  for (const row of rows) {
    if (isFieldEmpty(row.startDate)) {
      return { valid: false, message: '请填写合同/协议生效起始时间' }
    }
    if (isFieldEmpty(row.endDate)) {
      return { valid: false, message: '请填写合同/协议生效结束时间' }
    }
    if (isFieldEmpty(row.contractType)) {
      return { valid: false, message: '请选择所签署合同/协议类别' }
    }
    const attachs = row.attachs || []
    if (attachs.length <= 0) {
      return { valid: false, message: '请上传待签署合同/协议附件' }
    }
    for (const attach of attachs) {
      if (!attach.disableSignStatus && (!attach.sealList || attach.sealList.length <= 0)) {
        return {
          valid: false,
          message: '请选择待签署合同/协议附件所需签章，或将其设置为无需签章'
        }
      }
    }
  }
  return { valid: true, message: '' }
}

/** 新建空合同行（旧 StaffEntryApply.vue:636-650 / StaffContractSignApply.vue:373-387） */
export function createEmptyContractRow(): HrStaffContractRow {
  return { startDate: '', endDate: '', contractType: '', remark: '', attachs: [] }
}

/** 合同类别值 → 文案（旧 staffContractType 选项表，两个表单共用同一份） */
export function getContractTypeName(value: unknown): string {
  const hit = HR_STAFF_CONTRACT_TYPE_OPTIONS.find((item) => String(item.value) === String(value))
  return hit ? hit.text : ''
}

/**
 * 用印文件清单组装
 * 复刻旧 StaffEntryApply.vue:1362-1370 / StaffContractSignApply.vue:633-641：
 * 仅线上签章启用（settingEnableStatus）时组装，否则恒为 []
 */
export function buildContractFileSealList(
  attachs: HrStaffContractAttach[],
  settingEnableStatus: boolean
): Array<{ fileId?: number | string; sealIdList?: Array<number | string> }> {
  if (!settingEnableStatus) return []
  return attachs.map((attach) => ({
    fileId: attach.fileId,
    sealIdList: (attach.sealList || []).map((seal) => seal.seqId as number | string)
  }))
}

/**
 * 合同行提交载荷
 * 复刻旧 initformInfo：逐行取值后挂 staffContractAttachList 与 fileSealList，
 * startDate/endDate 再经 toTimeStamp 转毫秒时间戳（旧 :1353-1378 / :624-649）
 * 注意：StaffContractItem 与 StaffContractSignItem 结构零差异，两个表单共用本函数
 */
export function buildContractRowsPayload(
  rows: HrStaffContractRow[],
  settingEnableStatus: boolean
): StaffContractItem[] {
  return rows.map((row) => {
    const attachs = row.attachs || []
    return {
      startDate: toTimeStamp(row.startDate),
      endDate: toTimeStamp(row.endDate),
      contractType: row.contractType ?? '',
      remark: row.remark ?? '',
      staffContractAttachList: attachs,
      fileSealList: buildContractFileSealList(attachs, settingEnableStatus)
    }
  })
}

/** 详情附件行映射（旧 StaffEntryApply.vue:893-899 / StaffContractSignApply.vue:583-589 的五个字段） */
function mapDetailAttach(raw: Record<string, unknown>): HrStaffContractAttach {
  return {
    fileId: raw.fileId as number | string,
    fileName: (raw.fileName as string) ?? '',
    positioned: raw.positioned as number | string | undefined,
    sealPositionUrl: raw.sealPositionUrl as string | undefined,
    sealList: Array.isArray(raw.sealList) ? (raw.sealList as HrStaffContractAttach['sealList']) : []
  }
}

/**
 * 详情合同行映射
 * 复刻旧 StaffEntryApply.vue:888-900 / StaffContractSignApply.vue:578-590；
 * 日期统一规范化为 YYYY-MM-DD（旧代码直接把后端时间戳塞进日期组件，只读态显示裸时间戳）
 */
export function mapDetailContractRows(
  rawList: Array<Record<string, unknown>> | null | undefined
): HrStaffContractRow[] {
  return (rawList || []).map((raw) => {
    const attachs = Array.isArray(raw.staffContractAttachList) ? raw.staffContractAttachList : []
    return {
      startDate: formatDateText(raw.startDate as string | number),
      endDate: formatDateText(raw.endDate as string | number),
      contractType: (raw.contractType ?? '') as number | string,
      remark: (raw.remark as string) ?? '',
      attachs: attachs.map((attach) => mapDetailAttach(attach as Record<string, unknown>))
    }
  })
}

/**
 * 三段式详情合入表单
 * 复刻旧 StaffEntryApply.vue:903-919（wfBaseMsg + staffBaseExtend + staffEntryApplyExtend）
 * 与 StaffContractSignApply.vue:592-604（wfBaseMsg + staffContractSignApply）：
 * 仅合入表单已存在的键，未注册键（finishState/wfCode 等）自动忽略
 */
export function mergeDetailIntoForm<T extends Record<string, unknown>>(
  form: T,
  ...sources: Array<Record<string, unknown> | null | undefined>
): T {
  for (const source of sources) {
    if (!source) continue
    for (const [key, value] of Object.entries(source)) {
      if (key in form) (form as Record<string, unknown>)[key] = value
    }
  }
  return form
}

/**
 * 组装 wfBaseMsg
 * 复刻旧 StaffEntryApply.vue:1380-1387 / StaffContractSignApply.vue:651-658：
 * wfTitle 取计算后的 defWfTitle（非表单原值），其余键原样透传
 */
function buildWfBaseMsg(form: Record<string, unknown>, wfTitle: string): WfBaseMsgPayload {
  return {
    wfInstId: form.wfInstId as number | string | undefined,
    wfId: form.wfId as number | string | undefined,
    wfTitle,
    importance: form.importance as number | string | undefined,
    isHide: form.isHide as number | string | undefined,
    nextStaffId: form.nextStaffId as number | string | null | undefined
  }
}

/**
 * 员工入职保存/提交载荷
 * 复刻旧 StaffEntryApply.vue:1334-1397：
 * formInfo 逐字段取值 → 删除 applyDate → 固定 wfCode='staffEntryApply' →
 * officeDate/birthday 转毫秒时间戳；param 四键 wfBaseMsg/staffContractList/staffBaseExtend/staffEntryApplyExtend
 */
export function buildStaffEntrySavePayload(params: {
  form: Record<string, unknown>
  rows: HrStaffContractRow[]
  settingEnableStatus: boolean
  wfTitle: string
}): StaffEntrySavePayload {
  const staffBaseExtend: Record<string, unknown> = { ...params.form }
  delete staffBaseExtend.applyDate
  staffBaseExtend.wfCode = 'staffEntryApply'
  staffBaseExtend.officeDate = toTimeStamp(params.form.officeDate as string)
  staffBaseExtend.birthday = toTimeStamp(params.form.birthday as string)

  return {
    wfBaseMsg: buildWfBaseMsg(params.form, params.wfTitle),
    staffContractList: buildContractRowsPayload(params.rows, params.settingEnableStatus),
    staffBaseExtend: staffBaseExtend as StaffBaseExtendEntity,
    staffEntryApplyExtend: { wfCode: 'staffEntryApply' }
  }
}

/**
 * 员工合同签署保存/提交载荷
 * 复刻旧 StaffContractSignApply.vue:611-667：
 * 删除 applyDate → 固定 wfCode='staffContractSignApply'；
 * param 三键 wfBaseMsg/staffContractDtoList/staffContractSignApply
 * （键名是 staffContractDtoList，与入职的 staffContractList 不同，严禁统一）
 */
export function buildStaffContractSignSavePayload(params: {
  form: Record<string, unknown>
  rows: HrStaffContractRow[]
  settingEnableStatus: boolean
  wfTitle: string
}): StaffContractSignSavePayload {
  const staffContractSignApply: Record<string, unknown> = { ...params.form }
  delete staffContractSignApply.applyDate
  staffContractSignApply.wfCode = 'staffContractSignApply'

  return {
    wfBaseMsg: buildWfBaseMsg(params.form, params.wfTitle),
    staffContractDtoList: buildContractRowsPayload(
      params.rows,
      params.settingEnableStatus
    ) as unknown as StaffContractSignItem[],
    staffContractSignApply: staffContractSignApply as StaffContractSignEntity
  }
}

/**
 * 员工入职动态标题
 * 复刻旧 StaffEntryApply.vue:820-829：机构_岗位_姓名 _入职流程表_申请人：xxx；
 * 旧代码以 postList.length > 0 为门槛但未校验 find 结果，岗位不在列表时会 TypeError，
 * 此处改为以解析出的岗位名为准（正常输入路径行为一致）
 */
export function buildStaffEntryWfTitle(params: {
  orgName: string
  stationName: string
  staffName: string
  applyManName: string
}): string {
  if (params.orgName && params.stationName && params.staffName) {
    return `${params.orgName}_${params.stationName}_${params.staffName} _入职流程表_申请人：${params.applyManName}`
  }
  return `入职流程表_申请人：${params.applyManName}`
}

/**
 * 员工合同签署动态标题
 * 复刻旧 StaffContractSignApply.vue:461-469：部门_岗位_签署对象 _员工合同签署_申请人：xxx
 */
export function buildStaffContractSignWfTitle(params: {
  orgName: string
  stationName: string
  signByStaffName: string
  applyManName: string
}): string {
  if (params.orgName && params.signByStaffName) {
    return `${params.orgName}_${params.stationName}_${params.signByStaffName} _员工合同签署_申请人：${params.applyManName}`
  }
  return `员工合同签署_申请人：${params.applyManName}`
}

/**
 * 签章详情入口门禁
 * 复刻旧 StaffContractSignApply.vue:428-432 canShowSignFlow：
 * 已归档（isH）且当前登录用户为表单创建人（applyMan）
 * 表单级「查看签章详情」与附件行内「查看签章进度」均受此约束
 */
export function canShowSignFlowDetail(
  isArchived: boolean,
  currentUserId: number | string,
  applyMan: unknown
): boolean {
  if (!isArchived) return false
  const creator = String(applyMan ?? '')
  return creator !== '' && creator === String(currentUserId)
}

/** 周岁计算（旧 StaffEntryApply.vue:1399-1407 calculateAge） */
export function calculateAge(birthDate: Date): number {
  const today = new Date()
  let age = today.getFullYear() - birthDate.getFullYear()
  const monthDiff = today.getMonth() - birthDate.getMonth()
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--
  }
  return age
}

/**
 * 身份证号反推出生日期与年龄
 * 复刻旧 StaffEntryApply.vue:745-772 watch：18 位取第 7-14 位，无效日期清空
 */
export function deriveBirthInfoFromIdCard(idCard: string): {
  birthday: string
  birthdayMonth: number | string
  age: number | string
} {
  const empty = { birthday: '', birthdayMonth: '', age: '' }
  if (!idCard || idCard.length !== 18) return empty
  const birthDateStr = idCard.substring(6, 14)
  const birthDate = new Date(
    `${birthDateStr.slice(0, 4)}-${birthDateStr.slice(4, 6)}-${birthDateStr.slice(6, 8)}`
  )
  if (Number.isNaN(birthDate.getTime())) return empty
  return {
    birthday: formatDateText(birthDate),
    birthdayMonth: birthDate.getMonth() + 1,
    age: calculateAge(birthDate)
  }
}
