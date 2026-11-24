/**
 * 绩效 V2 员工自助填报接口（任务卡 T-0039，页面 /performance/my/report）
 *
 * 对照旧前端（基准 76d3468578c79a71bf2c14c58f364049fc76109a）
 * src/api/performanceV2/selfFormApi.js；URL/方法/参数/字段名零改动。
 * 企业/员工身份完全由服务端从登录态解析，本模块绝不发送 staffId、
 * evaluatorId、enterpriseId 或任何客户端推导分值/状态字段。
 */

import { http } from '@/core/http'
import { generateIdempotencyKey } from './idempotencyKey'
import { V2_REQUEST_OPTIONS, idempotentOptions } from './internal'
import type {
  PerfV2CommandData,
  PerfV2Period,
  SelfFormEntriesData,
  SelfFormEnvelope,
  SelfFormSaveBody,
  SelfFormSubmitBody
} from './types'

const V2_BASE_PATH = '/performance/appraisal/v2'

/**
 * 读取登录员工的法务任务投影（pending/history/issues 为填报入口唯一任务来源）
 * 路径：GET /performance/appraisal/v2/forms/me/entries
 * 后端定位：PerformanceV2EmployeeFormController.java:82-88
 * 依据：旧 selfFormApi.js:34-41（listMyFormEntries）
 * @backend-debt(BD-002) 保留业务失败 Result（preserveResultError: true）以识别 PERF_FORBIDDEN 等拒绝码。
 */
export function listMyFormEntries(): Promise<SelfFormEntriesData> {
  return http.get<SelfFormEntriesData>(
    V2_BASE_PATH + '/forms/me/entries',
    undefined,
    V2_REQUEST_OPTIONS
  )
}

/**
 * 读取登录员工在显式发现周期的考核表
 * 路径：GET /performance/appraisal/v2/forms/me
 * 后端定位：PerformanceV2EmployeeFormController.java:98-114；PerformanceV2EmployeeFormService.java:83-112；PerformanceV2EmployeeFormReadOwner.java:70-95
 * 依据：旧 selfFormApi.js:43-56（getSelfForm）——页面据保留 Result 分类
 * PERF_FORM_NOT_FOUND（未分配空态）与 PERF_FORBIDDEN/PERF_DATA_SCOPE_DENIED
 * @backend-debt(BD-006) 使用 HTTP GET 触发首次入库副作用，违背安全幂等语义。
 * @backend-debt(BD-672) GET /forms/me 对有资格但尚未物化的员工隐式触发周期快照惰性冻结 CAS 与表单行落库副作用（PerformanceV2EmployeeFormReadOwner.java:88-94）。
 * @security-debt(SEC-670) GET /forms/me 读接口隐含写库冻结副作用，前端须严格在确认有效发现周期后按需触发，严禁预取误冻。
 */
export function getSelfForm(period: PerfV2Period): Promise<SelfFormEnvelope> {
  return http.get<SelfFormEnvelope>(
    V2_BASE_PATH + '/forms/me',
    {
      periodType: period.periodType,
      periodKey: period.periodKey
    },
    V2_REQUEST_OPTIONS
  )
}

/**
 * 保存自评草稿
 * 路径：PUT /performance/appraisal/v2/forms/me/self
 * 后端定位：PerformanceV2EmployeeFormController.java:122-140；PerformanceV2EmployeeFormService.java:123-136
 * 依据：旧 selfFormApi.js:69-79（saveSelfDraft）——body 为 model 冻结负载，
 * 未知结果重放复用同一 Idempotency-Key，缺键仅在新逻辑命令时生成
 * @backend-debt(BD-670) 后端以 @RequestBody byte[] 接收草稿并经 Result 字符串往返序列化支持幂等重放。
 * @security-debt(SEC-671) 自评完成情况、加减分原因与备注等自由文本跨角色流转，渲染端严禁裸绑富文本。
 */
export function saveSelfDraft(
  body: SelfFormSaveBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.put<PerfV2CommandData>(V2_BASE_PATH + '/forms/me/self', body, idempotentOptions(key))
}

/**
 * 提交此前已完整保存的 DRAFT（请求不携带表单内容，confirm 必须恰为 true）
 * 路径：POST /performance/appraisal/v2/forms/me/self/submit
 * 后端定位：PerformanceV2EmployeeFormController.java:150-168；PerformanceV2EmployeeFormService.java:148-158
 * 依据：旧 selfFormApi.js:91-101（submitSelfForm）
 * @backend-debt(BD-670) 后端以 @RequestBody byte[] 接收提交命令并在 HTTP 200 内返回业务拒绝 reasonCode。
 */
export function submitSelfForm(
  body: SelfFormSubmitBody,
  idempotencyKey?: string
): Promise<PerfV2CommandData> {
  const key = idempotencyKey || generateIdempotencyKey()
  return http.post<PerfV2CommandData>(
    V2_BASE_PATH + '/forms/me/self/submit',
    body,
    idempotentOptions(key)
  )
}
