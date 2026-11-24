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
 * @security-debt(SEC-008) 受保护 /dlid/ 图片在原生 img 节点暴露 legacy query credential 或未传时触发 401
 * @security-debt(SEC-009) 底层 URL 构造函数保留可选 token 参数，待 Phase 2 平台层 Blob ObjectURL 统一收口
 * @security-debt(SEC-051) 后端 OAuth2Filter 无条件回退读取查询参数 token 且错误日志打印明文令牌
 * @security-note /dlid 为受保护通道（需凭据放行），legacy query credential 拼接原样保留，
 * 供未迁移业务点兼容至 T-0085/T-0086/T-0087 统一切换平台 Blob ObjectURL 通道后删参落锁
 */
export function buildFileUrlById(
  fileId: number | string | null | undefined,
  token?: string | null
): string {
  if (fileId === null || fileId === undefined || fileId === '') {
    return ''
  }
  const base = getApiBaseUrl()
  const tokenQuery = token ? `?token=${encodeURIComponent(token)}` : ''
  return `${base}/dlid/${encodeURIComponent(String(fileId))}/1${tokenQuery}`
}

/**
 * 按文件相对路径构建下载与图片访问 URL
 * 对应旧规范：${downloadPathUrl}${path}（FileServlet.java:23-41）
 * @backend-debt(BD-162) 原生 FileServlet 旁路 Spring MVC 映射 /dlfile/* 且与 /dlid 契约分裂
 * @security-debt(SEC-009) /dlfile/** 在 ShiroConfig 中为 anon 免鉴权，legacy query credential 冗余拼接已收口
 * @security-debt(SEC-043) FileServlet 手工截取请求 URI 拼接磁盘路径，缺少规范化目录前缀边界校验
 * @security-debt(SEC-057) /dlfile/* 不输出 nosniff 与 attachment 头，存在同源静态脚本/SVG 渲染风险
 * @security-note T-0082 安全收口：/dlfile/** 在 ShiroConfig.java:86 配置为 anon 免鉴权，后端从不校验
 * 查询串凭据，故本函数运行时不再拼接任何 legacy query credential（对齐旧前端 util.js:246-266
 * 的免鉴权路径分支）；第二参数更名 _legacyTokenIgnored 仅作过渡兼容保留（vue-tsc 兼容未迁移
 * 调用点，T-0086 清理调用、T-0087 删参落锁），传与不传输出完全一致。
 */
export function buildFileUrlByPath(
  path: string | null | undefined,
  _legacyTokenIgnored?: string | null
): string {
  // 第二参数为过渡兼容占位（T-0086 清理调用点 / T-0087 删参落锁），运行时显式忽略
  void _legacyTokenIgnored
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
