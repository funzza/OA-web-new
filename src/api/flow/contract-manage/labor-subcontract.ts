/**
 * 劳务分包合同流程（/flow/LaborSubcontract）接口防腐层与 Word 安全导出（任务卡 T-0100）
 *
 * 三方源码穿透依据（只读）：
 * - 旧前端：
 *   - frontend/src/views/flow/form/contract_generate/LaborSubcontract.vue:1973,1988,2071,2119
 *   - frontend/src/common/js/utils/util.js:488-511
 * - 后端（只读）：
 *   - modules/busi/controller/LaborSubcontractController.java:15-43
 *   - modules/busi/service/impl/ContractLaborsubServiceImpl.java:38-109
 *   - modules/busi/domain/ContractLaborsub.java:6-439
 *   - resources/mapper/busi/ContractLaborsubMapper.xml:4-104
 *   - modules/documentGenerate/controller/ContractGenerateController.java:15-31
 *   - modules/documentGenerate/utils/GenerateUtil.java:24-108
 *   - config/ShiroConfig.java:52-109
 *
 * 安全与平台解耦约束：
 * - 严禁使用 URL 查询串携带登录凭据或业务层裸调 ObjectURL / `<a download>`；
 * - Word 导出统一经 `@/core/http` 的 `downloadBlob`（Header 自动携带 Token、响应 JSON 错误自动转 BusinessError）
 *   获取二进制流后，交由 `@/core/platform/file` 的 `saveBlob` 异步保存；
 * - 流程读写接口经 `transformResponse` 在 `JSON.parse` 前保护超安全整数 64 位雪花 ID 精度。
 */

import { downloadBlob, http } from '@/core/http'
import { saveBlob } from '@/core/platform/file'
import type { OaEmptyResult } from '@/types/api'
import type {
  LaborSubcontractDetail,
  LaborSubcontractSavePayload,
  LaborSubcontractWordExportResult,
  LaborSubcontractWordParams
} from './labor-subcontract-types'

export * from './labor-subcontract-types'

const DEFAULT_WORD_FILENAME = '劳务分包合同.doc'
const JSON_STRING_OR_NUMBER_RE = /"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g

/**
 * 在 Axios `JSON.parse` 之前扫描原始 JSON 文本，将双引号字符串之外的超安全整数（如 19 位雪花 ID）
 * 改写为十进制字符串字面量，防止 JS IEEE-754 双精度浮点静默舍入截断主键。
 * 模块私有：切勿导出，避免影响 API 导出锚点清单。
 */
function parseJsonPreservingLongIds(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw
  if (!raw.trim()) return raw
  const rewritten = raw.replace(JSON_STRING_OR_NUMBER_RE, (token) => {
    if (token.startsWith('"')) return token
    if (/^-?\d+$/.test(token) && !Number.isSafeInteger(Number(token))) {
      return `"${token}"`
    }
    return token
  })
  try {
    return JSON.parse(rewritten)
  } catch {
    return raw
  }
}

/**
 * 归一化 Word 导出文件名：若调用方传入自定义文件名则优先采用并补齐 .doc 后缀；
 * 若后端仅返回写死的泛用占位名 `document.doc` 则回退为清晰的中文默认文件名。
 */
function resolveExportFilename(serverFilename: string, customFilename?: string): string {
  const trimmedCustom = customFilename?.trim()
  if (trimmedCustom) {
    return /\.docx?$/i.test(trimmedCustom) ? trimmedCustom : `${trimmedCustom}.doc`
  }
  const trimmedServer = serverFilename.trim()
  if (trimmedServer && trimmedServer.toLowerCase() !== 'document.doc') {
    return trimmedServer
  }
  return DEFAULT_WORD_FILENAME
}

/**
 * 获取劳务分包合同流程详情
 * 路径：GET /busi/laborSubcontractController/info，Query `{ wfInstId }`
 * 后端：LaborSubcontractController.java:32-35、ContractLaborsubServiceImpl.java:71-78、ContractLaborsubMapper.xml:93-103
 * @backend-debt(BD-289) LaborSubcontractController 路由含 Controller 后缀，ContractLaborsub 缺 5 张明细子表入库存储、gcmcGcmcjhtd 与 Word DTO 命名割裂；ContractLaborsubMapper.xml:93-103 走 resultType+a.*，仅 BaseResultMap 未显式映射 htqdrq
 * @backend-debt(BD-001) Jackson2Object 全局将 null 序列化为空字符串 ""，空响应归一为空对象
 * @backend-debt(BD-004) 64 位雪花主键 wfInstId/entId/applyMan 以 JSON number 裸返，已由 transformResponse 在解析前保位为字符串
 * @security-debt(SEC-284) ShiroConfig.java:107 仅提供全局登录认证，GET /busi/laborSubcontractController/info 缺 @RequiresPermissions 业务授权及参与人/ent_id 归属校验，存在跨单越权读取（IDOR）
 */
export async function getLaborSubcontractInfoApi(
  wfInstId: number | string
): Promise<LaborSubcontractDetail> {
  const res = await http.request<LaborSubcontractDetail | OaEmptyResult>({
    method: 'GET',
    url: '/busi/laborSubcontractController/info',
    params: { wfInstId },
    transformResponse: [parseJsonPreservingLongIds]
  })
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 保存劳务分包合同流程草稿
 * 路径：POST /busi/laborSubcontractController/save，返回 wfInstId（number | string）
 * 后端：LaborSubcontractController.java:22-25、ContractLaborsubServiceImpl.java:39-67
 * @backend-debt(BD-289) ContractLaborsubServiceImpl.doSave 缺 @Transactional 与请求体空指针判空，5 张动态明细表未入库且路由含 Controller 后缀
 * @backend-debt(BD-004) 返回的 64 位雪花 wfInstId 以 JSON number 裸返，已由 transformResponse 在解析前保位为字符串
 * @security-debt(SEC-284) ShiroConfig.java:107 仅提供全局登录认证，POST /busi/laborSubcontractController/save 缺 @RequiresPermissions 业务授权及参与人/ent_id 归属校验，存在跨单篡改风险
 */
export function saveLaborSubcontractApi(
  payload: LaborSubcontractSavePayload
): Promise<number | string> {
  return http.request<number | string>({
    method: 'POST',
    url: '/busi/laborSubcontractController/save',
    data: payload,
    transformResponse: [parseJsonPreservingLongIds]
  })
}

/**
 * 提交劳务分包合同流程（保存并驱动审批）
 * 路径：POST /busi/laborSubcontractController/submit，返回 wfInstId（number | string）
 * 后端：LaborSubcontractController.java:27-30、ContractLaborsubServiceImpl.java:39-67
 * @backend-debt(BD-289) ContractLaborsubServiceImpl.doSave 缺 @Transactional 与服务端业务校验，路由含 Controller 后缀
 * @backend-debt(BD-004) 返回的 64 位雪花 wfInstId 以 JSON number 裸返，已由 transformResponse 在解析前保位为字符串
 * @security-debt(SEC-284) ShiroConfig.java:107 仅提供全局登录认证，POST /busi/laborSubcontractController/submit 缺 @RequiresPermissions 业务授权及参与人/ent_id 归属校验，存在越权提交流程风险
 */
export function submitLaborSubcontractApi(
  payload: LaborSubcontractSavePayload
): Promise<number | string> {
  return http.request<number | string>({
    method: 'POST',
    url: '/busi/laborSubcontractController/submit',
    data: payload,
    transformResponse: [parseJsonPreservingLongIds]
  })
}

export interface ExportLaborSubcontractWordOptions {
  /** 是否在拿到 Blob 后立即触发 saveBlob（默认 true；传 false 可在外部完成跨单代际校验后再自行调 saveBlob） */
  autoSave?: boolean
}

/**
 * 生成并异步保存劳务分包合同 Word 文档（.doc）
 * 路径：POST /contract/generate/laborSubcontract，JSON Body 为 LaborSubcontractWordParams
 * 后端：ContractGenerateController.java:21-29、GenerateUtil.java:65-108
 * 认证方式：经 Axios 拦截器在请求 Header 自动携带 Token（旧前端 util.js:488 postDownload 已走请求头传 token，历史查询串凭据位于注释中）。
 * @backend-debt(BD-290) ContractGenerateController 经 GenerateUtil 硬编码源码目录加载 FTL、每次请求重建 Configuration 同步阻塞渲染、未对 XML 特殊字符转义且写死响应文件名 document.doc（旧 util.js:488 postDownload 已走请求头 token，查询串凭据位于注释中）
 * @security-debt(SEC-284) ShiroConfig.java:107 仅提供全局登录认证，POST /contract/generate/laborSubcontract 缺 @RequiresPermissions 业务授权与单据归属校验，且无请求体大小限制与模板 XML 转义，存在同步阻塞 DoS 与 XML 注入面
 */
export async function exportLaborSubcontractWordApi(
  params: LaborSubcontractWordParams,
  customFilename?: string,
  options?: ExportLaborSubcontractWordOptions
): Promise<LaborSubcontractWordExportResult> {
  const result = await downloadBlob(
    '/contract/generate/laborSubcontract',
    undefined,
    DEFAULT_WORD_FILENAME,
    {
      method: 'POST',
      data: params
    }
  )
  const filename = resolveExportFilename(result.filename, customFilename)
  if (options?.autoSave !== false) {
    await saveBlob(result.blob, filename)
  }
  return {
    blob: result.blob,
    filename
  }
}
