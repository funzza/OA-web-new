/**
 * 绩效考核表单构建器域接口（任务卡 T-0037「地基」分组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/api/performance.js:115-151（pageList / pageListByOrgId / getJson /
 *   getTemplateTypeByStaffId）
 * - src/views/performance/setting/FormDesigner.vue:35-124（页面内联的 getForm /
 *   getFormListByOrg / 模板加载 / saveForm 调用收口至此）
 * - 模板 URL 以旧 lib/vform/VFormDesigner.umd.js:71944-71958
 *   formTemplatesConfigs 为准（催收小组 getCollectionGroupTemplate 已注释停用）。
 *
 * 拦截器口径：skipInterceptor=true 的接口 resolve 后端裸响应体
 * （旧 httpAdapter.js:20-39 第 4 参语义），与新仓 http.request 的
 * skipInterceptor 行为一致。
 */

import { http } from '@/core/http'
import type { ApiResult, OaEmptyResult } from '@/types/api'
import type {
  FormBuilderFormResult,
  FormBuilderListByOrgResult,
  FormBuilderPageParams,
  FormBuilderPageResult,
  FormBuilderSavePayload,
  FormJsonByFormIdParams,
  FormTemplateLoadParams,
  PerformanceFormJson,
  PerformanceMissingResult,
  TemplateTypeResult
} from './types'

/** 模板端点未剥壳裸响应形态（正常直返 VForm JSON 对象，异常/信封态返回 ApiResult） */
type FormTemplateRawResponse = PerformanceFormJson | ApiResult<PerformanceFormJson | OaEmptyResult>

/**
 * 判别裸响应是否为后端"无数据"哨兵 `{ code: -1 }`（LI-048）。
 * getForm 等接口正常返回不含 code 字段的 formJson，须显式单分支处理：
 * 命中哨兵时静默，绝不可将哨兵对象当作 formJson 渲染。
 */
export function isPerformanceMissingResult(value: unknown): value is PerformanceMissingResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    'code' in value &&
    (value as PerformanceMissingResult).code === -1
  )
}

/**
 * 分页获取员工考核表列表（管理员）。POST /performance/formBuilder/pageList
 * @backend-debt(BD-625) FormBuilderController.java:150-160 纯读分页误用 POST + Map<String,String>（BD-005/BD-006）
 * @security-debt(SEC-627) FormBuilderController 全 7 端点缺失 @RequiresPermissions
 */
export function pageList(data: FormBuilderPageParams): Promise<FormBuilderPageResult> {
  return http.post<FormBuilderPageResult>('/performance/formBuilder/pageList', data)
}

/**
 * 按当前用户所属机构获取员工考核表列表（部分权限用户）。
 * POST /performance/formBuilder/pageListByOrgId
 * 注意：后端实返回全量数组而非分页结构（旧页以 length 充当 total，
 * EmployeeSetting.vue:397-402，行为原样保留）。
 * @backend-debt(BD-625) FormBuilderController.java:163-196 挂名 pageList 实返全量 List 数组（BD-005 / LI-138①）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function pageListByOrgId(data: FormBuilderPageParams): Promise<FormBuilderListByOrgResult> {
  return http.post<FormBuilderListByOrgResult>('/performance/formBuilder/pageListByOrgId', data)
}

/**
 * 获取考核表 JSON 结构。GET /performance/formBuilder/getJson，参数 {staffId, entId}。
 * data 为空时后端返回空字符串（旧 Report.vue:436 / EmployeeAssessmentResult.vue
 * 以 `res.data == ''` 判未配置）。
 * 参数可选：旧页 query 缺失时原样传 undefined（axios 丢弃该参数），类型随行为。
 * @backend-debt(BD-625) FormBuilderController.java:280-300 读本地磁盘 JSON 文件，无配置返无参 Result.success() 空串 ""（BD-001/BD-050）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getJson(params: {
  staffId?: number | string
  entId?: number | string
}): Promise<PerformanceFormJson | ''> {
  return http.get<PerformanceFormJson | ''>('/performance/formBuilder/getJson', params)
}

/**
 * 拉取员工当前考核表（裸响应）。GET /performance/formBuilder/getForm，参数 {staffId, entId}。
 * 该接口返回体不含 code 字段：正常为 formJson；无数据为 { code: -1 }（LI-048，
 * 旧 FormDesigner.vue:49-60 显式单分支）。参数可选（同 getJson 口径）。
 * @backend-debt(BD-625) FormBuilderController.java:246-265 裸写流无 code 与 {code:-1} 哨兵双态混杂（BD-003/BD-050）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getForm(params: {
  staffId?: number | string
  entId?: number | string
}): Promise<FormBuilderFormResult> {
  return http.get<FormBuilderFormResult>('/performance/formBuilder/getForm', params, {
    skipInterceptor: true
  })
}

/**
 * 按员工查询模板类型（裸响应）。GET /performance/formBuilder/getTemplateTypeByStaffId。
 * code !== -1 时 data 为模板类型数值（FormDesigner.vue:35-39 String(res2.data) 回填）。
 * 参数可选（同 getJson 口径）。
 * @backend-debt(BD-625) FormBuilderController.java:267-276 无记录返 code=-1 迫使前端 skipInterceptor 保留未剥壳信封（BD-002）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getTemplateTypeByStaffId(params: {
  staffId?: number | string
}): Promise<TemplateTypeResult> {
  return http.get<TemplateTypeResult>('/performance/formBuilder/getTemplateTypeByStaffId', params, {
    skipInterceptor: true
  })
}

/**
 * 按机构查询可加载的考核表列表。POST /performance/formBuilder/getFormListByOrg（FormDesigner.vue:84-88）
 * @backend-debt(BD-625) FormBuilderController.java:303-310 读端点误用 POST + Map<String,String>
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function getFormListByOrg(params: {
  /** 旧页直传 route.query.orgId，缺失为 undefined（axios 不序列化，同旧契约） */
  orgId?: number | string
}): Promise<PerformanceFormJson[]> {
  return http.post<PerformanceFormJson[]>('/performance/formBuilder/getFormListByOrg', params)
}

/**
 * 保存考核表（裸响应，skipInterceptor=true 返回未剥壳 ApiResult<OaEmptyResult>）。POST /performance/formBuilder/saveForm
 * @backend-debt(BD-625) FormBuilderController.java:45,87-103,199-244,607-712 单例 Controller 可变字段计数竞态（BD-013）且跨 MySQL+磁盘 JSON 写入（BD-050）
 * @security-debt(SEC-627) 缺失 @RequiresPermissions
 */
export function saveForm(
  data: FormBuilderSavePayload,
  options?: { showError?: boolean }
): Promise<ApiResult<OaEmptyResult>> {
  return http.post<ApiResult<OaEmptyResult>>('/performance/formBuilder/saveForm', data, {
    skipInterceptor: true,
    showError: options?.showError
  })
}

/* ============================ 模板入口（POST，裸响应） ============================ */
/* 模板 URL 对照 VFormDesigner.umd.js:71944-71958 formTemplatesConfigs。 */

/**
 * 手工剥 `{code, data}` 信封：裸响应含 code 属性时取 data，否则响应本身即
 * formJson（对照 FormDesigner.vue:98-100 `res.hasOwnProperty('code')` 判别）。
 */
function unwrapTemplateResponse(res: FormTemplateRawResponse): PerformanceFormJson | undefined {
  if (res && typeof res === 'object' && 'code' in res) {
    return typeof res.data === 'object' && res.data !== null ? res.data : undefined
  }
  return res
}

/** 模板 POST 公共实现（FormDesigner.vue:95 showError=true + skipInterceptor=true） */
function loadFormTemplate(
  url: string,
  params: FormTemplateLoadParams
): Promise<PerformanceFormJson | undefined> {
  return http
    .post<FormTemplateRawResponse>(url, params, { skipInterceptor: true })
    .then((res) => unwrapTemplateResponse(res))
}

/**
 * 模板：部门员工（除部门负责人外）。POST /performance/template/getNonOwnedGrassrootsEmployeeTemplate
 * @backend-debt(BD-625) TemplateController.java:54-58 直接流式写出裸 JSON 文件无 code 信封（BD-003/BD-050）
 * @security-debt(SEC-625) ShiroConfig.java:94-99 将 /performance/template/* 设为 anon 免登公开（关联 SEC-065）
 */
export function getNonOwnedGrassrootsEmployeeTemplate(
  params: FormTemplateLoadParams
): Promise<PerformanceFormJson | undefined> {
  return loadFormTemplate('/performance/template/getNonOwnedGrassrootsEmployeeTemplate', params)
}

/**
 * 模板：中心/部门负责人。POST /performance/template/getNonOwnedManagementEmployeeTemplate
 * @backend-debt(BD-625) TemplateController.java:61-65 直接流式写出裸 JSON 文件无 code 信封（BD-003/BD-050）
 * @security-debt(SEC-625) ShiroConfig.java:94-99 免登公开暴露
 */
export function getNonOwnedManagementEmployeeTemplate(
  params: FormTemplateLoadParams
): Promise<PerformanceFormJson | undefined> {
  return loadFormTemplate('/performance/template/getNonOwnedManagementEmployeeTemplate', params)
}

/**
 * 模板：主管工程师/专员（自营项目团队）。POST /performance/template/getOwnedSupervisorEngineerTemplate
 * @backend-debt(BD-625) TemplateController.java:68-72 直接流式写出裸 JSON 文件无 code 信封（BD-003/BD-050）
 * @security-debt(SEC-625) ShiroConfig.java:94-99 免登公开暴露
 */
export function getOwnedSupervisorEngineerTemplate(
  params: FormTemplateLoadParams
): Promise<PerformanceFormJson | undefined> {
  return loadFormTemplate('/performance/template/getOwnedSupervisorEngineerTemplate', params)
}

/**
 * 按 formId 拉取已保存考核表。POST /performance/template/getFormJsonByFormId
 * @backend-debt(BD-625) TemplateController.java:88-93 裸写流无信封且直读 sm_file 路径（BD-003/BD-050）
 * @security-debt(SEC-625) ShiroConfig.java:99 免登白名单允许任意 formId 裸读服务器登记文件与员工上下文（关联 SEC-065）
 */
export function getFormJsonByFormId(
  params: FormJsonByFormIdParams
): Promise<PerformanceFormJson | undefined> {
  return loadFormTemplate('/performance/template/getFormJsonByFormId', params)
}
