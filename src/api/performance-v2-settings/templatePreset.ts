/**
 * 绩效 V2 模板预设（标准母版）与复用来源接口（T-0041）
 *
 * 承接旧 `src/api/performanceV2/templatePresetApi.js`（基准 commit 76d3468）
 * 的 7 个函数，契约逐字段零改动（旧 :1-26 头注释 + 各函数 JSDoc）：
 * - GET  /template-presets（分页列表；ENABLED|DISABLED + name 过滤）
 * - GET  /template-presets/{presetId}（权威详情，含最后版本完整文档）
 * - POST /template-presets（创建：name + 完整文档，无 expectedVersion）
 * - PUT  /template-presets/{presetId}（更新：expectedVersion 来自 rootVersion）
 * - POST /template-presets/{presetId}/disable（confirm + 非空白 reason）
 * - GET  /templates/reuse-sources（轻量同部门来源列表）
 * - GET  /templates/reuse-sources/{templateRootId}（精确版本来源详情）
 *
 * 预设是跨周期标准设计（config_type TEMPLATE_PRESET）：永不携带
 * periodType/periodKey，永不绑定员工、永不推送。写操作统一 Idempotency-Key
 * 头 + preserveResultError:true + showError:false；未知结果用同一键重放。
 */
import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import type {
  TemplatePresetCreateBody,
  TemplatePresetDetail,
  TemplatePresetDisableBody,
  TemplatePresetListData,
  TemplatePresetListQuery,
  TemplatePresetUpdateBody,
  TemplateReuseSourceDetail,
  TemplateReuseSourceListData,
  TemplateReuseSourceListQuery,
  TemplateReuseSourceQuery
} from './types'

/** V2 设置域公共路径前缀（旧 templatePresetApi.js:30 V2_BASE_PATH） */
const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 分页列出模板预设（含状态/名称过滤）
 * 路径：GET /performance/appraisal/v2/template-presets
 * 对照旧 templatePresetApi.js:46-54。列表绝不携带 templateDocument；
 * 行按 updatedAt 降序、id 稳定次序排序。
 */
export function listTemplatePresets(
  params?: TemplatePresetListQuery
): Promise<TemplatePresetListData> {
  return http.request<TemplatePresetListData>({
    method: 'GET',
    url: V2_BASE_PATH + '/template-presets',
    params
  })
}

/**
 * 读取预设权威详情
 * 路径：GET /performance/appraisal/v2/template-presets/{presetId}
 * 对照旧 templatePresetApi.js:68-75。返回列表同名字段 + rootVersion
 * （PUT/disable 的唯一 expectedVersion 来源）+ 当前可用版本的完整
 * templateDocument；DISABLED 预设仍返回最后版本文档（管理侧可读）；
 * 普通模板根由后端拒绝（fail closed）。
 */
export function getTemplatePreset(presetId: number | string): Promise<TemplatePresetDetail> {
  return http.request<TemplatePresetDetail>({
    method: 'GET',
    url: V2_BASE_PATH + '/template-presets/' + presetId
  })
}

/**
 * 新建模板预设
 * 路径：POST /performance/appraisal/v2/template-presets
 * 对照旧 templatePresetApi.js:92-102。体恰为 `{name, templateDocument}`：
 * 无周期、无 expectedVersion（后端一事务建根 + 首个 gated 版本 + active 指针）。
 * @backend-debt(BD-650) PerformanceV2TemplatePresetController.java:105-116 原始 byte[] 接收大型模板文档缺体积上限（BD-002）
 * @backend-debt(BD-652) VForm JSON Schema 含静态文本与富提示节点，渲染侧禁裸 v-html
 * @security-debt(SEC-650) 缺失单端点模板 JSON 字节上限与嵌套深度限制
 * @security-debt(SEC-651) 模板预设文档描述字段需严防跨端存储型 XSS
 */
export function createTemplatePreset(
  body: TemplatePresetCreateBody,
  idempotencyKey?: string
): Promise<TemplatePresetDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplatePresetDetail>({
    method: 'POST',
    url: V2_BASE_PATH + '/template-presets',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 更新已启用预设（追加新内容版本并原子切换 active 指针）
 * 路径：PUT /performance/appraisal/v2/template-presets/{presetId}
 * 对照旧 templatePresetApi.js:121-131。体恰为
 * `{expectedVersion, name, templateDocument}`；仅 ENABLED 预设可更新。
 * @backend-debt(BD-650) PerformanceV2TemplatePresetController.java:120-132 原始 byte[] 接收载荷缺体积上限
 * @security-debt(SEC-650) 缺失单端点模板 JSON 字节上限
 * @security-debt(SEC-651) 模板预设文档需防跨端存储型 XSS
 */
export function updateTemplatePreset(
  presetId: number | string,
  body: TemplatePresetUpdateBody,
  idempotencyKey?: string
): Promise<TemplatePresetDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplatePresetDetail>({
    method: 'PUT',
    url: V2_BASE_PATH + '/template-presets/' + presetId,
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 停用已启用预设
 * 路径：POST /performance/appraisal/v2/template-presets/{presetId}/disable
 * 对照旧 templatePresetApi.js:150-160。需 expectedVersion、confirm:true 与
 * 非空白 reason。停用仅禁止未来复用；已建模板、绑定、运行中表单与结果不受影响。
 */
export function disableTemplatePreset(
  presetId: number | string,
  body: TemplatePresetDisableBody,
  idempotencyKey?: string
): Promise<TemplatePresetDetail> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.request<TemplatePresetDetail>({
    method: 'POST',
    url: V2_BASE_PATH + '/template-presets/' + presetId + '/disable',
    data: body,
    headers: { 'Idempotency-Key': key },
    preserveResultError: true,
    showError: false
  })
}

/**
 * 列出同部门可复用的普通模板来源（轻量）
 * 路径：GET /performance/appraisal/v2/templates/reuse-sources
 * 对照旧 templatePresetApi.js:185-193。orgId/periodType/periodKey 必填；
 * 行一户一根，仅返回当前绑定至少一名该部门 active 员工且拥有周期生效启用版本的
 * 普通模板；**绝不**返回 templateDocument 或员工行。
 */
export function listTemplateReuseSources(
  params: TemplateReuseSourceListQuery
): Promise<TemplateReuseSourceListData> {
  return http.request<TemplateReuseSourceListData>({
    method: 'GET',
    url: V2_BASE_PATH + '/templates/reuse-sources',
    params
  })
}

/**
 * 读取精确版本的复用来源详情
 * 路径：GET /performance/appraisal/v2/templates/reuse-sources/{templateRootId}
 * 对照旧 templatePresetApi.js:215-223。versionId 必须是列表行的
 * enabledVersionId 精确回传（绝不猜测/取最新/取另一周期）；任何漂移由后端显式
 * 拒绝。data 携带服务端消毒过的设计副本文档（staffInfo 文本为空、无可运行答案）。
 */
export function getTemplateReuseSource(
  templateRootId: number | string,
  params: TemplateReuseSourceQuery
): Promise<TemplateReuseSourceDetail> {
  return http.request<TemplateReuseSourceDetail>({
    method: 'GET',
    url: V2_BASE_PATH + '/templates/reuse-sources/' + templateRootId,
    params
  })
}
