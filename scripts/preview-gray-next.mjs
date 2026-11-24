/**
 * /next/ 灰度子路径本地预览服务（T-0061，零外部依赖，仅 Node 内置模块）
 * 依据：docs/tasks/T-0061.md §3.1、docs/decisions.md（D12 / D19 / D25）
 *
 * 用途：在本地模拟生产同域 Nginx 的灰度子路径托管形态，供 /next/ 生产包
 * （`pnpm build:gray` 产物）真机与离线双模态 E2E 验收：
 *   1. /next        302 跳转至 /next/；
 *   2. /next/*      映射至构建产物目录 dist/，缺失时回退 /next/index.html
 *                   （等价 Nginx：alias dist/; try_files $uri $uri/ /next/index.html;）；
 *   3. /oa/*        原样反向代理至 VITE_API_PROXY_TARGET || http://127.0.0.1:14930
 *                   （等价 Nginx 同域 /oa/ 反代，路径不做重写）；
 *   4. /__gray_health__  健康探针，返回 200 ok。
 *
 * 约束：仅使用 node:http / node:fs / node:path；严禁打印或落盘任何凭据。
 */

import { createServer, request as httpRequest } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

/** 灰度预览端口：默认 5175，与开发服 5174 互不冲突，可用 GRAY_PREVIEW_PORT 覆盖 */
const PORT = Number.parseInt(process.env.GRAY_PREVIEW_PORT ?? '5175', 10)
/** /oa/ 反向代理目标：与 vite.config.ts 代理默认口径一致（D19：仅访问本机隔离后端） */
const PROXY_TARGET = process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:14930'
/** 构建产物目录：本脚本位于 scripts/，dist/ 为其上一级 */
const DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist')

/** 静态资源 MIME 映射（JS 必须为 text/javascript，否则模块脚本被浏览器拒绝执行） */
const MIME_TYPES = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8'
}

/** 生产级 HTTP CSP 基线指令（SEC-039：零 unsafe-inline/unsafe-eval 脚本） */
export const GRAY_CSP_HEADER =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"

/** /next/ 灰度预览服标准安全响应头（对齐 phase0-fullstack-security-audit.md §1.4.4） */
export const GRAY_SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy': GRAY_CSP_HEADER,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
})

/** 反向代理时须剔除的逐跳头（逐跳转发会导致分块编码等行为错乱） */
const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade'
])

/** 发送纯文本响应（附带标准安全响应头） */
function sendText(res, status, text, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    ...GRAY_SECURITY_HEADERS,
    'content-type': contentType,
    'cache-control': 'no-store'
  })
  res.end(text)
}

/** 将 /next/* 请求安全映射到 distDir 内文件（防目录穿越），命中返回绝对路径，否则 null */
function resolveDistFile(distDir, urlPath) {
  let relative
  try {
    relative = decodeURIComponent(urlPath.slice('/next/'.length))
  } catch {
    return null
  }
  const filePath = path.normalize(path.join(distDir, relative))
  // normalize 后必须仍位于 distDir 之内，阻断 ../ 穿越
  if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) return null
  if (!existsSync(filePath)) return null
  return statSync(filePath).isFile() ? filePath : null
}

/** 托管 /next/* 静态资源：文件缺失时按 Nginx try_files 口径回退 SPA 入口 */
function serveGrayStatic(res, urlPath, distDir) {
  let filePath = resolveDistFile(distDir, urlPath)
  if (!filePath && urlPath === '/next/') filePath = path.join(distDir, 'index.html')
  if (!filePath) filePath = resolveDistFile(distDir, '/next/index.html')
  if (!filePath) {
    sendText(res, 404, 'gray dist 未构建：请先执行 pnpm build:gray')
    return
  }
  const ext = path.extname(filePath).toLowerCase()
  res.writeHead(200, {
    ...GRAY_SECURITY_HEADERS,
    'content-type': MIME_TYPES[ext] ?? 'application/octet-stream',
    'cache-control': ext === '.html' ? 'no-store' : 'no-cache'
  })
  createReadStream(filePath).pipe(res)
}

/** /oa/* 反向代理至隔离验收栈：保留方法与请求体，host 头改写为目标宿主（对齐 Vite changeOrigin） */
function proxyOa(req, res, proxyTarget) {
  const target = new URL(req.url ?? '/', proxyTarget)
  const headers = { ...req.headers, host: target.host }
  const proxyReq = httpRequest(target, { method: req.method ?? 'GET', headers }, (proxyRes) => {
    const resHeaders = { ...proxyRes.headers }
    for (const hop of HOP_BY_HOP_HEADERS) delete resHeaders[hop]
    res.writeHead(proxyRes.statusCode ?? 502, resHeaders)
    proxyRes.pipe(res)
  })
  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      sendText(res, 502, `gray proxy error: ${err.code ?? 'unreachable'}`)
    } else {
      res.destroy()
    }
  })
  req.pipe(proxyReq)
}

/** 创建 /next/ 灰度预览 HTTP 服务实例（导出供单测无端口冲突直测） */
export function createGrayPreviewServer(options = {}) {
  const distDir = options.distDir ?? DIST_DIR
  const proxyTarget = options.proxyTarget ?? PROXY_TARGET

  return createServer((req, res) => {
    const urlPath = (req.url ?? '/').split('?')[0]
    try {
      if (req.method === 'GET' && urlPath === '/__gray_health__') {
        sendText(res, 200, 'ok')
        return
      }
      if (req.method === 'GET' && urlPath === '/favicon.ico') {
        res.writeHead(204, GRAY_SECURITY_HEADERS)
        res.end()
        return
      }
      if (urlPath === '/next') {
        res.writeHead(302, { ...GRAY_SECURITY_HEADERS, location: '/next/' })
        res.end()
        return
      }
      if (urlPath.startsWith('/next/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
          sendText(res, 405, 'method not allowed')
          return
        }
        serveGrayStatic(res, urlPath, distDir)
        return
      }
      if (urlPath.startsWith('/oa/')) {
        proxyOa(req, res, proxyTarget)
        return
      }
      sendText(res, 404, 'not found')
    } catch (err) {
      if (!res.headersSent) sendText(res, 500, `gray preview error: ${err.message}`)
    }
  })
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
    console.error(`[gray-preview] GRAY_PREVIEW_PORT 非法：${process.env.GRAY_PREVIEW_PORT ?? ''}`)
    process.exit(1)
  }

  const server = createGrayPreviewServer()

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[gray-preview] 端口 ${PORT} 已被占用：请先释放或改用 GRAY_PREVIEW_PORT 指定其他端口`
      )
    } else {
      console.error(`[gray-preview] 服务异常：${err.code ?? err.message}`)
    }
    process.exit(1)
  })

  server.listen(PORT, () => {
    console.log(`[gray-preview] /next/ 灰度预览已启动：http://127.0.0.1:${PORT}/next/`)
    console.log(`[gray-preview] 静态根目录：${DIST_DIR}；/oa/ 反代目标：${PROXY_TARGET}`)
  })
}
