import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import swagger2openapi from 'swagger2openapi'
import openapiTS, { astToString } from 'openapi-typescript'
import { computeOaApiSha256, OA_API_GENERATED_BANNER } from './check-hardening-gates.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const snapshotPath = path.resolve(rootDir, 'docs/api/swagger-snapshot.json')
const outputPath = path.resolve(rootDir, 'src/types/api/oa-api.ts')
const defaultGateScriptPath = path.resolve(__dirname, 'check-hardening-gates.mjs')

const OA_API_SHA256_CONST_PATTERN =
  /(export const OA_API_EXPECTED_SHA256\s*=\s*['"])([a-f0-9]{64})(['"])/

/**
 * 在重生成 oa-api.ts 后同步更新 check-hardening-gates.mjs 中的 SHA-256 指纹常量
 * @param {string} generatedContent - 生成的 oa-api.ts 全文
 * @param {string} gateScriptPath - 门禁脚本路径
 * @returns {string} 最新计算出的 64 位 SHA-256 指纹
 */
export function syncOaApiFingerprint(generatedContent, gateScriptPath = defaultGateScriptPath) {
  const nextSha256 = computeOaApiSha256(generatedContent)
  const gateScript = fs.readFileSync(gateScriptPath, 'utf-8')
  if (!OA_API_SHA256_CONST_PATTERN.test(gateScript)) {
    throw new Error(`未在 ${gateScriptPath} 中找到 OA_API_EXPECTED_SHA256 常量定义`)
  }
  const updatedScript = gateScript.replace(OA_API_SHA256_CONST_PATTERN, `$1${nextSha256}$3`)
  fs.writeFileSync(gateScriptPath, updatedScript, 'utf-8')
  return nextSha256
}

async function run() {
  if (!fs.existsSync(snapshotPath)) {
    console.log(
      '[api:gen] 未检测到 docs/api/swagger-snapshot.json 快照文件，跳过类型生成（退出码 0）'
    )
    process.exit(0)
  }

  try {
    const raw = fs.readFileSync(snapshotPath, 'utf-8')
    const schema = JSON.parse(raw)
    let openapiSchema = schema

    if (schema.swagger && schema.swagger.startsWith('2.')) {
      const converted = await swagger2openapi.convertObj(schema, { direct: true })
      openapiSchema = converted.openapi ? converted : converted.openapi
    }

    const ast = await openapiTS(openapiSchema)
    const output = astToString(ast)
    const fullContent = `${OA_API_GENERATED_BANNER}\n\n${output}`

    fs.mkdirSync(path.dirname(outputPath), { recursive: true })
    fs.writeFileSync(outputPath, fullContent, 'utf-8')
    const nextSha256 = syncOaApiFingerprint(fullContent)
    console.log(`[api:gen] 成功生成接口类型快照：${outputPath}（SHA-256: ${nextSha256}）`)
  } catch (err) {
    console.error('[api:gen] 生成接口类型失败:', err)
    process.exit(1)
  }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])

if (isMain) {
  run()
}
