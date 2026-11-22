/**
 * 公章 / 项目章 / 合同用章备案三流程共享纯函数（任务卡 T-0049 · Subagent B 分片）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - UseCachetApply.vue:338-360（ok 计算：三分支 wfTitle 拼接与项目字段清理）
 * - UseCachetApply.vue:400-411（wfId 三分支常量与 formTitle 判定）
 * - UseCachetApply.vue:474-497 / ProjectSealUse.vue:455-478 / ContractCachetApply.vue:493-515（详情回填）
 * - UseCachetApply.vue:572-611 / ProjectSealUse.vue:552-577 / ContractCachetApply.vue:589-612（载荷构造）
 * - ContractCachetApply.vue:361-377（projectPrice 万元提示与 isProject 联动 watch）
 * - 旧 common/js/utils/validator.js:48-100,357-412,478-507（required / is_positive / validateForm）
 */

import { ensureArray } from '@/core/utils/safeArray'
import { formatDateDisplay } from '../utils/date'
import type {
  AdminSealLicenceValidationResult,
  PccRecordFormData,
  SealUseFormData,
  UploadedFileItem
} from '../types'
import type {
  PccRecordAttachItem,
  PccRecordDetail,
  PccRecordEntity,
  PccRecordFileSealItem,
  PccRecordSavePayload,
  PccRecordSealInfoItem,
  SealUseDetail,
  SealUseEntity,
  SealUseSavePayload,
  WfBaseMsgPayload
} from '@/api/flow/admin-seal-licence'

/** 创建公章使用申请初始表单模型 */
export function createInitialUseCachetForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): SealUseFormData {
  return {
    wfTitle: '',
    importance: '1',
    isHide: '0',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    sealDescs: [],
    useDesc: '',
    isProject: '',
    isSelfSupportingProject: '',
    isProjectName: '',
    bidId: '',
    projectName: '',
    projectCode: '',
    practiceSeal: '',
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/** 创建项目章使用申请初始表单模型 */
export function createInitialProjectSealUseForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): SealUseFormData {
  return {
    wfCode: 'projectSealUse',
    wfTitle: '',
    importance: '1',
    applyManName: '',
    applyMan: '',
    applyDate: '',
    orgName: '',
    sealDescs: [5],
    useDesc: '',
    isProject: '1',
    isProjectName: '',
    bidId: '',
    projectName: '',
    projectCode: '',
    practiceSeal: '',
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/** 创建合同用章备案初始表单模型 */
export function createInitialContractCachetForm(
  wfInstId: string | number = '',
  wfId: string | number = ''
): PccRecordFormData {
  return {
    wfTitle: '',
    importance: '1',
    isProject: '1',
    isProjectName: '',
    projectPrice: '',
    contractNum: '',
    projectDesc: '',
    recReason: '',
    contractor: '',
    signatory: '',
    recDate: '',
    projectId: '',
    projectName: '',
    entName: '',
    recMan: '',
    wfInstId,
    wfId,
    nextStaffId: ''
  }
}

/* ------------------------------------------------------------------ */
/* 一、公章使用申请 wfId 三分支（旧 UseCachetApply.vue:400-411）        */
/* ------------------------------------------------------------------ */

/** 三类分支 wfId 常量（旧模板以 $route.query.wfId 数字比较） */
export const SEAL_USE_WF_BRANCH_IDS = {
  cooperativeProject: 1350333969973248,
  selfSupportingProject: 1350333969989632,
  contractSeal: 1495344283353088
} as const

/** wfId 解析出的流程分支（general 为兜底的普通公章使用） */
export type SealUseWfBranch =
  'cooperativeProject' | 'selfSupportingProject' | 'contractSeal' | 'general'

/** 依据 wfId 解析分支（数字比较，兼容路由字符串入参） */
export function resolveSealUseWfBranch(wfId: unknown): SealUseWfBranch {
  const id = Number(wfId)
  if (id === SEAL_USE_WF_BRANCH_IDS.cooperativeProject) return 'cooperativeProject'
  if (id === SEAL_USE_WF_BRANCH_IDS.selfSupportingProject) return 'selfSupportingProject'
  if (id === SEAL_USE_WF_BRANCH_IDS.contractSeal) return 'contractSeal'
  return 'general'
}

/** 是否项目类分支（合作 / 自营）：控制关联项目区渲染与 isProject 置位 */
export function isProjectSealBranch(branch: SealUseWfBranch): boolean {
  return branch === 'cooperativeProject' || branch === 'selfSupportingProject'
}

/* ------------------------------------------------------------------ */
/* 二、流程标题拼接（旧 ok / flow_remarkTitle 计算）                    */
/* ------------------------------------------------------------------ */

/** 公章使用申请标题入参 */
export interface SealUseWfTitleInput {
  branch: SealUseWfBranch
  userName: string
  projectName?: string
  useDesc?: string
}

/**
 * 公章使用申请流程标题（旧 UseCachetApply.vue:340-358）
 * 合作 → `${userName}_${projectName}_合作项目公章使用申请`
 * 自营 → `${userName}_${projectName}_自营项目公章使用申请`
 * 合同用章 → `${userName}_${useDesc}_合同用章申请`
 * 其他 → `${userName}_${useDesc}_公章使用申请`
 */
export function buildUseCachetWfTitle(input: SealUseWfTitleInput): string {
  const userName = input.userName || ''
  const projectName = input.projectName || ''
  const useDesc = input.useDesc || ''
  switch (input.branch) {
    case 'cooperativeProject':
      return `${userName}_${projectName}_合作项目公章使用申请`
    case 'selfSupportingProject':
      return `${userName}_${projectName}_自营项目公章使用申请`
    case 'contractSeal':
      return `${userName}_${useDesc}_合同用章申请`
    default:
      return `${userName}_${useDesc}_公章使用申请`
  }
}

/**
 * 项目章使用申请流程标题（旧 ProjectSealUse.vue:348-357）
 * isProject==1 → `${userName}_${projectName}_项目章使用申请`
 * 否则 → `${userName}_${useDesc}_项目章使用申请`
 */
export function buildProjectSealUseWfTitle(input: {
  userName: string
  isProject?: string | number
  projectName?: string
  useDesc?: string
}): string {
  const userName = input.userName || ''
  return String(input.isProject) === '1'
    ? `${userName}_${input.projectName || ''}_项目章使用申请`
    : `${userName}_${input.useDesc || ''}_项目章使用申请`
}

/** 合同用章备案范本后缀（旧 ContractCachetApply.vue:392-394，query.branch==1 非合同范本） */
export function buildContractCachetRemarkTitle(branch: unknown): string {
  return String(branch) === '1' ? '(非合同范本)' : '(合同范本)'
}

/**
 * 合同用章备案流程标题（旧 ContractCachetApply.vue:389）
 * `${userName}_${projectName}_工程项目合同用章申报审批备案${remarkTitle}_合同签约方:${signatory}`
 */
export function buildContractCachetWfTitle(input: {
  userName: string
  projectName?: string
  signatory?: string
  remarkTitle: string
}): string {
  const userName = input.userName || ''
  const projectName = input.projectName || ''
  const signatory = input.signatory || ''
  return `${userName}_${projectName}_工程项目合同用章申报审批备案${input.remarkTitle}_合同签约方:${signatory}`
}

/** 合同用章备案页面大标题（旧 ContractCachetApply.vue:33-34：企业名 + 表名） */
export function buildContractCachetFormTitle(
  entName: string | undefined,
  remarkTitle: string
): string {
  return `${entName ?? ''}\n工程项目合同用章申报审批备案表${remarkTitle}`
}

/* ------------------------------------------------------------------ */
/* 三、保存 / 提交载荷构造（旧 initformInfo 逐字对齐）                   */
/* ------------------------------------------------------------------ */

/** 公章使用载荷构造选项 */
export interface BuildSealUsePayloadOptions {
  /** 表单内置流程编码：公章使用 'sealUse' / 项目章使用 'projectSealUse' */
  wfCode: string
  /** 公章使用的 wfId 分支（项目章使用不按分支置位，传 undefined） */
  branch?: SealUseWfBranch
  /** wfBaseMsg 是否携带 isHide（公章使用携带，项目章使用不携带） */
  withIsHideInWfBaseMsg?: boolean
}

/**
 * 组装 /busi/sealuse/{save,submit} 载荷（旧 UseCachetApply.vue:572-611、ProjectSealUse.vue:552-577）
 * - sealUse：表单值整体平铺，删除 applyManName / applyDate，wfCode 按表单内置
 * - wfBaseMsg：{ wfInstId, wfId, wfTitle, importance, [isHide], nextStaffId }
 * - 顶层同步 fileInfos 与 sealDescs
 */
export function buildSealUsePayload(
  form: SealUseFormData,
  attachs: UploadedFileItem[],
  options: BuildSealUsePayloadOptions
): SealUseSavePayload {
  const copy: Partial<SealUseFormData> = { ...form }
  delete copy.applyManName
  delete copy.applyDate
  const sealUse: SealUseEntity = {
    ...copy,
    wfCode: options.wfCode
  }

  // 旧 UseCachetApply.vue:583-593：按分支置位 isProject / isSelfSupportingProject
  if (options.branch) {
    sealUse.isProject = isProjectSealBranch(options.branch) ? 1 : 0
    sealUse.isSelfSupportingProject = options.branch === 'selfSupportingProject' ? 1 : 0
  }

  const wfBaseMsg: WfBaseMsgPayload = {
    wfInstId: sealUse.wfInstId,
    wfId: sealUse.wfId,
    wfTitle: sealUse.wfTitle,
    importance: sealUse.importance,
    ...(options.withIsHideInWfBaseMsg ? { isHide: sealUse.isHide } : {}),
    nextStaffId: sealUse.nextStaffId
  }

  return {
    sealUse,
    wfBaseMsg,
    fileInfos: attachs,
    sealDescs: sealUse.sealDescs || []
  }
}

/**
 * 组装 /busi/pccrecord/{save,submit} 载荷（LI-081：对齐旧 ContractCachetApplyNew.vue:1351-1366 与后端 StmPccRecordServiceImpl.java:106,148-172,211-228）
 * - pccRecord：表单值整体平铺，删除 recDate（保留 isProjectName 等展示字段）
 * - wfBaseMsg：{ wfInstId, wfId, wfTitle, importance, nextStaffId }（不含 isHide）
 * - fileSealList：从附件原样还原已绑定的电子印章列表，无附件/无章时恒传 []（避免后端 fileSealList.isEmpty() NPE 与更新清空已有签章）
 */
export function buildPccRecordPayload(
  form: PccRecordFormData,
  attachs: PccRecordAttachItem[]
): PccRecordSavePayload {
  const entity: PccRecordEntity = { ...form }
  delete (entity as Partial<PccRecordFormData>).recDate

  const wfBaseMsg: WfBaseMsgPayload = {
    wfInstId: entity.wfInstId,
    wfId: entity.wfId,
    wfTitle: entity.wfTitle,
    importance: entity.importance,
    nextStaffId: entity.nextStaffId
  }

  const safeAttachs = ensureArray<PccRecordAttachItem>(attachs)
  const fileSealList: PccRecordFileSealItem[] = safeAttachs
    .map((attach) => {
      const fileId = attach.fileId
      const sealIdList = ensureArray<PccRecordSealInfoItem>(attach.sealList)
        .map((seal) => seal?.seqId)
        .filter((id): id is number | string => id !== undefined && id !== null && id !== '')
      return fileId !== undefined && fileId !== null && fileId !== '' && sealIdList.length > 0
        ? { fileId, sealIdList }
        : null
    })
    .filter((item): item is PccRecordFileSealItem => item !== null)

  return { pccRecord: entity, wfBaseMsg, fileInfos: safeAttachs, fileSealList }
}

/* ------------------------------------------------------------------ */
/* 四、详情回填（旧 getDetail：仅回填表单已声明的键）                    */
/* ------------------------------------------------------------------ */

/** 是否与项目关联展示串（旧 UseCachetApply.vue:492、ProjectSealUse.vue:473） */
export function buildIsProjectName(isProject: unknown): string {
  return String(isProject) === '1' ? '是' : '否'
}

/** 仅回填目标对象已声明的键 */
function mergeDeclaredFields<T extends object>(target: T, source: object | undefined | null): void {
  if (!source) return
  for (const key of Object.keys(source) as Array<keyof T & keyof typeof source>) {
    if (Object.prototype.hasOwnProperty.call(target, key)) {
      target[key] = source[key] as T[keyof T & keyof typeof source]
    }
  }
}

/**
 * 公章使用详情回填（旧 UseCachetApply.vue:474-497、ProjectSealUse.vue:455-478）
 * 先铺 wfBaseMsg 再铺 sealUse（同名字段后者覆盖），附件取 fileInfos，
 * sealDescs 取顶层数组，applyDate 格式化为 'YYYY-MM-DD'
 */
export function applySealUseDetail(form: SealUseFormData, detail: SealUseDetail): void {
  mergeDeclaredFields(form, detail?.wfBaseMsg)
  mergeDeclaredFields(form, detail?.sealUse)
  if (form.isHide !== undefined && form.isHide !== null && form.isHide !== '') {
    form.isHide = String(form.isHide)
  }
  if (form.isProject !== undefined && form.isProject !== null && form.isProject !== '') {
    form.isProject = String(form.isProject)
  }
  form.sealDescs = detail?.sealDescs || []
  form.isProjectName = buildIsProjectName(form.isProject)
  form.applyDate = formatDateDisplay(form.applyDate)
}

/**
 * 合同用章备案详情回填（旧 ContractCachetApply.vue:493-515）
 * recDate 取 pccRecord.recDate 格式化后只读展示，提交体删除该字段
 */
export function applyPccRecordDetail(form: PccRecordFormData, detail: PccRecordDetail): void {
  const pccRecord = detail?.pccRecord || {}
  mergeDeclaredFields(form, detail?.wfBaseMsg)
  mergeDeclaredFields(form, pccRecord)
  if (form.isProject !== undefined && form.isProject !== null && form.isProject !== '') {
    form.isProject = String(form.isProject)
  }
  form.isProjectName = buildIsProjectName(form.isProject)
  form.recDate = formatDateDisplay(pccRecord.recDate)
}

/* ------------------------------------------------------------------ */
/* 五、旧 validator 规则引擎（required / is_positive）                   */
/* ------------------------------------------------------------------ */

/** 旧 validator.js:54 的 is_positive 正则 */
const LEGACY_POSITIVE_REGEX = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/

/** 旧 validator.js:474-476 isEmpty（0 不算空） */
function isLegacyEmptyValue(value: unknown): boolean {
  return value !== 0 && (value === null || value === undefined || value === '')
}

/** 旧 validator.js:84-86 is_positive：正则通过，或与 0 宽松相等 */
function isLegacyPositiveValue(value: unknown): boolean {
  if (LEGACY_POSITIVE_REGEX.test(String(value))) return true
  return !isLegacyEmptyValue(value) && Number(value) === 0
}

/** 字段规则声明（rules / ruleTexts 与旧表单 data 逐字一致） */
interface LegacyFieldRule<K extends string = string> {
  key: K
  rules: string
  ruleTexts?: string
}

/** 解析带参数规则，如 max_length(30) → ['max_length', '30']（旧 validator.js:2,242） */
function parseRuleToken(rule: string): [string, string | null] {
  const matched = /^(.+?)\((.+)\)$/.exec(rule)
  return matched ? [matched[1], matched[2]] : [rule, null]
}

/** 单规则求值（对齐旧 _testHook 对应分支） */
function applyLegacyRule(method: string, param: string | null, value: unknown): boolean {
  switch (method) {
    case 'required':
      return !isLegacyEmptyValue(value)
    case 'is_positive':
      return isLegacyPositiveValue(value)
    case 'max_length':
      return String(value).length <= Number(param)
    default:
      // 旧代码对未知规则同样放行
      return true
  }
}

/**
 * 按字段顺序执行规则校验，返回首个失败文案（旧 validateForm:486-504 语义）
 * 无 ruleTexts 的字段（isProject / bidId）沿用旧兜底文案「信息有误，请检查。」
 */
function runLegacyFieldRules<T extends object>(
  rules: Array<LegacyFieldRule<keyof T & string>>,
  model: T
): AdminSealLicenceValidationResult {
  for (const rule of rules) {
    const value = model[rule.key]
    const tokens = rule.rules.split('|')
    const texts = (rule.ruleTexts || '').split('|')
    for (let index = 0; index < tokens.length; index += 1) {
      const [method, param] = parseRuleToken(tokens[index])
      if (!applyLegacyRule(method, param, value)) {
        return { valid: false, message: texts[index] || '信息有误，请检查。' }
      }
    }
  }
  return { valid: true }
}

/**
 * 公章使用申请 rules 校验（旧 UseCachetApply.vue:237-312）
 * wfTitle 必填、useDesc 必填；合作 / 自营分支 bidId 由 ok 计算动态挂 required
 */
export function validateUseCachetFormRules(
  form: SealUseFormData,
  branch: SealUseWfBranch
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof SealUseFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'useDesc', rules: 'required', ruleTexts: '用途说明不能为空' }
  ]
  if (isProjectSealBranch(branch)) {
    rules.push({ key: 'bidId', rules: 'required' })
  }
  return runLegacyFieldRules(rules, form)
}

/**
 * 项目章使用申请 rules 校验（旧 ProjectSealUse.vue:251-321）
 * wfTitle / useDesc / isProject 必填；isProject==1 时 bidId 动态挂 required
 */
export function validateProjectSealUseFormRules(
  form: SealUseFormData
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof SealUseFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'useDesc', rules: 'required', ruleTexts: '用途说明不能为空' },
    { key: 'isProject', rules: 'required' }
  ]
  if (String(form.isProject) === '1') {
    rules.push({ key: 'bidId', rules: 'required' })
  }
  return runLegacyFieldRules(rules, form)
}

/**
 * 合同用章备案 rules 校验（旧 ContractCachetApply.vue:255-347）
 * wfTitle / isProject / contractor / signatory 必填，projectPrice 走 is_positive
 */
export function validateContractCachetFormRules(
  form: PccRecordFormData
): AdminSealLicenceValidationResult {
  const rules: Array<LegacyFieldRule<keyof PccRecordFormData & string>> = [
    { key: 'wfTitle', rules: 'required', ruleTexts: '标题不能为空' },
    { key: 'isProject', rules: 'required' },
    { key: 'projectPrice', rules: 'is_positive', ruleTexts: '合同价格必须为有效数字' },
    { key: 'contractor', rules: 'required', ruleTexts: '项目承包人不能为空' },
    { key: 'signatory', rules: 'required', ruleTexts: '合同签约人不能为空' }
  ]
  return runLegacyFieldRules(rules, form)
}

/* ------------------------------------------------------------------ */
/* 六、提交前业务校验（旧 onSubmit：保存不校验，旧校验整段注释）          */
/* ------------------------------------------------------------------ */

/** 公章名称多选非空校验（旧 UseCachetApply.vue:621-624、ProjectSealUse.vue:587-590） */
export function validateSealDescsNonEmpty(sealDescs: unknown): AdminSealLicenceValidationResult {
  const list = Array.isArray(sealDescs) ? sealDescs : []
  return list.length > 0 ? { valid: true } : { valid: false, message: '请选择公章名称！' }
}

/**
 * 公章使用提交校验（旧 UseCachetApply.vue:615-632）
 * 顺序：合作 / 自营分支项目必选 → 公章名称非空 → rules 校验
 */
export function validateUseCachetForSubmit(
  form: SealUseFormData,
  branch: SealUseWfBranch
): AdminSealLicenceValidationResult {
  if (isProjectSealBranch(branch) && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  const sealDescsRes = validateSealDescsNonEmpty(form.sealDescs)
  if (!sealDescsRes.valid) return sealDescsRes
  return validateUseCachetFormRules(form, branch)
}

/**
 * 项目章使用提交校验（旧 ProjectSealUse.vue:579-598）
 * 顺序：isProject==1 项目必选 → 公章名称非空 → rules 校验
 */
export function validateProjectSealUseForSubmit(
  form: SealUseFormData
): AdminSealLicenceValidationResult {
  if (String(form.isProject) === '1' && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  const sealDescsRes = validateSealDescsNonEmpty(form.sealDescs)
  if (!sealDescsRes.valid) return sealDescsRes
  return validateProjectSealUseFormRules(form)
}

/**
 * 合同用章备案提交校验（旧 ContractCachetApply.vue:614-629）
 * 顺序与另两流程相反：先 rules 校验，再 isProject==1 项目必选
 */
export function validateContractCachetForSubmit(
  form: PccRecordFormData
): AdminSealLicenceValidationResult {
  const rulesRes = validateContractCachetFormRules(form)
  if (!rulesRes.valid) return rulesRes
  if (String(form.isProject) === '1' && !form.projectName) {
    return { valid: false, message: '请选择项目！' }
  }
  return { valid: true }
}

/* ------------------------------------------------------------------ */
/* 七、合同用章备案交互辅助（旧 ContractCachetApply.vue:361-377）        */
/* ------------------------------------------------------------------ */

/**
 * 是否弹「金额单位为万元」一次性提示（旧 watch form.projectPrice.value）
 * 条件：非空 && Number(value) >= 10000 && 编辑态（一次性由调用方 hasShow 标志控制）
 */
export function shouldShowProjectPriceTip(projectPrice: unknown, isFormEdit: boolean): boolean {
  if (!isFormEdit) return false
  if (isLegacyEmptyValue(projectPrice)) return false
  const num = Number(projectPrice)
  return Number.isFinite(num) && num >= 10000
}
