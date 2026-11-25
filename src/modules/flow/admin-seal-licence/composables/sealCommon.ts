/**
 * 公章 / 项目章 / 合同用章备案三流程共享纯函数（任务卡 T-0049）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - UseCachetApply.vue（三分支 wfTitle 拼接、wfId 分支常量、详情回填与载荷构造）
 * - ProjectSealUse.vue / ContractCachetApply.vue（详情回填、载荷构造与万元提示联动）
 * - 校验引擎已拆分至 sealCommonValidation.ts 并由本文件统一再导出
 */

import { ensureArray } from '@/core/utils/safeArray'
import { formatDateDisplay } from '../utils/date'
import { isProjectSealBranch, type SealUseWfBranch } from './sealCommonValidation'
import type { PccRecordFormData, SealUseFormData, UploadedFileItem } from '../types'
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
/* 一、流程标题拼接（旧 ok / flow_remarkTitle 计算） */
/* ------------------------------------------------------------------ */

/** 公章使用申请标题入参 */
export interface SealUseWfTitleInput {
  branch: SealUseWfBranch
  userName: string
  projectName?: string
  useDesc?: string
}

/**
 * 公章使用申请流程标题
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
 * 项目章使用申请流程标题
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
 * 合同用章备案流程标题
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
/* 三、保存 / 提交载荷构造（旧 initformInfo 逐字对齐） */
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
/* 四、详情回填（旧 getDetail：仅回填表单已声明的键） */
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
 * 合同用章备案详情回填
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

export {
  SEAL_USE_WF_BRANCH_IDS,
  type SealUseWfBranch,
  resolveSealUseWfBranch,
  isProjectSealBranch,
  validateUseCachetFormRules,
  validateProjectSealUseFormRules,
  validateContractCachetFormRules,
  validateSealDescsNonEmpty,
  validateUseCachetForSubmit,
  validateProjectSealUseForSubmit,
  validateContractCachetForSubmit,
  shouldShowProjectPriceTip
} from './sealCommonValidation'
