/**
 * 业务流程表单标准接口工厂
 * 依据：docs/phase0-flow-and-vform.md §1.1.4 表 B
 * 对照后端：WfBaseMsg.java
 * 对照旧前端：HolidayApply.vue:1118-1166 (info/save/submit 三件套)
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'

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

/** 流程表单标准三件套 API 接口 */
export interface FlowFormApi<TInfo, TSavePayload> {
  getInfo(wfInstId: number | string): Promise<TInfo>
  save(payload: TSavePayload): Promise<unknown>
  submit(payload: TSavePayload): Promise<unknown>
}

/**
 * 创建标准流程表单 API
 * 标准生成 getInfo(wfInstId), save(payload), submit(payload)
 */
export function createFlowFormApi<TInfo = unknown, TSavePayload = unknown>(
  basePath: string,
  options?: FlowFormApiOptions
): FlowFormApi<TInfo, TSavePayload> {
  const normalizedBase = basePath.endsWith('/') ? basePath.slice(0, -1) : basePath
  const infoUrl = options?.infoPath ?? `${normalizedBase}/info`
  const saveUrl = options?.savePath ?? `${normalizedBase}/save`
  const submitUrl = options?.submitPath ?? `${normalizedBase}/submit`

  return {
    getInfo(wfInstId: number | string): Promise<TInfo> {
      return http.get<TInfo>(infoUrl, { wfInstId })
    },
    save(payload: TSavePayload): Promise<unknown> {
      return http.post<unknown>(saveUrl, payload)
    },
    submit(payload: TSavePayload): Promise<unknown> {
      return http.post<unknown>(submitUrl, payload)
    }
  }
}
