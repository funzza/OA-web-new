/**
 * crm-hr 人事档案域单测共享辅助（T-0064 Slice A 拆分产物）
 * 供 tests/unit/crm-hr.spec.ts 与 tests/unit/modules/crm-hr/ 下各分片单测共同引用，
 * 单一来源避免多文件重复定义导致漂移；本文件非用例文件（vitest 仅收集 *.spec.ts）。
 */

import { httpClient } from '@/core/http'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import type { UploadFile } from 'element-plus'

/** 记录最近一次请求配置（对齐 tests/unit/api/org-api.spec.ts 的 adapter mock 模式） */
export function mockAdapter(data: unknown) {
  let captured: InternalAxiosRequestConfig | undefined
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    captured = config
    return {
      data: { code: 0, msg: 'ok', data },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
  return () => captured
}

/** 取最近一次 POST 请求体（axios 默认 transformRequest 已序列化为 JSON 字符串） */
export function postBody(config: InternalAxiosRequestConfig | undefined): unknown {
  return JSON.parse(String(config?.data ?? 'null'))
}

/** 花名册导入上传夹具（对齐 element-plus UploadFile 契约，仅 handleImport 消费 raw.name） */
export function createUploadFileFixture(name: string): UploadFile {
  return {
    uid: 1,
    name,
    status: 'ready',
    raw: Object.assign(new File([], name), { uid: 1 })
  }
}
