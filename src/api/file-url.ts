/**
 * 文件与图片访问地址纯函数
 * 对应旧前端：src/Constant.js:60-61 与 src/common/js/utils/util.js:246-266
 */
// 【铁律】直接从 runtime 子模块导入，严禁经 @/core/platform 桶导入（防止拉入
// protectedMedia -> httpClient 传递依赖环，见 T-0082 任务卡 §2 DoD-1③）
import { resolveApiBaseUrl } from '@/core/platform/runtime'

/**
 * 默认头像 SVG Data URI（使用 currentColor，避免硬编码色值）
 */
export const DEFAULT_AVATAR_SVG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/></svg>'

/**
 * 默认企业品牌 Logo SVG Data URI
 */
export const DEFAULT_LOGO_SVG =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 24L16 6l12 18H4z"/><path d="M12 24l4-7 4 7"/></svg>'

/**
 * 解析 API 网关基址（T-0082 收口：委托平台运行时动态解析，支持原生壳动态换服，
 * 每次调用实时求值严禁模块顶层缓存；默认回落 /oa，与既有行为完全兼容）
 */
export function getApiBaseUrl(): string {
  return resolveApiBaseUrl()
}

/**
 * 按文件 ID 构建下载与图片访问 URL
 * 对应旧规范：${downloadBaseUrl}${fileId}/1（FileController.java:210-215）
 * @backend-debt(BD-040) 旧后端 OAuth2Filter 接受 URL Query 凭据鉴权，诱发客户端将凭据拼入媒体链接
 * @backend-debt(BD-162) 文件直链下载与预览跨 /dlid、/dlfile、/onlinePreview 三套路径分裂且耦合查询串凭据
 * @security-debt(SEC-008) 受保护 /dlid/ 图片需经平台 Blob ObjectURL（Header 鉴权）加载，避免原生 img 直链暴露凭据或 401
 * @security-debt(SEC-009) 底层 URL 构造函数已彻底移除 token 形参并锁死零查询串凭据拼接，受保护媒体统一走平台 Blob ObjectURL
 * @security-debt(SEC-051) 后端 OAuth2Filter 无条件回退读取查询参数 token 且错误日志打印明文令牌
 * @security-note T-0087 删参落锁：已从函数签名与实现中永久移除 token 参数，严禁在查询串中拼接任何凭据；
 * 受保护 /dlid/ 媒体渲染须使用 useProtectedFileObjectUrl 经 Header 鉴权拉取 Blob ObjectURL。
 */
export function buildFileUrlById(fileId: number | string | null | undefined): string {
  if (fileId === null || fileId === undefined || fileId === '') {
    return ''
  }
  const base = getApiBaseUrl()
  return `${base}/dlid/${encodeURIComponent(String(fileId))}/1`
}

/**
 * 按文件相对路径构建下载与图片访问 URL
 * 对应旧规范：${downloadPathUrl}${path}（FileServlet.java:23-41）
 * @backend-debt(BD-162) 原生 FileServlet 旁路 Spring MVC 映射 /dlfile/* 且与 /dlid 契约分裂
 * @security-debt(SEC-009) /dlfile/** 在 ShiroConfig 中为 anon 免鉴权，已彻底移除过渡形参并锁死零查询串凭据拼接
 * @security-debt(SEC-043) FileServlet 手工截取请求 URI 拼接磁盘路径，缺少规范化目录前缀边界校验
 * @security-debt(SEC-057) /dlfile/* 不输出 nosniff 与 attachment 头，存在同源静态脚本/SVG 渲染风险
 * @security-note T-0087 删参落锁：/dlfile/** 在 ShiroConfig.java:86 配置为 anon 免鉴权，后端从不校验
 * 查询串凭据，已永久移除过渡兼容形参，运行时仅输出无凭据直链路径。
 */
export function buildFileUrlByPath(path: string | null | undefined): string {
  if (!path || !path.trim()) {
    return ''
  }
  const trimmed = path.trim()
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed
  }
  const base = getApiBaseUrl()
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  return `${base}/dlfile${cleanPath}`
}
