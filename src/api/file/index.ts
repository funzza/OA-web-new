/**
 * 通用文件上传、下载与免登授权文件访问接口
 * 对照后端：FileController.java:114-185, 363-364, 583-593、FileAccessController.java:55-89
 * 对照旧前端：src/common/js/utils/util.js:18-22, 468-542、src/views/notLoginOnlineFilePreview/Index.vue:97-180
 * 落实决策与问题单：D15、LI-027、LI-054
 */

import { http, uploadFiles } from '@/core/http'
import { getApiBaseUrl } from '../file-url'
import { resolveWebAppBaseUrl } from '@/core/platform/runtime'

/**
 * 上传成功返回的文件元数据
 * 对照后端：FileController.java:114-185（POST /upload 返回 List<FileInfo>）、
 * dto/FileInfo.java:12-14（仅 fileId/fileName/filePath 三字段）、
 * domain/SmFile.java:12-55（sm_file 表字段）
 * 说明：
 * - 旧前端上传成功后由客户端补 fileType（取文件名后缀），见旧 Sms.vue/EntGrid onImport
 *   与 src/views/processEntrust/UserGrid.vue，故此处按真实在用字段声明为可选属性；
 * - attachType 为旧代码 onImport 的附件分类下标语义（投标/中标等流程表单按类别拆分附件）；
 * - url 为详情回填时由后端附带的访问地址（项目开销续户/进度登记等 info 接口）；
 * - 采用 type 别名而非 interface：卡外既有消费方（src/api/project/contractTypes.ts 的
 *   ContractFileInfo、src/api/drp-material/types.ts 的 UploadedAttachment 等）仍带字符串
 *   索引签名，接口类型无隐式索引签名会破坏其可赋值性；类型别名的隐式索引签名仅影响
 *   「赋给索引签名目标」方向，属性读取仍按声明字段严格收敛。
 */
export type UploadedFileItem = {
  fileId: number | string
  fileName: string
  filePath?: string
  /** 文件扩展名（旧前端上传后客户端补全，非 SmFile.file_type 字典值） */
  fileType?: string
  /** 附件分类编码（旧 onImport 的 idx 语义，1 招标公告截图 / 2 招标文件 / ...） */
  attachType?: number | string
  /** 文件访问地址（部分 info 接口回填） */
  url?: string
}

/** 免登文件查阅申请入参 */
export interface FileAccessRequestParams {
  fileId: number | string
  requesterName: string
  requestPhoneNumber?: string
  reason?: string
  accessType?: number // 1: 下载, 0/2: 预览 (默认为 1)
}

/** 在线预览入参（对齐旧 util.js:535 与 LI-054）；token 为可选忽略过渡字段（后端不读取，T-0087 删参） */
export interface OnlinePreviewParams {
  fileId: number | string
  token?: string | null
  staffId?: number | string | null
  entId?: number | string | null
}

/**
 * 通用附件上传（multipart/form-data，表单字段名固定为 file）
 * 对应后端：POST /upload（FileController.java:114-185）
 * @backend-debt(BD-004) 上传返回的雪花主键 fileId 以 JSON number 裸返，逼近 JS 安全整数上限
 * @backend-debt(BD-046) 核心 FileController 混塞 kkFileView 演示端点与原生重型依赖
 * @backend-debt(BD-160) 上传响应 FileInfo 仅含 3 字段（缺 MIME/字节大小）且与业务详情附件回填结构异构
 * @security-debt(SEC-057) FileController 私有校验方法 fileUploadCheck 零调用，缺失服务端扩展名与魔数白名单
 * @security-debt(SEC-161) 上传落盘与业务单据附件绑定分离且普遍缺少附件归属权核验
 */
export async function uploadAttachmentApi(
  files: File | File[],
  onProgress?: (percent: number) => void
): Promise<UploadedFileItem[]> {
  const result = await uploadFiles<UploadedFileItem | UploadedFileItem[]>(
    '/upload',
    files,
    undefined,
    onProgress
  )

  if (Array.isArray(result)) {
    return result
  }
  if (result && typeof result === 'object') {
    return [result]
  }
  return []
}

/**
 * 获取文件真实名称
 * 对应后端：GET /getFileName（FileController.java:583-593）
 * @backend-debt(BD-160) 因部分业务表仅存 fileId 未冗余文件名，额外暴露无租户隔离的单字段查询接口
 */
export function getFileNameApi(fileId: number | string): Promise<string> {
  return http.get<string>('/getFileName', { fileId })
}

/**
 * 生成当前站点同源的免登文件查阅申请页 URL
 * 对应旧规范：util.js:18-22 buildFilePreviewUrl
 * 格式：${webAppBaseUrl}#/notLoginOnlineFilePreview/Index?fileId=...&fileName=...
 * T-0082 收口：基址经平台运行时解析（自动保留 /next/ 灰度子路径，原生壳下回落
 * 相对基址），剔除对 window.location origin/protocol/hostname/port 的直读；
 * 可选 origin 入参原样保留兼容（外部显式指定时优先）。
 * @backend-debt(BD-161) 外发文件临时查阅依赖前端免登 Hash 页承接轮询状态机而非服务端签名短链
 */
export function buildNotLoginFilePreviewHashUrl(
  fileId: number | string,
  fileName: string,
  origin?: string
): string {
  const rawBase = origin || resolveWebAppBaseUrl()
  const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`
  const fId = encodeURIComponent(String(fileId ?? ''))
  const fName = encodeURIComponent(String(fileName ?? ''))
  return `${normalizedBase}#/notLoginOnlineFilePreview/Index?fileId=${fId}&fileName=${fName}`
}

/**
 * 构造已登录在线预览 URL
 * 对应旧规范：util.js:535；后端：OnlinePreviewController.java:159-232
 * 落实 LI-054：清理死变量 isPermit，不擅加前端拦截，参数契约零改动
 * 格式：${apiBaseUrl}/onlinePreview?fileId=...&c=...&b=...&clientType=web
 * @backend-debt(BD-045) 在线预览强耦合客户端 URL 明文传入 c=staffId 与 b=entId 记审计并拼水印
 * @backend-debt(BD-046) 内嵌 kkFileView 与主业务进程同源耦合，转换负载与静态资源映射互相污染
 * @backend-debt(BD-162) 预览地址硬编码磁盘前缀与非标查询参数，无法跨端统一作为受控资源句柄
 * @security-debt(SEC-006) 旧契约向不读取 token 的 /onlinePreview 免鉴权端点冗余拼接 legacy query credential，Phase 2 已剥离输出
 * @security-debt(SEC-059) 后端 /onlinePreview 在 ShiroConfig 中设为 anon 免登暴露，可遍历雪花 fileId 预览附件
 * @security-note SEC-006 收口实证：OnlinePreviewController.java:160 方法签名为
 * (Long fileId, String url, Model model, Long c, Long b, String clientType)，后端从不读取
 * 查询串 token；入参 OnlinePreviewParams.token 保留为可选忽略过渡字段（T-0087 删参落锁）。
 */
export function buildOnlinePreviewUrl(params: OnlinePreviewParams): string {
  const base = getApiBaseUrl()
  const fileId = encodeURIComponent(String(params.fileId ?? ''))
  const staffId = params.staffId != null ? encodeURIComponent(String(params.staffId)) : ''
  const entId = params.entId != null ? encodeURIComponent(String(params.entId)) : ''
  return `${base}/onlinePreview?fileId=${fileId}&c=${staffId}&b=${entId}&clientType=web`
}

/**
 * 免登录发起文件查阅/下载申请
 * 对应后端：GET /fileAccess/requestFileAccess（FileAccessController.java:55-75）
 * 返回生成的 Long requestId
 * @backend-debt(BD-004) 返回的 64 位雪花申请单号 requestId 以 JSON number 裸返
 * @backend-debt(BD-006) 新增访问申请写库操作误用幂等 GET 方法（且后端注释掉 entId 注入）
 * @backend-debt(BD-161) 外发文件临时授权采用有状态建单 + 客户端高频轮询反模式
 * @security-debt(SEC-040) /fileAccess/** 全前缀配置为 anon 免登，使同控制器下审批动作接口连带暴露
 */
export function requestFileAccessApi(params: FileAccessRequestParams): Promise<number | string> {
  return http.get<number | string>('/fileAccess/requestFileAccess', params)
}

/**
 * 免登录轮询文件查阅/下载申请授权结果
 * 对应后端：GET /fileAccess/getResult（FileAccessController.java:78-89）
 * 返回 authorized 状态码：0 未处理, 1 允许, 2 拒绝, 3 取消, 4 超时
 * @backend-debt(BD-006) GET 轮询接口在服务端每次执行 update 刷新 queryLastTime 产生高频写放大
 * @backend-debt(BD-161) 依赖客户端短轮询驱动授权状态流转，无服务端事件推送或短时签名票据
 * @security-debt(SEC-040) 隶属 /fileAccess/** 宽泛匿名白名单链路，需后端拆分匿名申请与受控审批边界
 */
export function getFileAccessResultApi(reqId: number | string): Promise<number> {
  return http.get<number>('/fileAccess/getResult', { reqId })
}

/**
 * 构造免登授权通过后的下载通道 URL
 * 对应后端：FileController.java:363-470 /authorizedFileDownload
 * 落实 LI-027 与 D15：收口至 api 层统一构造，仅保留下载通道（down=1）
 * 格式：${apiBaseUrl}/authorizedFileDownload?fileId=...&down=1&reqId=...
 * @backend-debt(BD-043) 后端流式写出二进制文件并关闭输出流后仍返回 Result.success() 触发二次序列化异常
 * @backend-debt(BD-048) 配套免登预览端点硬编码生产域名端口，前端按 D15 仅收口开放下载通道
 * @backend-debt(BD-161) 服务端在检查磁盘文件存在前提前将 isExecuted 置 1，网络中断后无法重下
 * @security-debt(SEC-041) 后端未校验 reqId 与目标 fileId 绑定关系且保留未归一化的 filePath 形参
 * @security-debt(SEC-042) 同源免登预览 checkAccessRequest 同样缺失 reqId-fileId 强绑定校验
 */
export function buildAuthorizedFileDownloadUrl(
  fileId: number | string,
  reqId: number | string
): string {
  const base = getApiBaseUrl()
  const fId = encodeURIComponent(String(fileId ?? ''))
  const rId = encodeURIComponent(String(reqId ?? ''))
  return `${base}/authorizedFileDownload?fileId=${fId}&down=1&reqId=${rId}`
}
