/**
 * 通用文件上传、下载与免登授权文件访问接口
 * 对照后端：FileController.java:114-185, 363-364, 583-593、FileAccessController.java:55-89
 * 对照旧前端：src/common/js/utils/util.js:18-22, 468-542、src/views/notLoginOnlineFilePreview/Index.vue:97-180
 * 落实决策与问题单：D15、LI-027、LI-054
 */

import { http, uploadFiles } from '@/core/http'
import { getApiBaseUrl } from '../file-url'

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

/** 在线预览入参（对齐旧 util.js:535 与 LI-054） */
export interface OnlinePreviewParams {
  fileId: number | string
  token?: string | null
  staffId?: number | string | null
  entId?: number | string | null
}

/**
 * 通用附件上传（multipart/form-data，表单字段名固定为 file）
 * 对应后端：POST /upload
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
 * 对应后端：GET /getFileName
 */
export function getFileNameApi(fileId: number | string): Promise<string> {
  return http.get<string>('/getFileName', { fileId })
}

/**
 * 生成当前站点同源的免登文件查阅申请页 URL
 * 对应旧规范：util.js:18-22 buildFilePreviewUrl
 * 格式：${pageOrigin}/#/notLoginOnlineFilePreview/Index?fileId=...&fileName=...
 */
export function buildNotLoginFilePreviewHashUrl(
  fileId: number | string,
  fileName: string,
  origin?: string
): string {
  const pageOrigin =
    origin ||
    (typeof window !== 'undefined'
      ? window.location.origin ||
        `${window.location.protocol}//${window.location.hostname}${window.location.port ? `:${window.location.port}` : ''}`
      : '')
  const fId = encodeURIComponent(String(fileId ?? ''))
  const fName = encodeURIComponent(String(fileName ?? ''))
  return `${pageOrigin}/#/notLoginOnlineFilePreview/Index?fileId=${fId}&fileName=${fName}`
}

/**
 * 构造已登录在线预览 URL
 * 对应旧规范：util.js:535
 * 落实 LI-054：清理死变量 isPermit，不擅加前端拦截，参数契约零改动
 * 格式：${apiBaseUrl}/onlinePreview?fileId=...&token=...&c=...&b=...&clientType=web
 */
export function buildOnlinePreviewUrl(params: OnlinePreviewParams): string {
  const base = getApiBaseUrl()
  const fileId = encodeURIComponent(String(params.fileId ?? ''))
  const token = params.token ? encodeURIComponent(params.token) : ''
  const staffId = params.staffId != null ? encodeURIComponent(String(params.staffId)) : ''
  const entId = params.entId != null ? encodeURIComponent(String(params.entId)) : ''
  return `${base}/onlinePreview?fileId=${fileId}&token=${token}&c=${staffId}&b=${entId}&clientType=web`
}

/**
 * 免登录发起文件查阅/下载申请
 * 对应后端：GET /fileAccess/requestFileAccess
 * 返回生成的 Long requestId
 */
export function requestFileAccessApi(params: FileAccessRequestParams): Promise<number | string> {
  return http.get<number | string>('/fileAccess/requestFileAccess', params)
}

/**
 * 免登录轮询文件查阅/下载申请授权结果
 * 对应后端：GET /fileAccess/getResult
 * 返回 authorized 状态码：0 未处理, 1 允许, 2 拒绝, 3 取消, 4 超时
 */
export function getFileAccessResultApi(reqId: number | string): Promise<number> {
  return http.get<number>('/fileAccess/getResult', { reqId })
}

/**
 * 构造免登授权通过后的下载通道 URL
 * 对应后端：FileController.java:363 /authorizedFileDownload
 * 落实 LI-027 与 D15：收口至 api 层统一构造，仅保留下载通道（down=1）
 * 格式：${apiBaseUrl}/authorizedFileDownload?fileId=...&down=1&reqId=...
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
