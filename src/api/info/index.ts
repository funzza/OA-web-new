/**
 * 信息管理与寻呼消息中心模块接口（任务卡 T-0020 / T-0062 / T-0077 强类型防腐收口）
 * 覆盖路由：/info、/info/index、/info/manage、/info/detail、/info/update、
 * /info/mod、/info/commmanage、/info/commpublish、/info/unreadmsg、/info/officialDocument
 * 对照旧前端（只读基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/info/Index.vue:94-104,186-211（信息列表查询参数与重置）
 * - src/views/info/manage/Index.vue:109-118,223-235（信息管理查询参数）
 * - src/views/info/detail/Index.vue:86-144（三合一详情分支）
 * - src/views/info/update/Index.vue:376-463（信息修改加载与保存载荷）
 * - src/views/info/mod/Index.vue:165-169,206-219,350-363（模板管理）
 * - src/views/info/comm/publish/Commmanage.vue:91-99,223-241,339-369（消息管理）
 * - src/views/info/comm/publish/index.vue:106-124,200-211,251-267（寻呼发布）
 * - src/views/info/comm/publish/UnReadMsg.vue:130-170（未读消息）
 * - src/views/info/officialDocument/officialDocument.vue:156-262,285-293（发文字号）
 * 对照后端：
 * - InfoController.java:90-94,117-182,196-237（/busi/info/*）
 * - StmInfoServiceImpl.java:153-475、DefInfoModServiceImpl.java:52-167
 * - MsgController.java:46-143（/msg/*）、StmMsgServiceImpl.java:149-368
 * - OfficeGenerationWordController.java:25-76、OfficeGenerationWordServiceImpl.java:43-80
 *
 * 未迁移说明：旧 store/modules/info/comm/index.js:17 的 /msg/receiveUserTree 在后端
 * MsgController 中不存在，且旧前端 publish/index.vue 仅 mapActions 声明、无任何调用方，属死代码（D17）。
 */

import { http } from '@/core/http'
import type { OaEmptyResult, PageResult } from '@/types/api'
import type {
  InfoDetailData,
  InfoListItem,
  InfoModItem,
  InfoModPageParams,
  InfoModSaveResult,
  InfoPageParams,
  InfoUpdatePayload,
  MsgDetailItem,
  MsgListItem,
  MsgPageParams,
  OfficialWordPageParams,
  OfficialWordPageResult,
  OfficialWordSavePayload,
  SendMsgPayload
} from './types'

export * from './types'

/* ------------------------------------------------------------------ */
/* 一、信息列表 / 信息管理（/busi/info/pageInfo、removeInfo、info、updateInfo） */
/* ------------------------------------------------------------------ */

/**
 * 分页查询信息
 * 路径：POST /busi/info/pageInfo
 * 对照旧 store/modules/info/index.js:16-18 与 InfoController.java:196-212
 * @backend-debt(BD-005) InfoController.pageInfo 接收 @RequestBody Map<String, String> 并调 Integer.valueOf，空串即抛 500
 * @backend-debt(BD-006) 纯只读分页查询误用 POST Map 弱契约
 * @backend-debt(BD-011) /info/index 历史契约传毫秒时间戳而 StmInfoMapper.xml:77-83 按 Date_Format 字符串区间比较（LI-097①）
 * @backend-debt(BD-185) InfoController.java:206 硬编码覆盖 `finishState = FINISH` 吞掉客户端筛选，且 StmInfoServiceImpl.java:410-415 逐行 N+1 调 getWfBaseMsg 叠加 StmInfoMapper.xml:34-36 三重标量子查询
 * @security-debt(SEC-186) /busi/info/pageInfo 缺失 @RequiresPermissions 注解
 */
export function pageInfoApi(params?: InfoPageParams): Promise<PageResult<InfoListItem>> {
  return http.post<PageResult<InfoListItem>>('/busi/info/pageInfo', params)
}

/**
 * 删除信息（请求体为 infoId 数组，成功返回无参 Result.success()）
 * 路径：POST /busi/info/removeInfo
 * 对照旧 manage/Index.vue:282-301 与 InfoController.java:220-225
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 绑定裸主键数组 List<Long>
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-186) StmInfoServiceImpl.java:427-433 逐条 selectByPrimaryKey 未做空值与 ent_id 校验（不存在时直接 NPE 500）
 * @security-debt(SEC-186) InfoController.java:221 将 `@RequiresPermissions("busi:info:remove")` 注释屏蔽，任意登录用户可批量软删企业公告
 */
export function removeInfoApi(infoIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/info/removeInfo', infoIds)
}

/**
 * 获取信息详情（按流程实例）
 * 路径：GET /busi/info/info
 * 对照旧 store/modules/info/index.js:26-28 与 InfoController.java:90-94
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化污染
 * @backend-debt(BD-186) StmInfoServiceImpl.java:387-389 将发布范围部门与接收人可见性校验整段注释屏蔽，任意 wfInstId 均可拉取未授权范围公告正文
 * @security-debt(SEC-023) GET /busi/info/info 未编写 @RequiresPermissions 注解且无阅读范围拦截
 * @security-debt(SEC-186) 公告富文本 infoDetail 原样落库下发，渲染侧与编辑水合侧须强制经 sanitizeHtml 净化
 */
export function getInfoDetailApi(params: { wfInstId: number | string }): Promise<InfoDetailData> {
  return http.get<InfoDetailData>('/busi/info/info', params)
}

/**
 * 修改信息（成功返回无参 Result.success()）
 * 路径：POST /busi/info/updateInfo
 * 对照旧 update/Index.vue:456-463 与 InfoController.java:232-237（WfInfoMsg 结构）
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-008) StmInfoServiceImpl.updateInfo 对附件与接收人子表执行全删重插，前端须全量回传详情子表
 * @backend-debt(BD-186) StmInfoServiceImpl.java:186-192,471-475 将 stm_info_org 范围更新逻辑注释屏蔽，修改页提交的 orgs 机构范围被静默丢弃
 * @security-debt(SEC-023) InfoController.java:233 注释屏蔽权限注解且前端历史白名单曾放行 /info/update，存在越权篡改公告风险
 * @security-debt(SEC-186) updateInfo 未核验 ent_id 归属且后端 JSON XSS 过滤器失效（关联 SEC-052）
 */
export function updateInfoApi(payload: InfoUpdatePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/info/updateInfo', payload)
}

/* ------------------------------------------------------------------ */
/* 二、信息模板管理（/busi/info/pageMod、getMod、saveMod、updateMod、removeMod） */
/* ------------------------------------------------------------------ */

/**
 * 分页查询信息模板：POST /busi/info/pageMod（InfoController.java:141-153）
 * @backend-debt(BD-005) 接收 @RequestBody Map<String, String> 并调 Integer.valueOf，空串触发 500
 * @backend-debt(BD-006) 纯只读分页查询误用 POST Map
 * @backend-debt(BD-012) 响应行历史错拼字段名 `modifyNanName`（InfoModDto.java:16）
 * @backend-debt(BD-187) DefInfoModMapper.xml:24 锁死错拼别名 `modifyNanName`，且列表与详情接口鉴权全部缺失
 * @security-debt(SEC-186) /busi/info/pageMod 缺失 @RequiresPermissions 注解
 */
export function pageInfoModApi(params?: InfoModPageParams): Promise<PageResult<InfoModItem>> {
  return http.post<PageResult<InfoModItem>>('/busi/info/pageMod', params)
}

/**
 * 获取模板详情：GET /busi/info/getMod（InfoController.java:129-132）
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化污染
 * @backend-debt(BD-187) DefInfoModServiceImpl.java:86-108 未校验模板是否存在及 smFile 是否为空（传入不存在 infoModId 或缺失文件记录即抛 NPE 500），且未验 ent_id
 * @security-debt(SEC-186) /busi/info/getMod 缺失 @RequiresPermissions 注解与跨租户边界校验
 */
export function getInfoModApi(infoModId: number | string): Promise<InfoModItem> {
  return http.get<InfoModItem>('/busi/info/getMod', { infoModId })
}

/**
 * 新增模板：POST /busi/info/saveMod（InfoController.java:117-121）
 * 后端 DefInfoModServiceImpl.saveMod（:52-78，第 53 行已标 @Transactional）返回新建雪花主键 `Long infoModId`
 * @backend-debt(BD-004) 返回 64 位 Long 雪花主键裸 JSON number
 * @backend-debt(BD-187) InfoController.saveMod 直接将含错拼字段 `modifyNanName` 的 `@RequestBody InfoModDto` 绑定入参并裸返雪花 Long（同服务真正漏标 @Transactional 的为 updateMod :142-167）
 * @security-debt(SEC-186) InfoController.java:118 注释屏蔽 `@RequiresPermissions("busi:info:saveMod")`
 */
export function saveInfoModApi(dto: Partial<InfoModItem>): Promise<InfoModSaveResult> {
  return http.post<InfoModSaveResult>('/busi/info/saveMod', dto)
}

/**
 * 修改模板：POST /busi/info/updateMod（InfoController.java:177-182，返回无参 Result.success()）
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-008) DefInfoModServiceImpl.java:152-166 先全删 def_info_mod_attach 再按 attachs 重插，漏传 attachs 将清空附件
 * @backend-debt(BD-187) DefInfoModServiceImpl.updateMod（:142-167）漏标 @Transactional 执行附件子表全删重插，且未校验 infoModId 所属 ent_id
 * @security-debt(SEC-186) InfoController.java:178 注释屏蔽 `@RequiresPermissions("busi:info:updateMod")`
 */
export function updateInfoModApi(dto: Partial<InfoModItem>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/info/updateMod', dto)
}

/**
 * 删除模板（请求体为 infoModId 数组）：POST /busi/info/removeMod（InfoController.java:161-169）
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 接收裸主键数组 List<Long>
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-187) DefInfoModServiceImpl.java:129-135 逐条 selectByPrimaryKey 未判空亦未验 ent_id，ID 不存在即触发 NPE 500
 * @security-debt(SEC-186) InfoController.java:162 注释屏蔽 `@RequiresPermissions("busi:info:removeMod")`
 */
export function removeInfoModApi(infoModIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/busi/info/removeMod', infoModIds)
}

/* ------------------------------------------------------------------ */
/* 三、寻呼消息（/msg/sendMsg、pageMsg、remove、getMsg、readAll）          */
/* ------------------------------------------------------------------ */

/**
 * 发送寻呼消息
 * 路径：POST /msg/sendMsg
 * 对照旧 store/modules/info/comm/index.js:21-23 与 MsgController.java:46-53
 * 后端 StmMsgServiceImpl.sendMsg（:149-224）正常返回新建 `Long msgId`，仅选本人时返回 `null`（序列化为 `""`）
 * @backend-debt(BD-001) 仅选本人早退分支返回 Result.success(null)，序列化为空串 ""
 * @backend-debt(BD-004) 正常分支返回 64 位 Long msgId 裸 number
 * @backend-debt(BD-007) 成功响应在 `Long msgId` 与空串 `""` 间多态漂移（仅选本人时不报错而静默返回 null）
 * @backend-debt(BD-188) StmMsgServiceImpl.java:155-206 混用 userId（from_user_id）与 staffId（stm_msg_receive.to_user_id 实际写入 staffId），导致接收关系表列语义名实倒置（关联 SEC-172）
 */
export function sendMsgApi(payload: SendMsgPayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/msg/sendMsg', payload)
}

/**
 * 分页查询寻呼消息：POST /msg/pageMsg（MsgController.java:63-67）
 * 慢查询交由表格局部 loading 承接，避免全屏遮罩阻塞导航
 * @backend-debt(BD-005) 接收 @RequestBody Map<String, String> 手工拆解分页参数
 * @backend-debt(BD-006) 纯只读分页查询误用 POST 且 Service 方法误加读写 @Transactional
 * @backend-debt(BD-189) StmMsgMapper.xml:31-76,119-162 使用大表 UNION ALL 派生表叠加 GROUP BY msg_id 与 sm_file 标量子查询，实测易触发 20s+ 慢查询阻塞连接池（关联 SEC-172）
 */
export function pageMsgApi(params?: MsgPageParams): Promise<PageResult<MsgListItem>> {
  return http.post<PageResult<MsgListItem>>('/msg/pageMsg', params, { showLoading: false })
}

/**
 * 删除寻呼消息（请求体为 msgId 数组）：POST /msg/remove（MsgController.java:76-81）
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 删除动作误用 POST 接收裸主键数组 List<Long>
 * @backend-debt(BD-007) 删除成功返回空载荷 Result.success()
 * @backend-debt(BD-190) StmMsgServiceImpl.java:284-299 循环遍历 msgIds 时，第 294 行命中首条「收到的消息」执行 rejectMsg 后直接 `return` 而非 `continue`，导致混选批删时后续消息全部漏删（关联 SEC-172）
 */
export function removeMsgApi(msgIds: Array<number | string>): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/msg/remove', msgIds)
}

/**
 * 获取消息明细：GET /msg/getMsg（MsgController.java:89-99）
 * @backend-debt(BD-001) Jackson2Object 全局 null -> "" 序列化污染
 * @backend-debt(BD-006) 违背 HTTP GET 幂等只读语义，在 GET 查询内（StmMsgServiceImpl.java:323,358-362）写库改最近联系人与已读状态并逐接收人 N+1 查员工表
 * @backend-debt(BD-190) StmMsgServiceImpl.java:303-368,439-463 虽对 UserType.COMM 校验 entId/fromUserId/接收人，但 mayReadMessage(:444-445) 对一切非 COMM 账号无条件放行读取同企他人私信，且 :310-312 缺失消息返空对象(code=0)、:333-336 缺失附件直接 NPE、MsgController.java:89 无权限注解（关联 SEC-172）
 */
export function getMsgApi(msgId: number | string): Promise<MsgDetailItem> {
  return http.get<MsgDetailItem>('/msg/getMsg', { msgId })
}

/**
 * 未读消息全部设为已读
 * 路径：GET /msg/readAll（MsgController.java:136-143，返回无参 Result.success()）
 * 对照旧 store/modules/info/comm/index.js:61-68：msgType == -1 时传空串，否则传原值
 * @backend-debt(BD-001) 无参 Result.success() 被序列化为空字符串 ""
 * @backend-debt(BD-006) 批量更新未读状态的写操作误用 HTTP GET
 * @backend-debt(BD-007) 更新成功返回空载荷 Result.success()
 * @backend-debt(BD-190) StmMsgMapper.xml:87-97 readAll 更新语句未附加 ent_id 租户边界过滤（关联 SEC-172）
 */
export function readAllMsgApi(msgType: number): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/msg/readAll', { msgType: msgType === -1 ? '' : msgType })
}

/* ------------------------------------------------------------------ */
/* 四、发文字号管理（/administrator/officialWord/*）                       */
/* ------------------------------------------------------------------ */

/**
 * 分页查询发文字号：POST /administrator/officialWord/info（OfficeGenerationWordController.java:53-67）
 * @backend-debt(BD-003) OfficeGenerationWordServiceImpl.java:43-51 将 PageInfo 额外包裹在 `{ pageInfo }` 嵌套键下返回
 * @backend-debt(BD-005) Controller 声明 `@RequestBody Map<String, Integer>`，一旦客户端传入空串参数即触发反序列化 400/500
 * @backend-debt(BD-006) 纯只读列表查询误用 POST `/info` 命名与动词
 * @backend-debt(BD-191) OfficeGenerationWordMapper.xml:31-33 过滤条件误写不存在的驼峰列名 `and a.orgId = #{orgId}`（真实列名为 `org_id`），导致按机构筛选必抛 SQL 500
 * @security-debt(SEC-185) OfficeGenerationWordController 全部 5 个端点均缺失 @RequiresPermissions 注解
 */
export function pageOfficialWordApi(
  params?: OfficialWordPageParams
): Promise<OfficialWordPageResult> {
  return http.post<OfficialWordPageResult>('/administrator/officialWord/info', params)
}

/**
 * 新增发文字号：POST /administrator/officialWord/save（OfficeGenerationWordController.java:25-38）
 * 后端返回 `Result.success("保存成功")` 字符串提示
 * @backend-debt(BD-007) 创建接口返回提示文本 `"保存成功"` 而非新建资源主键 DTO
 * @backend-debt(BD-009) Controller 直接将持久化实体 `@RequestBody OfficeGenerationWord` 暴露为入参
 * @backend-debt(BD-192) OfficeGenerationWordController.save 直绑数据库实体且缺失唯一性数据库约束保护
 * @security-debt(SEC-185) /administrator/officialWord/save 缺失 @RequiresPermissions 注解与 Mass Assignment 防护
 */
export function saveOfficialWordApi(payload: OfficialWordSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/administrator/officialWord/save', payload)
}

/**
 * 修改发文字号：POST /administrator/officialWord/update（OfficeGenerationWordController.java:40-45）
 * 后端返回 `Result.success("修改成功")` 字符串提示
 * @backend-debt(BD-007) 更新接口返回提示文本 `"修改成功"`
 * @backend-debt(BD-009) 直接绑定 `@RequestBody OfficeGenerationWord` 实体执行更新，未锁定 entId 与 deleteMark
 * @backend-debt(BD-192) OfficeGenerationWordServiceImpl.update 未核验目标 seqId 是否归属当前登录租户 entId
 * @security-debt(SEC-185) /administrator/officialWord/update 缺失 @RequiresPermissions 注解，可跨租户篡改发文字号
 */
export function updateOfficialWordApi(payload: OfficialWordSavePayload): Promise<OaEmptyResult> {
  return http.post<OaEmptyResult>('/administrator/officialWord/update', payload)
}

/**
 * 删除发文字号：GET /administrator/officialWord/remove?seqId=（OfficeGenerationWordController.java:47-51）
 * 后端返回 `Result.success("删除成功")` 字符串提示
 * @backend-debt(BD-006) 删除写操作误用幂等 HTTP GET
 * @backend-debt(BD-007) 删除成功返回文本 `"删除成功"`
 * @backend-debt(BD-192) OfficeGenerationWordMapper.xml:15 软删除 SQL 仅按 seq_id 更新而漏写 `ent_id = #{entId}` 过滤
 * @security-debt(SEC-185) GET /administrator/officialWord/remove 零权限注解且缺 ent_id 校验，存在跨租户删除与 GET 误触发风险
 */
export function removeOfficialWordApi(seqId: number | string): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/administrator/officialWord/remove', { seqId })
}

/**
 * 顺序号批量归零：GET /administrator/officialWord/makeZero（OfficeGenerationWordController.java:72-76）
 * 后端返回 `Result.success("重置成功")` 字符串提示
 * @backend-debt(BD-006) 全企业破坏性批量归零写操作竟使用无参 HTTP GET
 * @backend-debt(BD-007) 返回提示字符串 `"重置成功"`
 * @backend-debt(BD-192) OfficeGenerationWordServiceImpl.java:54-80（有效代码 :54-70）先查出本企业全量字号再循环逐行单条 UPDATE 归零，无单条批量原子 SQL
 * @security-debt(SEC-185) GET /administrator/officialWord/makeZero 零权限注解（已列入实网测试禁发黑名单），任意普通员工一次 GET 即可重置全公司红头文号流水
 */
export function makeZeroOfficialWordApi(): Promise<OaEmptyResult> {
  return http.get<OaEmptyResult>('/administrator/officialWord/makeZero')
}
