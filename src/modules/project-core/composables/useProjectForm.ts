/**
 * 项目登记/详情表单共享 composable（任务卡 T-0032）
 * 对照旧前端 Edit.vue:776-1150（form 模型）、1490-1569（详情回填）、1786-1873（保存组装）
 * 与 Detail.vue:2275-2388、2813-2907 保持一致；额外修复旧 Edit 编辑态不加载/不提交
 * outputLists、materialCostLists 导致子表被覆盖的问题（见核对表 §十三 差异 #14）。
 */

import { inject, provide, type InjectionKey } from 'vue'
import { getProjectApi, saveProjectApi, updateProjectApi } from '@/api/project/core'
import type {
  ProjectAttachmentRow,
  ProjectBaseModel,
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

/** 将后端 projectBase 回填到表单模型，返回其他项目类别状态 */
export function applyProjectBase(
  form: ProjectFormModel,
  base: ProjectBaseModel
): { otherProjectCate: string; isOtherProject: boolean } {
  const formRecord = form as Record<string, string>
  Object.entries(base).forEach(([key, value]) => {
    if (key in formRecord) {
      formRecord[key] = value === null || value === undefined ? '' : String(value)
    }
  })
  const cate = splitProjectCate(base.projectCate)
  if (cate.isOther) {
    form.projectCate = cate.base
    form.projectCateName = '其他类别'
  }
  form.projectStateName = getProjectStateName(base.projectState)
  form.provinceName = base.provinceName == null ? '' : String(base.provinceName)
  form.cityName = base.cityName == null ? '' : String(base.cityName)
  return { otherProjectCate: cate.other, isOtherProject: cate.isOther }
}

/** 归一化子表日期字段（旧 Edit.vue:1518-1546、Detail.vue:2306-2331） */
export function normalizeProjectSubTables(data: ProjectDetailData): ProjectDetailData {
  const persons = (data.projectManagePersons ?? []).map((item) => ({
    ...item,
    inTime: formatDateValue(item.inTime),
    outTime: formatDateValue(item.outTime)
  }))
  const priceChanges = (data.projectPriceChanges ?? []).map((item) => ({
    ...item,
    changeTime: formatDateValue(item.changeTime)
  }))
  const outputs = (data.outputLists ?? []).map((item) => ({
    ...item,
    outputMonth: formatMonthValue(item.outputMonth)
  }))
  return {
    projectBase: data.projectBase ?? {},
    projectManagePersons: persons as ProjectPersonRow[],
    projectPriceChanges: priceChanges as ProjectPriceChangeRow[],
    outputLists: outputs as ProjectOutputRow[],
    materialCostLists: (data.materialCostLists ?? []) as ProjectMaterialRow[],
    atts: (data.atts ?? []) as ProjectAttachmentRow[]
  }
}

/** 按项目 ID 加载详情（含子表） */
export async function loadProjectDetailData(
  projectId: number | string
): Promise<ProjectDetailData> {
  const data = await getProjectApi(projectId)
  return normalizeProjectSubTables(data)
}

/** 组装保存/修改载荷（旧 Edit.vue:1801-1861、Detail.vue:2828-2895） */
export function buildProjectSavePayload(
  form: ProjectFormModel,
  extras: ProjectFormExtras
): ProjectSavePayload {
  const projectBase: Record<string, unknown> = { ...form }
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
