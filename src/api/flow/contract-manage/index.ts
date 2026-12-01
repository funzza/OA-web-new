/**
 * 合同管理流程接口防腐层（任务卡 T-0099）
 * 覆盖路由：
 * - /flow/contractcachetapplynew（合同用章申报审批备案新版，承接 8 类自营/合作合同流程）
 * - /flow/AlterationOfContract（合同变更流程）
 *
 * 三方源码穿透依据：
 * - 旧前端：
 *   - ContractCachetApplyNew.vue:1146,1433,1458,1619,1632,1645,1663,1674
 *   - AlterationOfContract.vue:575,799,809,817,865,901,958
 *   - store/modules/flow/form/admin_office/index.js:105-118
 * - 后端（只读）：
 *   - modules/busi/controller/PccRecordController.java:66-97,152-216
 *   - modules/busi/service/impl/StmPccRecordServiceImpl.java:78-249,326-501
 *   - modules/busi/controller/ProjectContractChangeController.java:23-55
 *   - modules/busi/service/impl/ProjectContractChangeServiceImpl.java:58-242
 *   - modules/project/controller/ProjectContractController.java:240-245
 *   - modules/esign/controller/EsignFlowController.java:62-75,130-146
 *
 * 门禁合规：本文件位于 src/api/，是唯一允许引入 @/core/http 的目录之一（D18）。
 */

import { http } from '@/core/http'
import type { OaEmptyResult } from '@/types/api'
import type { SignFlowDetail } from '@/api/signature'
import type {
  ContractAttachFileItem,
  ContractCachetNewDetail,
  ContractCachetNewSavePayload,
  ContractChangeDetail,
  ContractChangeOptionItem,
  ContractChangeSavePayload,
  ProjectContractStats
} from './types'

export * from './types'
export * from './labor-subcontract'
export { getEsignEnableStatusApi, pageSealSettingApi } from '@/api/signature'
export { pageProjectBillMaterialGroupApi } from '@/api/project/core'

/**
 * 归一化后端 `@RequestBody String wfInstId` 裸数值请求体
 * 后端 PccRecordController.java:205,212 直接调 `Long.valueOf(wfInstId)` 且不做去引号处理：
 * 对字符串做 trim 保留纯数字文本（Axios 1.x 对纯数字串按合法 JSON 数字字面量直发无双引号，
 * 既避免 64 位雪花 ID 经 JS Number 精度丢失，也杜绝带引号触发后端 NumberFormatException）。
 */
function normalizeRawLongScalarBody(id: number | string): number | string {
  return typeof id === 'string' ? id.trim() : id
}

/* ------------------------------------------------------------------ */
/* 一、合同用章申报审批备案新版（/busi/pccrecord/{info,save,submit}）    */
/* ------------------------------------------------------------------ */

/**
 * 获取合同用章申报审批备案新版详情
 * 路径：GET /busi/pccrecord/info，Query `{ wfInstId }`
 * 后端：PccRecordController.java:93-97、StmPccRecordServiceImpl.java:231-249
 * @backend-debt(BD-280) PccRecordController 读写全裸 0 权限与参与人校验，详情 N+1 查附件用印列表
 * @backend-debt(BD-001) Jackson2Object 全局将 null 序列化为空字符串 ""
 * @backend-debt(BD-004) 64 位雪花主键 wfInstId/projectId/fileId 以 JSON number 裸返
 * @security-debt(SEC-280) GET /busi/pccrecord/info 缺权限注解与参与人/租户校验，存在跨单 IDOR
 */
export async function getContractCachetNewInfoApi(
  wfInstId: number | string
): Promise<ContractCachetNewDetail> {
  const res = await http.get<ContractCachetNewDetail | OaEmptyResult>('/busi/pccrecord/info', {
    wfInstId
  })
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 保存合同用章申报审批备案新版草稿
 * 路径：POST /busi/pccrecord/save，返回 wfInstId（number | string）
 * 后端：PccRecordController.java:66-71、StmPccRecordServiceImpl.java:78-229
 * 防御：强制保证 fileInfos 与 fileSealList 为非空数组，规避后端 :87,:155,:211 空指针 500。
 * @backend-debt(BD-280) StmPccRecordServiceImpl 对 fileInfos/fileSealList 缺判空触发 NPE 且更新采用全删重插
 * @backend-debt(BD-004) 返回的 64 位雪花 wfInstId 以 JSON number 裸返
 * @security-debt(SEC-280) POST /busi/pccrecord/save 权限注解被注释屏蔽，缺参与人与 ent_id 校验
 */
export function saveContractCachetNewApi(
  payload: ContractCachetNewSavePayload
): Promise<number | string> {
  const safePayload: ContractCachetNewSavePayload = {
    ...payload,
    fileInfos: Array.isArray(payload.fileInfos) ? payload.fileInfos : [],
    fileSealList: Array.isArray(payload.fileSealList) ? payload.fileSealList : []
  }
  return http.post<number | string>('/busi/pccrecord/save', safePayload)
}

/**
 * 提交合同用章申报审批备案新版（保存并驱动流程）
 * 路径：POST /busi/pccrecord/submit，返回 wfInstId（number | string）
 * 后端：PccRecordController.java:79-86、StmPccRecordServiceImpl.java:78-229
 * @backend-debt(BD-280) StmPccRecordServiceImpl 对 fileInfos/fileSealList 缺判空触发 NPE，submit 服务端必填校验被注释
 * @backend-debt(BD-004) 返回的 64 位雪花 wfInstId 以 JSON number 裸返
 * @security-debt(SEC-280) POST /busi/pccrecord/submit 权限注解被注释屏蔽，缺参与人与 ent_id 校验
 */
export function submitContractCachetNewApi(
  payload: ContractCachetNewSavePayload
): Promise<number | string> {
  const safePayload: ContractCachetNewSavePayload = {
    ...payload,
    fileInfos: Array.isArray(payload.fileInfos) ? payload.fileInfos : [],
    fileSealList: Array.isArray(payload.fileSealList) ? payload.fileSealList : []
  }
  return http.post<number | string>('/busi/pccrecord/submit', safePayload)
}

/* ------------------------------------------------------------------ */
/* 二、合同变更辅助读接口（/busi/pccrecord/{getAllContract,get*File}）   */
/* ------------------------------------------------------------------ */

/**
 * 按项目查询可发起变更的有效合同清单
 * 路径：POST /busi/pccrecord/getAllContract，JSON Body `{ projectId }`
 * 后端：PccRecordController.java:152-200、StmPccRecordMapper.xml:195-210
 * @backend-debt(BD-286) 合同变更辅助读接口误用 POST + Map<String,String> 裸 Long.parseLong 且缺租户过滤
 * @backend-debt(BD-001) 空结果经 null -> "" 序列化风险由本防腐层统一归一为 []
 * @backend-debt(BD-004) contractId 以 JSON number 裸返
 * @backend-debt(BD-005) PccRecordController.java:163 裸调 Long.parseLong(filter.get("projectId")) 遇空即 500
 * @backend-debt(BD-006) 纯只读下拉列表查询误用 POST JSON
 * @security-debt(SEC-280) POST /busi/pccrecord/getAllContract 零权限注解与 ent_id 校验，可跨租户枚举项目合同
 */
export async function listProjectContractsForChangeApi(
  projectId: number | string
): Promise<ContractChangeOptionItem[]> {
  const res = await http.post<ContractChangeOptionItem[] | OaEmptyResult>(
    '/busi/pccrecord/getAllContract',
    { projectId: String(projectId) }
  )
  return Array.isArray(res) ? res : []
}

/**
 * 查询原合同未签章附件列表（请求体为裸 wfInstId 字符串）
 * 路径：POST /busi/pccrecord/getContractFile，Body 为裸 wfInstId（对齐旧 AlterationOfContract.vue:809）
 * 后端：PccRecordController.java:205-210（@RequestBody String wfInstId + Long.valueOf(wfInstId)）
 * @backend-debt(BD-286) 纯只读接口误用 POST `@RequestBody String wfInstId` 裸串并直调 Long.valueOf 无去引号与判空保护
 * @backend-debt(BD-001) 空结果兼容归一为 []
 * @backend-debt(BD-004) 返回的 fileId 以 JSON number 裸返
 * @backend-debt(BD-006) 只读查询误用 POST 裸标量请求体
 * @security-debt(SEC-280) POST /busi/pccrecord/getContractFile 零权限与参与人/租户校验，可凭 wfInstId 越权拉取他人合同原件元数据
 */
export async function getContractOriginalFilesApi(
  wfInstId: number | string
): Promise<ContractAttachFileItem[]> {
  const res = await http.post<ContractAttachFileItem[] | OaEmptyResult>(
    '/busi/pccrecord/getContractFile',
    normalizeRawLongScalarBody(wfInstId)
  )
  return Array.isArray(res) ? res : []
}

/**
 * 查询原合同已签章附件列表（请求体为裸 wfInstId 字符串）
 * 路径：POST /busi/pccrecord/getSignedFile，Body 为裸 wfInstId（对齐旧 AlterationOfContract.vue:817）
 * 后端：PccRecordController.java:212-216（@RequestBody String wfInstId + Long.valueOf(wfInstId)）
 * @backend-debt(BD-286) 纯只读接口误用 POST `@RequestBody String wfInstId` 裸串并直调 Long.valueOf 无去引号与判空保护
 * @backend-debt(BD-001) 空结果兼容归一为 []
 * @backend-debt(BD-004) 返回的 fileId 以 JSON number 裸返
 * @backend-debt(BD-006) 只读查询误用 POST 裸标量请求体
 * @security-debt(SEC-280) POST /busi/pccrecord/getSignedFile 零权限与参与人/租户校验，可跨单调取已盖章商业合同文件元数据
 */
export async function getContractSignedFilesApi(
  wfInstId: number | string
): Promise<ContractAttachFileItem[]> {
  const res = await http.post<ContractAttachFileItem[] | OaEmptyResult>(
    '/busi/pccrecord/getSignedFile',
    normalizeRawLongScalarBody(wfInstId)
  )
  return Array.isArray(res) ? res : []
}

/* ------------------------------------------------------------------ */
/* 三、合同变更流程（/busi/projectContractChange/{info,save,submit}）    */
/* ------------------------------------------------------------------ */

/**
 * 获取合同变更流程详情
 * 路径：GET /busi/projectContractChange/info，Query `{ wfInstId }`
 * 后端：ProjectContractChangeController.java:33-36、ProjectContractChangeServiceImpl.java:181-234
 * @backend-debt(BD-287) getInfo 对 contractChangeExtend/pccRecord 缺判空易抛 NPE 且循环 N+1 查询附件用印
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 容错归一为空对象
 * @backend-debt(BD-004) 64 位雪花主键以 JSON number 裸返
 * @security-debt(SEC-282) GET /busi/projectContractChange/info 零权限注解与参与人/ent_id 校验，存在跨单 IDOR
 */
export async function getContractChangeInfoApi(
  wfInstId: number | string
): Promise<ContractChangeDetail> {
  const res = await http.get<ContractChangeDetail | OaEmptyResult>(
    '/busi/projectContractChange/info',
    { wfInstId }
  )
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 保存合同变更流程草稿
 * 路径：POST /busi/projectContractChange/save，返回 wfInstId（number | string）
 * 后端：ProjectContractChangeController.java:28-31,49-54、ProjectContractChangeServiceImpl.java:58-178
 * 防御：恒传 attaches/fileSealList 非空数组，规避 saveAttaches:139,160 NPE。
 * @backend-debt(BD-287) doSave 缺失 @Transactional、doUpdate 双重删附件且空列表触发 deleteByIds("") 异常、saveAttaches 缺判空 NPE、草稿保存即提前锁死原合同 change_lock
 * @backend-debt(BD-004) 返回的 wfInstId 以 JSON number 裸返
 * @backend-debt(BD-008) 附件与用印记录采用物理全删重插反模式
 * @security-debt(SEC-282) POST /busi/projectContractChange/save 零权限与租户归属校验，可跨租户锁死任意有效合同
 */
export function saveContractChangeApi(
  payload: ContractChangeSavePayload
): Promise<number | string> {
  const safePayload: ContractChangeSavePayload = {
    ...payload,
    attaches: Array.isArray(payload.attaches) ? payload.attaches : [],
    fileSealList: Array.isArray(payload.fileSealList) ? payload.fileSealList : []
  }
  return http.post<number | string>('/busi/projectContractChange/save', safePayload)
}

/**
 * 提交合同变更流程（保存并驱动审批）
 * 路径：POST /busi/projectContractChange/submit，返回 wfInstId（number | string）
 * 后端：ProjectContractChangeController.java:23-26,49-54、ProjectContractChangeServiceImpl.java:58-178
 * @backend-debt(BD-287) doSave 缺失 @Transactional、doUpdate 删附件空串风险、saveAttaches 对 attaches/fileSealList 缺判空 NPE
 * @backend-debt(BD-004) 返回的 wfInstId 以 JSON number 裸返
 * @backend-debt(BD-008) 附件与用印记录采用物理全删重插反模式
 * @security-debt(SEC-282) POST /busi/projectContractChange/submit 零权限注解与 contractId 租户归属校验
 */
export function submitContractChangeApi(
  payload: ContractChangeSavePayload
): Promise<number | string> {
  const safePayload: ContractChangeSavePayload = {
    ...payload,
    attaches: Array.isArray(payload.attaches) ? payload.attaches : [],
    fileSealList: Array.isArray(payload.fileSealList) ? payload.fileSealList : []
  }
  return http.post<number | string>('/busi/projectContractChange/submit', safePayload)
}

/* ------------------------------------------------------------------ */
/* 四、项目合同统计与签章流详情（getContractStats / esignFlow）           */
/* ------------------------------------------------------------------ */

/**
 * 查询项目已通过审核与待审核合同汇总统计
 * 路径：POST /project/contract/getContractStats，JSON Body `{ projectId }`
 * 后端：ProjectContractController.java:240-245、StmPccRecordServiceImpl.java:326-501、ProjectContractStats.java:12-140
 * @backend-debt(BD-288) 统计接口误用 POST Map 且对 contractBigCategory/changePrice 缺判空易 NPE、待审批含金额分支漏计数（:459-463）、无合同时构造器漏初始化 validContractsTotalAmount
 * @backend-debt(BD-001) 空响应与未初始化 BigDecimal 字段经 null -> "" 序列化风险由调用侧安全解析
 * @backend-debt(BD-005) ProjectContractController.java:243 裸调 Long.valueOf(params.get("projectId").toString())
 * @backend-debt(BD-006) 纯只读统计查询误用 POST Map<String, Object>
 * @security-debt(SEC-283) POST /project/contract/getContractStats 零权限注解与 ent_id 校验，可越权遍历全企项目合同金额统计
 */
export async function getProjectContractStatsApi(
  projectId: number | string
): Promise<ProjectContractStats> {
  const res = await http.post<ProjectContractStats | OaEmptyResult>(
    '/project/contract/getContractStats',
    { projectId }
  )
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 按 OA 流程实例 ID 查询电子签章流程详情
 * 路径：GET /esignFlow/signFlowDetailByWfInstId，Query `{ wfInstId }`
 * 后端：EsignFlowController.java:62-69,130-146
 * @backend-debt(BD-288) EsignFlowController.java:66-67 未对 esignFileCache 判空，无签章缓存时直接抛 NPE 500
 * @backend-debt(BD-001) 异常空响应兼容归一为空对象
 * @security-debt(SEC-283) GET /esignFlow/signFlowDetailByWfInstId 零权限与参与人/租户校验，可跨单泄露签署人手机号与合同原件
 */
export async function getContractSignFlowDetailByWfInstIdApi(
  wfInstId: number | string
): Promise<SignFlowDetail> {
  const res = await http.get<SignFlowDetail | OaEmptyResult>(
    '/esignFlow/signFlowDetailByWfInstId',
    { wfInstId }
  )
  return typeof res === 'object' && res !== null ? res : {}
}

/**
 * 按附件 fileId 查询电子签章流程详情
 * 路径：GET /esignFlow/signFlowDetailByFileId，Query `{ fileId }`
 * 后端：EsignFlowController.java:71-75,130-146
 * @backend-debt(BD-288) EsignFlowController.java:73-74 未对 esignFileCache 判空，无签章缓存时直接抛 NPE 500
 * @backend-debt(BD-001) 异常空响应兼容归一为空对象
 * @security-debt(SEC-283) GET /esignFlow/signFlowDetailByFileId 零权限与参与人/租户校验，可遍历 fileId 泄露签署人手机号与合同原件
 */
export async function getContractSignFlowDetailByFileIdApi(
  fileId: number | string
): Promise<SignFlowDetail> {
  const res = await http.get<SignFlowDetail | OaEmptyResult>('/esignFlow/signFlowDetailByFileId', {
    fileId
  })
  return typeof res === 'object' && res !== null ? res : {}
}
