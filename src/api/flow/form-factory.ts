/**
 * 业务流程表单标准接口工厂
 * 依据：docs/phase0-flow-and-vform.md §1.1.4 表 B
 * 对照后端：WfBaseMsg.java
 * 对照旧前端：HolidayApply.vue:1118-1166 (info/save/submit 三件套)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { OaEmptyResult } from '@/types/api'

/**
 * 流程基础信息载荷
 * 对应后端 WfBaseMsg.java 与旧代码中的 wfBaseMsg
 */
export interface WfBaseMsgPayload {
  wfInstId?: number | string | null
  wfId?: number | string | null
  wfTitle?: string
  importance?: number | string | null
  isHide?: number | string | boolean | null
  nextStaffId?: number | string | null
  applyMan?: number | string | null
  applyManId?: number | string | null
  applyDate?: string | number | null
  createMan?: number | string | null
  createTime?: string | number | null
  procInstId?: number | string | null
  [key: string]: string | number | boolean | null | undefined
}

/**
 * 标准业务流程提交载荷
 * 包含业务实体、流程基本信息以及附件列表
 */
export type FlowSubmitPayload<TEntity = object, TKey extends string = 'entity'> = {
  [K in TKey]: TEntity
} & {
  wfBaseMsg: WfBaseMsgPayload
  attachs?: UploadedFileItem[]
  attaches?: UploadedFileItem[]
  fileInfos?: UploadedFileItem[]
}

/** 流程表单接口工厂配置 */
export interface FlowFormApiOptions {
  /** 自定义获取详情路径（如报销使用 reimburse/getInfo），未指定时默认为 ${basePath}/info */
  infoPath?: string
  /** 自定义保存路径，未指定时默认为 ${basePath}/save */
  savePath?: string
  /** 自定义提交路径，未指定时默认为 ${basePath}/submit */
  submitPath?: string
}

/**
 * 标准流程表单保存/提交默认响应类型
 *
 * @backend-debt(BD-200)
 * 后端流程控制器保存与提交返回载荷存在三种形态：
 * 1. 多数流程（如 HolidayController.java:50-86）返回 Result.success(Long wfInstId)（number | string）；
 * 2. 部分分步保存或老接口返回无参 Result.success()（经 Jackson2Object.java:20-26 序列化为 ""，即 OaEmptyResult）；
 * 3. 复合校验结构（如 ReimburseController.java:41-66 返回 Map）通过第 3/4 泛型参数按单据精细指定。
 */
export type FlowSaveResult = number | string | OaEmptyResult

/** 标准流程保存默认返回类型别名（向后兼容导出） */
export type FlowDefaultSaveResult = FlowSaveResult

/** 流程表单标准三件套 API 接口 */
export interface FlowFormApi<
  TInfo,
  TSavePayload = TInfo,
  TSaveResult = FlowSaveResult,
  TSubmitResult = TSaveResult
> {
  getInfo(wfInstId: number | string): Promise<TInfo>
  save(payload: TSavePayload): Promise<TSaveResult>
  submit(payload: TSavePayload): Promise<TSubmitResult>
}

/**
 * 创建标准流程表单 API
 * 标准生成 getInfo(wfInstId), save(payload), submit(payload)
 *
 * @backend-debt(BD-200)
 */
export function createFlowFormApi<
  TInfo,
  TSavePayload = TInfo,
  TSaveResult = FlowSaveResult,
  TSubmitResult = TSaveResult
>(
  basePath: string,
  options?: FlowFormApiOptions
): FlowFormApi<TInfo, TSavePayload, TSaveResult, TSubmitResult> {
  const normalizedBase = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath
  const infoUrl = options?.infoPath ?? `${normalizedBase}/info`
  const saveUrl = options?.savePath ?? `${normalizedBase}/save`
  const submitUrl = options?.submitPath ?? `${normalizedBase}/submit`

  return {
    getInfo(wfInstId: number | string): Promise<TInfo> {
      return http.get<TInfo>(infoUrl, { wfInstId })
    },
    save(payload: TSavePayload): Promise<TSaveResult> {
      return http.post<TSaveResult>(saveUrl, payload)
    },
    submit(payload: TSavePayload): Promise<TSubmitResult> {
      return http.post<TSubmitResult>(submitUrl, payload)
    }
  }
}
