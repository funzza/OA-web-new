/**
 * 信息发布类流程表单接口（任务卡 T-0046）
 * 覆盖 NewsContent 体系 8 条路由（/flow/news、/flow/incom、/flow/announce、
 * /flow/cahier、/flow/culture、/flow/notice、/flow/processexplain、/flow/rules）
 * 与红头文件流程（/flow/redheadfile）共用的 /busi/info/* 契约。
 *
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/publish_info/NewsContent.vue:685,692,711,831,952,998
 *   （pageMod / getMod / saveMod / info / save / submit）
 * - src/views/flow/form/publish_info/RedHeadFile.vue:698,705,719,745,865,982,1025,1261
 *   （pageMod / getMod / officialWord/info / saveMod / info / save / submit / generate/fullWord）
 * 对照后端：
 * - InfoController.java:65-107（/busi/info/save、/submit、/info、/generate/fullWord）
 * - WfInfoMsg.java:19-25、StmInfo.java:9-123、StmInfoExtend.java:13-19、WfBaseMsg.java:13-19
 *
 * 复用既有 api 模块（只读引用，严禁修改，不重复造薄封装）：
 * - 模板管理：@/api/info 的 pageInfoModApi / getInfoModApi / saveInfoModApi
 * - 发文字号（机关代字）：@/api/info 的 pageOfficialWordApi
 * - 字典（新闻类型 newsType / 推广平台 promPlatform）：@/api/sys/dict 的 getSmDictValByKeyCodeApi
 * - 机构树：@/api/sys/org 的 getOrgTreeApi
 * - 员工分页：@/api/staff 的 pageStaffApi
 * - 附件上传/预览/下载：@/api/file 与 @/api/file-url
 */

import { http } from '@/core/http'
import type { UploadedFileItem } from '@/api/file'
import type { OaEmptyResult } from '@/types/api'
import { createFlowFormApi, type FlowFormApi } from '@/api/flow/form-factory'

/** 流程基础信息载荷（WfBaseMsg.java:13-19；旧 getUploadData 的 wfBaseMsg 段） */
export interface PublishInfoWfBaseMsg {
  wfInstId?: number | string
  wfId?: number | string
  wfTitle?: string
  importance?: number | string
  nextStaffId?: number | string
  isHide?: number | string
}

/**
 * 信息实体（StmInfo.java + StmInfoExtend.java 全字段）
 * 详情回填与提交 info 段共用；issueMan/issueManName 由后端在新增时覆写
 */
export interface PublishInfoEntity {
  infoId?: number | string
  wfInstId?: number | string
  entId?: number | string
  bigCate?: number | string
  smallCate?: number | string
  infoTitle?: string
  importance?: number | string
  issueDate?: number | string
  issueMan?: number | string
  issueManName?: string
  issueOrgName?: string
  bigCateName?: string
  remark?: string
  createTime?: number | string
  deleteMark?: number | string
  finishState?: number | string
  finishTime?: number | string
  newsType?: string | number
  newsTypeName?: string
  promPlatform?: string
  promPlatformName?: string
  infoDetail?: string
  /** 机关代字 ID（红头文件） */
  wordId?: number | string
  /** 发文字号（红头文件，董事长审批通过后由后端生成） */
  fullWord?: string
  /** 机关代字文本（StmInfoExtend.java:19，详情回显用） */
  word?: string
}

/** 接收人项（StmInfoUser 投影：userId/staffId/staffName，StmInfoServiceImpl.java:351-353） */
export interface PublishInfoReceiveItem {
  userId?: number | string
  staffId?: number | string
  staffName?: string
}

/** 机构项（SmOrg 投影：orgId/orgName，StmInfoServiceImpl.java:335-336） */
export interface PublishInfoOrgItem {
  orgId?: number | string
  orgName?: string
}

/** 详情响应（WfInfoMsg.java:19-25；GET /busi/info/info 的 data） */
export interface PublishInfoDetailData {
  info?: PublishInfoEntity
  wfBaseMsg?: PublishInfoWfBaseMsg
  orgs?: PublishInfoOrgItem[]
  receives?: PublishInfoReceiveItem[]
  fileInfos?: UploadedFileItem[]
}

/**
 * 保存/提交请求体中的 info 段
 * 对照 NewsContent.vue:896-907 与 RedHeadFile.vue:928-941（wordId/fullWord 仅红头文件）
 */
export interface PublishInfoSubmitEntity {
  infoId?: number | string
  wfInstId?: number | string
  entId?: number | string
  bigCate?: number | string
  infoTitle?: string
  importance?: number | string
  infoDetail?: string
  newsType?: string | number
  promPlatform?: string
  remark?: string
  wordId?: number | string
  fullWord?: string
}

/**
 * 保存/提交请求体（WfInfoMsg）
 * 注意：旧代码 params.orgs 一行已注释（NewsContent.vue:925、RedHeadFile.vue:955），
 * 后端 orgs 持久化亦整体注释（StmInfoServiceImpl.java:182-209），按接口契约零改动原则不发送 orgs
 */
export interface PublishInfoSaveSubmitPayload {
  fileInfos?: UploadedFileItem[]
  wfBaseMsg?: PublishInfoWfBaseMsg
  info?: PublishInfoSubmitEntity
  receives?: PublishInfoReceiveItem[]
}

/**
 * 标准三件套工厂实例（info/save/submit 路径与 InfoController.java:65-94 一致）
 * @backend-debt(BD-300) InfoController 权限注解被注释屏蔽、orgs 死代码残留、8 类公告共用单套 bigCate
 * @security-debt(SEC-300)
 */
export const publishInfoFlowApi: FlowFormApi<
  PublishInfoDetailData,
  PublishInfoSaveSubmitPayload,
  number | string
> = createFlowFormApi<PublishInfoDetailData, PublishInfoSaveSubmitPayload, number | string>(
  '/busi/info'
)

/**
 * 获取信息发布详情（按流程实例）
 * 路径：GET /busi/info/info?wfInstId=
 * 对照 NewsContent.vue:831 与 InfoController.java:90-94
 * @backend-debt(BD-300)
 * @security-debt(SEC-300)
 */
export function getPublishInfoApi(wfInstId: number | string): Promise<PublishInfoDetailData> {
  return publishInfoFlowApi.getInfo(wfInstId)
}

/**
 * 保存信息发布（返回流程实例 ID）
 * 路径：POST /busi/info/save
 * 对照 NewsContent.vue:952 与 InfoController.java:65-69
 * @backend-debt(BD-300)
 */
export function savePublishInfoApi(
  payload: PublishInfoSaveSubmitPayload
): Promise<number | string> {
  return publishInfoFlowApi.save(payload)
}

/**
 * 提交信息发布（保存并启动/流转流程）
 * 路径：POST /busi/info/submit
 * 对照 NewsContent.vue:998 与 InfoController.java:76-82（后端强制校验 infoTitle 非空）
 * @backend-debt(BD-300)
 */
export function submitPublishInfoApi(
  payload: PublishInfoSaveSubmitPayload
): Promise<number | string> {
  return publishInfoFlowApi.submit(payload)
}

/**
 * 红头文件生成发文字号并保存
 * 路径：GET /busi/info/generate/fullWord?infoId=
 * 对照 RedHeadFile.vue:1261 与 InfoController.java:99-107
 * 注意：后端返回 Result.success() 无数据体，res.data 为 null（已登记核对表遗留观察项）
 * @backend-debt(BD-301) 误用 GET 执行不可逆文号自增写库、不验 entId 与环节、infoId 不存在 NPE 且不回传 fullWord
 * @security-debt(SEC-300)
 */
export function generateFullWordApi(infoId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/busi/info/generate/fullWord', { infoId })
}
