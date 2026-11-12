/**
 * 绩效 V2 模板列表接口（T-0038，仅 listTemplates）
 *
 * 旧 `src/api/performanceV2/templateApi.js`（基准 commit 76d3468）中的
 * getTemplate / createTemplate / updateTemplate / enableTemplate /
 * disableTemplate / deleteTemplate / previewTemplatePush / pushTemplate 与
 * templatePresetApi.js 均属 T-0041（模板管理 + 设计器，Owner 已拍板拆卡），
 * 本卡严禁迁移；本文件仅交付员工配置域页面（EmployeeConfigs / Editor）实际
 * 消费的模板列表只读接口。
 *
 * 契约要点（旧 templateApi.js:38-59）：
 * - 列表是模板配置根的冻结投影：概要、启用/草稿版本、适用周期、结构摘要、
 *   根版本与根审计投影；列表绝不携带完整 templateDocument
 * - 每行附 associatedStaffs（该模板根在所选周期绑定的员工完整去重列表）；
 *   staffName 过滤由服务端在分页前匹配，返回行仍携带完整 associatedStaffs
 * - enabledVersionId 是周期生效的 ENABLED 内容版本行 id（正整数或显式 null）：
 *   员工配置选择器提交且仅提交此 id 作为 templateId；`id` 是模板根身份
 * - 普通读：统一拦截器提示一次 Result.message，页面不重复提示
 */
import { http } from '@/core/http'
import type { TemplateListData, TemplateListQuery } from './types'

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
