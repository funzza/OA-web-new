import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

interface GrayPreviewModule {
  GRAY_CSP_HEADER: string
  GRAY_SECURITY_HEADERS: Readonly<Record<string, string>>
  createGrayPreviewServer: (options?: { distDir?: string; proxyTarget?: string }) => http.Server
}

function isGrayPreviewModule(mod: unknown): mod is GrayPreviewModule {
  return (
    typeof mod === 'object' &&
    mod !== null &&
    'GRAY_CSP_HEADER' in mod &&
    typeof mod.GRAY_CSP_HEADER === 'string' &&
    'GRAY_SECURITY_HEADERS' in mod &&
    typeof mod.GRAY_SECURITY_HEADERS === 'object' &&
    mod.GRAY_SECURITY_HEADERS !== null &&
    'createGrayPreviewServer' in mod &&
    typeof mod.createGrayPreviewServer === 'function'
  )
}

interface HttpGetResult {
  statusCode: number
  headers: http.IncomingHttpHeaders
  body: string
}

function httpGet(port: number, reqPath: string): Promise<HttpGetResult> {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname: '127.0.0.1', port, path: reqPath }, (res) => {
      const chunks: Buffer[] = []
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode ?? 0,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8')
        })
      })
    })
    req.on('error', reject)
  })
}

const EXPECTED_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; frame-src 'self' blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"

describe('/next/ 灰度预览服生产级 CSP 与安全响应头基线 (preview-gray-next.spec.ts · SEC-039)', () => {
  let tempDistDir = ''
  let server: http.Server | null = null
  let port = 0
  let loadedModule: GrayPreviewModule | null = null

  beforeAll(async () => {
    tempDistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-gray-preview-'))
    fs.mkdirSync(path.join(tempDistDir, 'assets'), { recursive: true })
    fs.writeFileSync(
      path.join(tempDistDir, 'index.html'),
      '<!doctype html><html><head><title>OA Next</title></head><body><div id="app"></div></body></html>',
      'utf8'
    )
    fs.writeFileSync(
      path.join(tempDistDir, 'assets', 'app.js'),
      'export const version = "next";\n',
      'utf8'
    )

    const scriptPath = path.resolve(process.cwd(), 'scripts/preview-gray-next.mjs')
    const imported: unknown = await import(pathToFileURL(scriptPath).href)
    if (!isGrayPreviewModule(imported)) {
      throw new Error('scripts/preview-gray-next.mjs 导出签名不符合预期')
    }
    loadedModule = imported

    server = loadedModule.createGrayPreviewServer({ distDir: tempDistDir })
    await new Promise<void>((resolve) => {
      server!.listen(0, '127.0.0.1', () => {
        const addr = server!.address()
        if (addr && typeof addr === 'object') {
          port = addr.port
        }
        resolve()
      })
    })
  })

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server!.close(() => resolve()))
      server = null
    }
    if (tempDistDir && fs.existsSync(tempDistDir)) {
      fs.rmSync(tempDistDir, { recursive: true, force: true })
    }
  })

  function expectSecurityHeaders(headers: http.IncomingHttpHeaders): void {
    expect(headers['content-security-policy']).toBe(EXPECTED_CSP)
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['referrer-policy']).toBe('same-origin')
    expect(headers['permissions-policy']).toBe('camera=(), microphone=(), geolocation=()')
  }

  it('导出常量符合 SEC-039 标准且 script-src 零 unsafe-inline / unsafe-eval', () => {
    expect(loadedModule?.GRAY_CSP_HEADER).toBe(EXPECTED_CSP)
    const scriptSrc = EXPECTED_CSP.split(';')
      .map((s) => s.trim())
      .find((s) => s.startsWith('script-src'))
    expect(scriptSrc).toBe("script-src 'self'")
  })

  it('/__gray_health__ 健康探针保持 200 ok 契约并携带全部安全响应头', async () => {
    const res = await httpGet(port, '/__gray_health__')
    expect(res.statusCode).toBe(200)
    expect(res.body).toBe('ok')
    expectSecurityHeaders(res.headers)
  })

  it('/next 保持 302 重定向至 /next/ 并携带全部安全响应头', async () => {
    const res = await httpGet(port, '/next')
    expect(res.statusCode).toBe(302)
    expect(res.headers.location).toBe('/next/')
    expectSecurityHeaders(res.headers)
  })

  it('/next/ 入口 HTML、/next/assets/* 静态资源与 SPA 回退均保持原契约并输出完整安全响应头', async () => {
    const indexRes = await httpGet(port, '/next/')
    expect(indexRes.statusCode).toBe(200)
    expect(indexRes.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(indexRes.headers['cache-control']).toBe('no-store')
    expect(indexRes.body).toContain('<div id="app"></div>')
    expectSecurityHeaders(indexRes.headers)

    const assetRes = await httpGet(port, '/next/assets/app.js')
    expect(assetRes.statusCode).toBe(200)
    expect(assetRes.headers['content-type']).toBe('text/javascript')
    expect(assetRes.body).toContain('export const version')
    expectSecurityHeaders(assetRes.headers)

    const spaRes = await httpGet(port, '/next/flow/waitdeal')
    expect(spaRes.statusCode).toBe(200)
    expect(spaRes.headers['content-type']).toBe('text/html; charset=utf-8')
    expect(spaRes.body).toContain('<div id="app"></div>')
    expectSecurityHeaders(spaRes.headers)
  })
})
