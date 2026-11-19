/**
 * 项目登记/详情表单共享 composable（任务卡 T-0032；T-0067 三方契约加固）
 * 对照旧前端 Edit.vue:776-1150（form 模型）、1490-1569（详情回填）、1786-1873（保存组装）
 * 与 Detail.vue:2275-2388、2813-2907 保持一致；额外修复旧 Edit 编辑态不加载/不提交
 * outputLists、materialCostLists 导致子表被覆盖的问题（见核对表 §十三 差异 #14）。
 *
 * T-0067 加固要点：
 * 1. 保存载荷逐字段真实写入（LI-115：四张子表 + 附件一个不丢），projectBase 由伪类型
 *    索引签名收敛为具名提交载荷 ProjectBaseSubmitPayload；
 * 2. 后端 Jackson2Object 全局 null -> ""（backend config/Jackson2Object.java:20-26）：
 *    数值/金额一律显式 `val !== '' && val != null` 守卫，严禁裸 Number(val) 把 "" 变 0；
 * 3. 路由参数切换经 resetProjectFormModel 全量重建（主键 ID、四张子表、附件一个不落），
 *    严禁 Object.assign(form, partialDefaults) 局部覆盖残留。
 */

import { inject, provide, type InjectionKey } from 'vue'
import { getProjectApi, saveProjectApi, updateProjectApi } from '@/api/project/core'
import type {
  ProjectAttachmentRow,
  ProjectBaseModel,
  ProjectBaseSubmitPayload,
  ProjectDetailData,
  ProjectMaterialRow,
  ProjectOutputRow,
  ProjectPersonRow,
  ProjectPriceChangeRow,
  ProjectSavePayload
} from '@/api/project/coreTypes'
import type { ProjectFormExtras, ProjectFormModel } from '../types'
import {
  composeProjectCate,
  createProjectFormModel,
  formatDateValue,
  formatMonthValue,
  getProjectStateName,
  splitProjectCate
} from './useProjectCorePure'

/**
 * 归一化后的项目详情：四张子表与附件经 toRowArray（Array.isArray 收敛）必得为数组，
 * 故此处声明为必得属性（ProjectDetailData 的五个子表字段在后端可为 null/""，声明为可选）。
 */
export interface ProjectDetailNormalized {
  projectBase: ProjectBaseModel
  projectManagePersons: ProjectPersonRow[]
  projectPriceChanges: ProjectPriceChangeRow[]
  outputLists: ProjectOutputRow[]
  materialCostLists: ProjectMaterialRow[]
  atts: ProjectAttachmentRow[]
}

/** 表单上下文注入键 */
const PROJECT_FORM_KEY: InjectionKey<ProjectFormModel> = Symbol('projectCoreForm')

/** 在页面顶层提供表单上下文 */
export function provideProjectFormContext(form: ProjectFormModel): void {
  provide(PROJECT_FORM_KEY, form)
}

/** 在字段子组件获取表单上下文 */
export function useProjectFormContext(): ProjectFormModel {
  const form = inject(PROJECT_FORM_KEY)
  if (!form)
    throw new Error('useProjectFormContext 必须在 ProjectEditView/ProjectDetailView 内使用')
  return form
}

/** 创建空白表单模型 */
export function createEmptyProjectForm(): ProjectFormModel {
  return createProjectFormModel()
}

/**
 * 全量重建表单模型（主键 ID、四张子表、附件一个不落）
 * createProjectFormModel() 返回全部字段的完整默认值，逐键覆盖即全量重置；
 * 相较 Object.assign(form, partialDefaults) 不存在遗漏键，路由参数切换不残留上一条记录。
 */
export function resetProjectFormModel(form: ProjectFormModel): void {
  const fresh = createProjectFormModel()
  const keys = Object.keys(fresh) as Array<keyof ProjectFormModel>
  keys.forEach((key) => {
    form[key] = fresh[key]
  })
}

/**
 * projectBase → 表单模型的回填字段清单（旧 Edit.vue:1495-1499 的 hasOwnProperty 覆盖范围）
 * 与 buildProjectSavePayload 的提交字段保持一致，读取即写入、无静默丢弃；
 * 标注取 keyof ProjectBaseModel & keyof ProjectBaseSubmitPayload（双方真实公共键），
 * 既不依赖 ProjectFormModel 索引签名有无，也保证 projectBase[field] 索引不越界（TS7053）；
 * 不含 projectStateName（按工程状态派生，仅提交侧写入）与 closeDate / partnerPrincipal /
 * operation（旧立项表单无这 3 个键，见 buildProjectSavePayload 注释）。
 */
const BASE_TO_FORM_FIELDS: Array<keyof ProjectBaseModel & keyof ProjectBaseSubmitPayload> = [
  'projectId',
  'projectName',
  'isProvince',
  'province',
  'city',
  'provinceName',
  'cityName',
  'bidDate',
  'bidPrice',
  'period',
  'finalPrice',
  'qualityRequire',
  'qualityRequireName',
  'projectCate',
  'projectCateName',
  'manager',
  'leaderManager',
  'engineer',
  'changeManager',
  'changeLeaderManager',
  'changeEngineer',
  'openDate',
  'finishDate',
  'projectState',
  'developer',
  'signDate',
  'projectContents',
  'address',
  'contractChange',
  'importantClause',
  'contractor',
  'contractorPhone',
  'contractSignDate',
  'contractPrice',
  'contractPeriod',
  'humanContractNum',
  'humanContractChangeNum',
  'humanContractRemark',
  'machineContractNum',
  'machineContractChangeNum',
  'machineContractRemark',
  'materialsContractNum',
  'materialsContractChangeNum',
  'materialsContractRemark',
  'otherContractNum',
  'otherContractChangeNum',
  'otherContractRemark',
  'manageRate',
  'manageFee',
  'feeAgreement',
  'qualiManageRate',
  'qualiManageFee',
  'externalFee',
  'paidFee',
  'otherInfo',
  'bidBond',
  'performanceDeposit',
  'wageDeposit',
  'rightsDeposit',
  'bankGuarantee',
  'projectSeal',
  'accountStatement',
  'cyberBank',
  'projectRemark'
]

/** 后端数值/金额经 Jackson2Object 可能为 ""，显式非空守卫后再转字符串，严禁把 "" 当 0 */
function readBaseValue(base: ProjectBaseModel, field: keyof ProjectBaseModel): string {
  const value = base[field]
  return value === '' || value == null ? '' : String(value)
}

/** 将后端 projectBase 回填到表单模型，返回其他项目类别状态 */
export function applyProjectBase(
  form: ProjectFormModel,
  base: ProjectBaseModel
): { otherProjectCate: string; isOtherProject: boolean } {
  BASE_TO_FORM_FIELDS.forEach((field) => {
    form[field] = readBaseValue(base, field)
  })
  const cate = splitProjectCate(base.projectCate)
  if (cate.isOther) {
    form.projectCate = cate.base
    form.projectCateName = '其他类别'
  }
  form.projectStateName = getProjectStateName(base.projectState)
  return { otherProjectCate: cate.other, isOtherProject: cate.isOther }
}

/** 空详情骨架：后端 Result.success() 空 data 会被 Jackson 序列化为 ""，降级不崩溃 */
function createEmptyDetailData(): ProjectDetailNormalized {
  return {
    projectBase: {},
    projectManagePersons: [],
    projectPriceChanges: [],
    outputLists: [],
    materialCostLists: [],
    atts: []
  }
}

/** 子表数组防空串/非数组（Jackson null -> "" 陷阱），统一归一为数组 */
function toRowArray<T>(rows: T[] | undefined): T[] {
  return Array.isArray(rows) ? rows : []
}

/** 归一化子表日期字段（旧 Edit.vue:1518-1546、Detail.vue:2306-2331） */
export function normalizeProjectSubTables(data: ProjectDetailData): ProjectDetailNormalized {
  const source = typeof data === 'object' && data !== null ? data : createEmptyDetailData()
  const base =
    typeof source.projectBase === 'object' && source.projectBase !== null ? source.projectBase : {}
  const persons = toRowArray(source.projectManagePersons).map((item) => ({
    ...item,
    inTime: formatDateValue(item.inTime),
    outTime: formatDateValue(item.outTime)
  }))
  const priceChanges = toRowArray(source.projectPriceChanges).map((item) => ({
    ...item,
    changeTime: formatDateValue(item.changeTime)
  }))
  const outputs = toRowArray(source.outputLists).map((item) => ({
    ...item,
    outputMonth: formatMonthValue(item.outputMonth)
  }))
  return {
    projectBase: base,
    projectManagePersons: persons,
    projectPriceChanges: priceChanges,
    outputLists: outputs,
    materialCostLists: toRowArray(source.materialCostLists),
    atts: toRowArray(source.atts)
  }
}

/** 按项目 ID 加载详情（含子表） */
export async function loadProjectDetailData(
  projectId: number | string
): Promise<ProjectDetailNormalized> {
  const data = await getProjectApi(projectId)
  return normalizeProjectSubTables(data)
}

/**
 * 组装保存/修改载荷（旧 Edit.vue:1801-1861、Detail.vue:2828-2895）
 * projectBase 逐字段真实写入，与旧 Edit.vue:1802-1805「仅提交 form 已有键」字节级一致；
 * 显式排除 closeDate / partnerPrincipal / operation：旧立项表单无这 3 个键，其中
 * partnerPrincipal（StmProjectBase.java:448 合作方负责人）由子项基本信息页
 * updateProjectFormInfoApi 维护，若随立项提交空串，会被
 * StmProjectBaseServiceImpl.java:237 updateByPrimaryKeySelective（tk.mybatis 动态 SQL，
 * 非 null 即更新）覆盖为空，故不随立项保存提交。
 */
export function buildProjectSavePayload(
  form: ProjectFormModel,
  extras: ProjectFormExtras
): ProjectSavePayload {
  const projectBase: ProjectBaseSubmitPayload = {}
  BASE_TO_FORM_FIELDS.forEach((field) => {
    projectBase[field] = form[field]
  })
  projectBase.projectStateName = form.projectStateName
  if (extras.isOtherProject) {
    projectBase.projectCate = composeProjectCate(form.projectCate, extras.otherProjectCate)
    projectBase.projectCateName = extras.otherProjectCate
  }
  return {
    projectBase,
    projectManagePersons: extras.projectManagePersons.map((item) => ({ ...item })),
    projectPriceChanges: extras.projectPriceChanges.map((item) => ({ ...item })),
    outputLists: extras.outputLists.map((item) => ({ ...item })),
    materialCostLists: extras.materialCostLists.map((item) => ({ ...item })),
    atts: extras.atts.map((item) => ({ ...item }))
  }
}

/** 保存项目（新增/修改分流，旧 Edit.vue:1862-1872） */
export async function saveProjectData(
  payload: ProjectSavePayload,
  isEdit: boolean
): Promise<unknown> {
  if (isEdit) return updateProjectApi(payload)
  return saveProjectApi(payload)
}
