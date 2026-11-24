/**
 * 绩效 V2 模板管理接口（T-0041）
 *
 * 承接旧 `src/api/performanceV2/templateApi.js`（基准 commit 76d3468）中
 * 模板管理页（Templates.vue / TemplateEditor.vue / TemplateDetail.vue）实际
 * 消费的 9 个函数；`listTemplates` 由 T-0038 先期交付（员工配置域消费），
 * 其余 8 个属本卡，契约逐字段零改动。
 *
 * 契约要点（旧 templateApi.js:1-28 头注释 + 各函数 JSDoc）：
 * - 所有路径在 V2_BASE_PATH = /performance/appraisal/v2 之下
 * - 详情 `rootVersion` 是 PUT/enable/disable/delete 的唯一 expectedVersion
 *   来源；`activeVersion`/`currentDraftVersion` 是只读内容引用，绝不借用
 * - create 无 expectedVersion；PUT 提交五字段白名单 patch（多余字段后端拒收）
 * - DELETE 携请求体且**不带** effectiveFromPeriod（后端 delete DTO 拒收未知字段）
 * - 写操作统一 Idempotency-Key 头 + preserveResultError:true + showError:false；
 *   未知结果用同一键重放（旧 :26-28）
 * - 读操作两开关不设：全局拦截器统一弹一次后端 Result.message，页面不重复
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  TemplateCreateBody,
  TemplateDeleteBody,
  TemplateDetail,
  TemplateDetailQuery,
  TemplateDisableBody,
  TemplateEnableBody,
  TemplateListData,
  TemplateListQuery,
  TemplatePushBody,
  TemplatePushPreview,
  TemplatePushQuery,
  TemplatePushResult,
  TemplateUpdateBody
} from './types'

/** V2 设置域公共路径前缀（旧 templateApi.js:32 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 分页列出模板（含周期/类型/状态/关联员工姓名过滤）
 * 路径：GET /performance/appraisal/v2/templates
 * 对照旧 templateApi.js:73-81。普通读：showError 走全局默认 true。
 */
export function listTemplates(params?: TemplateListQuery): Promise<TemplateListData> {
  return http.request<TemplateListData>({
    method: 'GET',
    url: V2_BASE_PATH + '/templates',
    params
  })
}

/**
 * 读取模板权威详情
 * 路径：GET /performance/appraisal/v2/templates/{templateId}
 * 对照旧 templateApi.js:106-114。返回完整 templateDocument、rootVersion、
 * activeVersion/currentDraftVersion、周期解析状态与边界、生命周期摘要与审计投影；
 * 可选 version 读取不可变历史内容版本（只读）。
 * 详情是 templateDocument 的唯一权威来源，列表绝不携带完整文档。
 */
export function getTemplate(
  templateId: number | string,
  params?: TemplateDetailQuery
): Promise<TemplateDetail> {
  return http.request<TemplateDetail>({
    method: 'GET',
    url: V2_BASE_PATH + '/templates/' + templateId,
    params
  })
}

/**
 * 新建模板（创建 DRAFT 根）
 * 路径：POST /performance/appraisal/v2/templates
 * 对照旧 templateApi.js:130-140。请求体=一份完整文档 + 冻结元数据，
 * **不携带 expectedVersion**（纯创建）。
 * @backend-debt(BD-650) PerformanceV2TemplateController.java:108-119 原始 byte[] 接收大型模板 JSON 缺体积上限（BD-002）
 * @backend-debt(BD-652) VForm JSON Schema 静态文本与提示节点须严防存储型 XSS
 * @security-debt(SEC-650) 缺失单端点模板 JSON 字节体积与嵌套深度上限
 * @security-debt(SEC-651) 模板描述文本需严防跨端存储型 XSS
 */
export function createTemplate(
  body: TemplateCreateBody,
  idempotencyKey?: string
): Promise<TemplateDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplateDetail>({
    method: 'POST',
    url: V2_BASE_PATH + '/templates',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 更新模板（追加一个新 DRAFT 版本）
 * 路径：PUT /performance/appraisal/v2/templates/{templateId}
 * 对照旧 templateApi.js:158-168。提交对象 patch 限于冻结五字段
 * （name/contentType/evaluationType/templateDocument/declaredKpiTotal），
 * expectedVersion 取详情的权威 rootVersion；不自动启用。
 * @backend-debt(BD-650) PerformanceV2TemplateController.java:122-134 原始 byte[] 接收载荷缺体积上限
 * @security-debt(SEC-650) 缺失单端点模板 JSON 字节上限
 * @security-debt(SEC-651) 模板文档描述文本需严防跨端存储型 XSS
 */
export function updateTemplate(
  templateId: number | string,
  body: TemplateUpdateBody,
  idempotencyKey?: string
): Promise<TemplateDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplateDetail>({
    method: 'PUT',
    url: V2_BASE_PATH + '/templates/' + templateId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 启用模板草稿
 * 路径：POST /performance/appraisal/v2/templates/{templateId}/enable
 * 对照旧 templateApi.js:182-192。confirm 必须为 true。
 */
export function enableTemplate(
  templateId: number | string,
  body: TemplateEnableBody,
  idempotencyKey?: string
): Promise<TemplateDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplateDetail>({
    method: 'POST',
    url: V2_BASE_PATH + '/templates/' + templateId + '/enable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 停用已启用模板
 * 路径：POST /performance/appraisal/v2/templates/{templateId}/disable
 * 对照旧 templateApi.js:206-216。reason 必须非空白。
 */
export function disableTemplate(
  templateId: number | string,
  body: TemplateDisableBody,
  idempotencyKey?: string
): Promise<TemplateDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplateDetail>({
    method: 'POST',
    url: V2_BASE_PATH + '/templates/' + templateId + '/disable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 逻辑删除模板草稿
 * 路径：DELETE /performance/appraisal/v2/templates/{templateId}
 * 对照旧 templateApi.js:231-241。DELETE 携请求体，且体仅
 * `{expectedVersion, reason}`——**不带** effectiveFromPeriod
 * （后端 delete DTO 拒收未知字段，旧 Templates.vue:1283-1290 注释）。
 * @backend-debt(BD-651) PerformanceV2TemplateController.java:167-177 DELETE 强制要求 JSON 请求体（BD-006）
 * @security-debt(SEC-650) 原始 byte[] 接收载荷缺体量上限
 */
export function deleteTemplate(
  templateId: number | string,
  body: TemplateDeleteBody,
  idempotencyKey?: string
): Promise<TemplateDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplateDetail>({
    method: 'DELETE',
    url: V2_BASE_PATH + '/templates/' + templateId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 预览把模板根周期生效版本推送到当前办理周期的影响
 * 路径：GET /performance/appraisal/v2/templates/{templateId}/push-preview
 * 对照旧 templateApi.js:262-271。只读：不锁定、不写入、不落地。
 * 无周期生效版本的根由后端拒绝（PERF_CONFIG_STATE_INVALID）。
 */
export function previewTemplatePush(
  templateId: number | string,
  params: TemplatePushQuery
): Promise<TemplatePushPreview> {
  return http.request<TemplatePushPreview>({
    method: 'GET',
    url: V2_BASE_PATH + '/templates/' + templateId + '/push-preview',
    params
  })
}

/**
 * 推送模板根周期生效版本到当前办理周期
 * 路径：POST /performance/appraisal/v2/templates/{templateId}/push
 * 对照旧 templateApi.js:294-304。请求体恰四字段
 * `{periodType, periodKey, confirm:true, reason}`；后端幂等：同键重放已提交
 * 答案，成功后的新键再推发现一切已在目标版本则不写任何数据。
 * @backend-debt(BD-650) PerformanceV2TemplatePushController.java:76-88 原始 byte[] 接收载荷（BD-002）
 * @backend-debt(BD-652) 模板推送透传动态表单快照，消费侧须坚持安全渲染
 */
export function pushTemplate(
  templateId: number | string,
  body: TemplatePushBody,
  idempotencyKey?: string
): Promise<TemplatePushResult> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplatePushResult>({
    method: 'POST',
    url: V2_BASE_PATH + '/templates/' + templateId + '/push',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}
