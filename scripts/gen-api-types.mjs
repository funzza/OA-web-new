import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import swagger2openapi from 'swagger2openapi'
import openapiTS, { astToString } from 'openapi-typescript'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const snapshotPath = path.resolve(rootDir, 'docs/api/swagger-snapshot.json')
const outputPath = path.resolve(rootDir, 'src/types/api/oa-api.ts')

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
    const banner = `/**
 * 自动生成的 OpenAPI / Swagger 类型定义文件
 * 本文件由 \`pnpm api:gen\` 自动生成，严禁手工修改。
 */

`
    fs.mkdirSync(path.dirname(outputPath), { recursive: true })
    fs.writeFileSync(outputPath, banner + output, 'utf-8')
    console.log(`[api:gen] 成功生成接口类型快照：${outputPath}`)
  } catch (err) {
    console.error('[api:gen] 生成接口类型失败:', err)
    process.exit(1)
  }
}

run()
