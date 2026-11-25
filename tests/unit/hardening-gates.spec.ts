import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { ESLint } from 'eslint'
import {
  scanWeakTypes,
  scanInlineDialogs,
  scanRawVHtml,
  scanGateBypass,
  scanApiUnknown,
  scanTestCasts,
  scanOaApiTamper,
  scanTokenInUrl,
  scanJsHrefUri,
  scanPlatformGlobals,
  scanRawDownloadAnchor,
  scanDynamicScriptInjection,
  computeOaApiSha256,
  scanFileContent,
  scanProjectHardening,
  OA_API_RELATIVE_PATH,
  OA_API_GENERATED_BANNER,
  OA_API_EXPECTED_SHA256,
  WEAK_TYPE_SCOPE_PREFIXES,
  API_UNKNOWN_SCOPE_PREFIX,
  TEST_CAST_EXEMPT_PREFIXES,
  TEST_CAST_EXEMPT_FILES,
  PLATFORM_BRIDGE_ALLOWLIST,
  DYNAMIC_SCRIPT_ALLOWLIST
} from '../../scripts/check-hardening-gates.mjs'
import type { HardeningViolation } from '../../scripts/check-hardening-gates.mjs'

/**
 * T-0071 门禁单测：`pnpm check:hardening` 四项永久防回退硬门禁
 *
 * 背景（任务卡 §2/§4.1）：Stage 1～5 已把「伪类型与暴力强转」「内联弹窗挂载」
 * 「未净化动态 v-html」「门禁绕过指令」四项清零成果固化，本单测从正例、反例、
 * 注释剥离、路径作用域隔离、临时工程聚合与真仓实扫六个维度锁定脚本行为，
 * 防止后续改动把门禁改松或改出误报。
 *
 * 说明：`scanFileContent` / `scanProjectHardening` 的 file 字段是相对 `process.cwd()`
 * 的路径，临时目录位于 os.tmpdir() 时可能带 `../` 前缀，故统一用 includes 断言关键片段。
 */

/** 归一化路径分隔符，兼容 Windows 反斜杠与 POSIX 斜杠 */
function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/')
}

/** 断言违规条数与规则归属，避免只断长度不断规则的空壳测试 */
function expectOnlyRule(
  violations: HardeningViolation[],
  rule: HardeningViolation['rule'],
  count: number
): void {
  expect(violations).toHaveLength(count)
  expect(violations.every((item) => item.rule === rule)).toBe(true)
}

describe('T-0071 规则 1 weak-type：伪类型与暴力强转清零', () => {
  const moduleFile = 'src/modules/demo/weak-type-demo.ts'

  it('反例 1：Record<string, unknown> 命中且 rule/file/line/match/content 字段完整', () => {
    const content = 'const payload: Record<string, unknown> = {}'
    const violations = scanWeakTypes(content, moduleFile)

    expectOnlyRule(violations, 'weak-type', 1)
    expect(violations[0]).toEqual({
      rule: 'weak-type',
      file: moduleFile,
      line: 1,
      match: 'Record<string, unknown>',
      content
    })
  })

  it('反例 2：[key: string]: unknown 索引签名命中', () => {
    const violations = scanWeakTypes('interface RawRow { [key: string]: unknown }', moduleFile)

    expectOnlyRule(violations, 'weak-type', 1)
    expect(violations[0].match).toBe('[key: string]: unknown')
    expect(violations[0].line).toBe(1)
  })

  it('反例 3：as unknown as 双重强转命中', () => {
    const violations = scanWeakTypes('const parsed = raw as unknown as { id: number }', moduleFile)

    expectOnlyRule(violations, 'weak-type', 1)
    expect(violations[0].match).toBe('as unknown as')
  })

  it('反例 4：as never 命中', () => {
    const violations = scanWeakTypes('const impossible = raw as never', moduleFile)

    expectOnlyRule(violations, 'weak-type', 1)
    expect(violations[0].match).toBe('as never')
  })

  it('反例 5：: any / as any / any[] 三类 any 形态均命中', () => {
    const violations = scanWeakTypes(
      ['const a: any = 1', 'const b = raw as any', 'const c: any[] = []'].join('\n'),
      moduleFile
    )

    expectOnlyRule(violations, 'weak-type', 3)
    expect(violations.map((item) => item.line)).toEqual([1, 2, 3])
    expect(violations.every((item) => item.match.includes('any'))).toBe(true)
  })

  it('正例：catch (err: unknown) / function guard(raw: unknown) / Record<string, string> / Record<string, number> 全部放行', () => {
    const content = [
      'try {',
      '  run()',
      '} catch (err: unknown) {',
      '  report(err)',
      '}',
      'function guard(raw: unknown): boolean {',
      '  return Boolean(raw)',
      '}',
      'const textMap: Record<string, string> = {}',
      'const countMap: Record<string, number> = {}'
    ].join('\n')

    expect(scanWeakTypes(content, moduleFile)).toEqual([])
  })

  it('注释剥离：//、/* ... */、<!-- ... --> 与跨行块注释内的弱类型均不报', () => {
    const content = [
      '// const a: Record<string, unknown> = {}',
      '/* const b: any = 1 */',
      '<!-- <span>{{ row as any }}</span> -->',
      '/*',
      'const c = raw as unknown as Foo',
      '*/',
      'const safe: Record<string, string> = {}'
    ].join('\n')

    expect(scanWeakTypes(content, 'src/modules/demo/CommentSafe.vue')).toEqual([])
  })

  it('作用域：src/modules/** 与 src/api/** 命中；core/components/flow/oa-api.ts 豁免', () => {
    const bad = 'const payload: Record<string, unknown> = {}'

    expect(scanWeakTypes(bad, 'src/modules/demo/A.ts')).toHaveLength(1)
    expect(scanWeakTypes(bad, 'src/modules/demo/A.vue')).toHaveLength(1)
    expect(scanWeakTypes(bad, 'src/api/demo.ts')).toHaveLength(1)
    for (const exemptFile of [
      'src/core/types.ts',
      'src/components/common/QueryBar.vue',
      'src/flow/dynamic-form/types.ts',
      OA_API_RELATIVE_PATH
    ]) {
      expect(scanWeakTypes(bad, exemptFile)).toEqual([])
    }
    expect(WEAK_TYPE_SCOPE_PREFIXES).toEqual(['src/modules/', 'src/api/'])
  })
})

describe('T-0071 规则 2 inline-dialog：内联弹窗挂载清零', () => {
  it('反例 1：:append-to-body="false" 双引号命中', () => {
    const content = '<el-dialog :append-to-body="false" />'
    const violations = scanInlineDialogs(content, 'src/core/dialog/BaseDialog.vue')

    expectOnlyRule(violations, 'inline-dialog', 1)
    expect(violations[0]).toEqual({
      rule: 'inline-dialog',
      file: 'src/core/dialog/BaseDialog.vue',
      line: 1,
      match: ':append-to-body="false"',
      content
    })
  })

  it("反例 2：:append-to-body='false' 单引号命中", () => {
    const violations = scanInlineDialogs(
      ":append-to-body='false'",
      'src/modules/demo/SingleQuote.vue'
    )

    expectOnlyRule(violations, 'inline-dialog', 1)
    expect(violations[0].match).toBe(":append-to-body='false'")
  })

  it('反例 3：appendToBody: false 对象写法命中', () => {
    const violations = scanInlineDialogs(
      'const dialogProps = { appendToBody: false }',
      'src/modules/demo/useDialog.ts'
    )

    expectOnlyRule(violations, 'inline-dialog', 1)
    expect(violations[0].match).toBe('appendToBody: false')
    expect(violations[0].line).toBe(1)
  })

  it('正例：:append-to-body="true" 放行', () => {
    expect(scanInlineDialogs(':append-to-body="true"', 'src/modules/demo/Owner.vue')).toEqual([])
    expect(
      scanInlineDialogs('const dialogProps = { appendToBody: true }', 'src/core/x.ts')
    ).toEqual([])
  })

  it('注释剥离：行 / 块 / HTML 注释内的 false 配置均不报', () => {
    const content = [
      '// :append-to-body="false"',
      '/* appendToBody: false */',
      '<!-- <el-dialog :append-to-body="false" /> -->'
    ].join('\n')

    expect(scanInlineDialogs(content, 'src/modules/demo/CommentSafe.vue')).toEqual([])
  })

  it('作用域：src/core/ 等非业务目录全仓仍然生效', () => {
    const violations = scanInlineDialogs(
      ':append-to-body="false"',
      'src/core/dialog/BaseDialog.vue'
    )

    expectOnlyRule(violations, 'inline-dialog', 1)
    expect(violations[0].file).toBe('src/core/dialog/BaseDialog.vue')
  })
})

describe('T-0071 规则 3 raw-v-html：未净化动态 HTML 清零', () => {
  it('正例 1：纯模板片段 v-html="sanitizeHtml(content)" 直接调用放行（条件①不额外要求 import）', () => {
    const content = [
      '<template>',
      '  <div class="rich-body" v-html="sanitizeHtml(content)"></div>',
      '</template>'
    ].join('\n')

    expect(scanRawVHtml(content, 'src/modules/info/views/InfoDetailView.vue')).toEqual([])
  })

  it('正例 2：含 <script> 的完整 SFC 中 v-html="sanitizeHtml(infoBody)" 放行', () => {
    const content = [
      '<template>',
      '  <section v-html="sanitizeHtml(infoBody)"></section>',
      '</template>',
      '',
      '<script setup lang="ts">',
      'const infoBody = "<p>正文</p>"',
      '</script>'
    ].join('\n')

    expect(scanRawVHtml(content, 'src/modules/info/views/InfoDetailView.vue')).toEqual([])
  })

  it('正例 3：FieldWidget.vue 同款 import + computed(() => sanitizeHtml(...)) + v-html="sanitizedHtmlContent" 放行', () => {
    const content = [
      '<template>',
      '  <div class="vfj-html-text" v-html="sanitizedHtmlContent"></div>',
      '</template>',
      '',
      '<script setup lang="ts">',
      "import { computed } from 'vue'",
      "import { sanitizeHtml } from '@/core/utils/sanitizeHtml'",
      'const staticTextContent = computed(() => "hello")',
      'const sanitizedHtmlContent = computed(() => sanitizeHtml(staticTextContent.value))',
      '</script>'
    ].join('\n')

    expect(scanRawVHtml(content, 'src/flow/dynamic-form/widgets/FieldWidget.vue')).toEqual([])
  })

  it('反例 1：裸 v-html 指令命中', () => {
    const violations = scanRawVHtml(
      '<template><div v-html></div></template>',
      'src/modules/demo/Raw.vue'
    )

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0].match).toBe('v-html')
    expect(violations[0].line).toBe(1)
  })

  it('反例 2：v-html="content" 裸绑变量命中', () => {
    const content = '<template><div v-html="content"></div></template>'
    const violations = scanRawVHtml(content, 'src/modules/demo/Raw.vue')

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0]).toEqual({
      rule: 'raw-v-html',
      file: 'src/modules/demo/Raw.vue',
      line: 1,
      match: 'v-html="content"',
      content
    })
  })

  it('反例 3：v-html="sanitizeHtml" 仅标识符但未调用命中', () => {
    const violations = scanRawVHtml(
      '<template><div v-html="sanitizeHtml"></div></template>',
      'src/modules/demo/Ident.vue'
    )

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0].match).toBe('v-html="sanitizeHtml"')
  })

  it('反例 4：伪装 sanitizedXxx 但无真实 sanitizeHtml( 调用命中', () => {
    const content = [
      '<template>',
      '  <div v-html="sanitizedHtmlContent"></div>',
      '</template>',
      '<script setup lang="ts">',
      "import { sanitizeHtml } from '@/core/utils/sanitizeHtml'",
      'const sanitizedHtmlContent = rawHtml',
      '</script>'
    ].join('\n')
    const violations = scanRawVHtml(content, 'src/modules/demo/Fake.vue')

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0].line).toBe(2)
    expect(violations[0].match).toBe('v-html="sanitizedHtmlContent"')
  })

  it('反例 5：有 sanitizeHtml( 调用但未导入命中', () => {
    const content = [
      '<template>',
      '  <div v-html="sanitizedHtmlContent"></div>',
      '</template>',
      '<script setup lang="ts">',
      'const sanitizedHtmlContent = computed(() => sanitizeHtml(rawHtml.value))',
      '</script>'
    ].join('\n')
    const violations = scanRawVHtml(content, 'src/modules/demo/NoImport.vue')

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0].line).toBe(2)
  })

  it('反例 6：v-html="\'<b>x</b>\'" 字符串字面量命中', () => {
    const content = `<template><div v-html="'<b>x</b>'"></div></template>`
    const violations = scanRawVHtml(content, 'src/modules/demo/Literal.vue')

    expectOnlyRule(violations, 'raw-v-html', 1)
    expect(violations[0].content).toContain(`v-html="'<b>x</b>'"`)
  })

  it('注释内 v-html 不报（HTML 注释属性与裸指令均剥离）', () => {
    const content = [
      '<!-- <div v-html="content"></div> -->',
      '<!-- v-html -->',
      '<template><div class="safe">已净化内容</div></template>'
    ].join('\n')

    expect(scanRawVHtml(content, 'src/modules/demo/Comment.vue')).toEqual([])
  })

  it('.ts 文件中的 v-html 文本不报（规则 3 仅 .vue 生效）', () => {
    expect(scanRawVHtml('<div v-html="content"></div>', 'src/modules/demo/not-vue.ts')).toEqual([])
  })
})

describe('T-0071 规则 4 gate-bypass：门禁绕过指令原始行扫描', () => {
  it('反例 1：注释内的 eslint-disable 也被捕获（原始行扫描）', () => {
    const content = '// eslint-disable'
    const violations = scanGateBypass(content, 'src/core/example.ts')

    expectOnlyRule(violations, 'gate-bypass', 1)
    expect(violations[0]).toEqual({
      rule: 'gate-bypass',
      file: 'src/core/example.ts',
      line: 1,
      match: 'eslint-disable',
      content
    })
  })

  it('反例 2：eslint-disable-next-line max-lines 命中', () => {
    const violations = scanGateBypass(
      '// eslint-disable-next-line max-lines',
      'src/core/example.ts'
    )

    expectOnlyRule(violations, 'gate-bypass', 1)
    expect(violations[0].match).toBe('eslint-disable')
  })

  it('反例 3：@ts-ignore 命中', () => {
    const violations = scanGateBypass('// @ts-ignore', 'src/core/example.ts')

    expectOnlyRule(violations, 'gate-bypass', 1)
    expect(violations[0].match).toBe('@ts-ignore')
  })

  it('反例 4：@ts-expect-error 命中', () => {
    const violations = scanGateBypass('/* @ts-expect-error 后端契约遗留 */', 'src/core/example.ts')

    expectOnlyRule(violations, 'gate-bypass', 1)
    expect(violations[0].match).toBe('@ts-expect-error')
  })

  it('正例：普通文本 eslint-disabled 不应被 eslint-disable 误报', () => {
    const violations = scanGateBypass('const flag = "eslint-disabled"', 'src/core/example.ts')

    expect(violations).toEqual([])
  })

  it('oa-api.ts 直接调用 scanGateBypass 返回 []，anonymous 内容正常扫描', () => {
    expect(OA_API_RELATIVE_PATH).toBe('src/types/api/oa-api.ts')
    expect(scanGateBypass('// eslint-disable', OA_API_RELATIVE_PATH)).toEqual([])
    expect(scanGateBypass('// eslint-disable', 'D:\\repo\\src\\types\\api\\oa-api.ts')).toEqual([])

    const anonymous = scanGateBypass('// eslint-disable', 'anonymous')
    expectOnlyRule(anonymous, 'gate-bypass', 1)
  })
})

describe('T-0071 scanProjectHardening：临时工程四规则聚合', () => {
  it('临时工程精准检出 Bad.vue 四类各 1 条，scannedCount 只计 3 个有效源码文件', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-hardening-gate-'))
    try {
      const badFile = path.join(tempDir, 'src', 'modules', 'demo', 'Bad.vue')
      const allowedFile = path.join(tempDir, 'src', 'core', 'Allowed.ts')
      const cleanFile = path.join(tempDir, 'src', 'modules', 'demo', 'Clean.ts')
      const oaApiFile = path.join(tempDir, 'src', 'types', 'api', 'oa-api.ts')
      const dtsFile = path.join(tempDir, 'src', 'components.d.ts')

      fs.mkdirSync(path.dirname(badFile), { recursive: true })
      fs.mkdirSync(path.dirname(allowedFile), { recursive: true })
      fs.mkdirSync(path.dirname(oaApiFile), { recursive: true })

      fs.writeFileSync(
        badFile,
        [
          '<template>',
          '  <div class="bad" :append-to-body="false" v-html="rawHtml" />',
          '</template>',
          '',
          '<script setup lang="ts">',
          'const payload: Record<string, unknown> = {}',
          '// eslint-disable-next-line',
          '</script>'
        ].join('\n'),
        'utf-8'
      )
      // src/core/ 规则 1 豁免：同款 Record<string, unknown> 不应报
      fs.writeFileSync(allowedFile, 'const payload: Record<string, unknown> = {}', 'utf-8')
      fs.writeFileSync(cleanFile, 'export const ok = true', 'utf-8')
      // 自动生成接口类型文件（合法未篡改快照）与 .d.ts 声明文件均不计入 src 源码 scannedCount
      const validOaApiContent = fs.readFileSync(
        path.join(process.cwd(), OA_API_RELATIVE_PATH),
        'utf-8'
      )
      fs.writeFileSync(oaApiFile, validOaApiContent, 'utf-8')
      fs.writeFileSync(dtsFile, '/* eslint-disable */', 'utf-8')

      const { violations, scannedCount } = scanProjectHardening(path.join(tempDir, 'src'), tempDir)

      expect(scannedCount).toBe(3)
      expect(violations).toHaveLength(4)
      expect(violations.map((item) => item.rule).sort()).toEqual([
        'gate-bypass',
        'inline-dialog',
        'raw-v-html',
        'weak-type'
      ])

      const badViolations = violations.filter((item) =>
        normalizePath(item.file).includes('src/modules/demo/Bad.vue')
      )
      expect(badViolations).toHaveLength(4)
      expect(badViolations.map((item) => item.line).sort((left, right) => left - right)).toEqual([
        2, 2, 6, 7
      ])
      expect(
        violations.every((item) => normalizePath(item.file).includes('src/modules/demo/Bad.vue'))
      ).toBe(true)
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('目标目录缺失时返回 { violations: [], scannedCount: 0 }', () => {
    const missingDir = path.join(os.tmpdir(), `oa-hardening-gate-missing-${Date.now()}`)

    expect(scanProjectHardening(missingDir, os.tmpdir())).toEqual({
      violations: [],
      scannedCount: 0
    })
  })
})

describe('T-0071 scanFileContent：声明文件与按路径聚合行为', () => {
  it('*.d.ts 声明文件整体返回 []', () => {
    expect(scanFileContent('// eslint-disable', 'src/components.d.ts')).toEqual([])
    expect(
      scanFileContent('const payload: Record<string, unknown> = {}', 'src/types/legacy.d.ts')
    ).toEqual([])
  })

  it('src/modules/x.ts 聚合 weak-type / inline-dialog / gate-bypass（raw-v-html 仅 .vue 生效）', () => {
    const content = [
      'const payload: Record<string, unknown> = {}',
      ':append-to-body="false"',
      '<div v-html="raw"></div>',
      '// eslint-disable'
    ].join('\n')

    const violations = scanFileContent(content, 'src/modules/demo/Aggregate.ts')

    expect(violations.map((item) => item.rule)).toEqual([
      'weak-type',
      'inline-dialog',
      'gate-bypass'
    ])
  })

  it('匿名内容（无项目路径）按四类规则全量扫描', () => {
    const content = [
      'const payload: Record<string, unknown> = {}',
      ':append-to-body="false"',
      '<div v-html="raw"></div>',
      '// eslint-disable'
    ].join('\n')

    const violations = scanFileContent(content, 'anonymous')

    expect(violations.map((item) => item.rule)).toEqual([
      'weak-type',
      'inline-dialog',
      'raw-v-html',
      'gate-bypass'
    ])
  })
})

describe('T-0081 规则 5 api-unknown：接口层弱响应类型与裸调用清零', () => {
  const apiFile = 'src/api/demo/demo.ts'

  it('反例 1：Promise<unknown> 与 ApiResult<unknown> 均精准拦截', () => {
    const content = [
      'export function fetchA(): Promise<unknown> { return http.get<string>("/a") }',
      'export type BadRes = ApiResult<unknown>',
      'export function fetchB(): Promise<ApiResult<unknown>> { return http.get<ApiResult<string>>("/b") }'
    ].join('\n')

    const violations = scanApiUnknown(content, apiFile)
    expectOnlyRule(violations, 'api-unknown', 3)
    expect(violations.map((item) => ({ line: item.line, match: item.match }))).toEqual([
      { line: 1, match: 'Promise<unknown>' },
      { line: 2, match: 'ApiResult<unknown>' },
      { line: 3, match: 'ApiResult<unknown>' }
    ])
  })

  it('反例 2：http/httpClient.(get|post|put|delete|request)<unknown>(、uploadFiles<unknown>(、requestPreserving<unknown>( 全拦截', () => {
    const content = [
      'http.get<unknown>("/a")',
      'http.post<unknown>("/b", {})',
      'http.put<unknown>("/c", {})',
      'http.delete<unknown>("/d")',
      'http.request<unknown>({ url: "/e" })',
      'httpClient.request<unknown>({ url: "/g" })',
      'uploadFiles<unknown>("/upload", files)',
      'requestPreserving<unknown>({ url: "/f" })'
    ].join('\n')

    const violations = scanApiUnknown(content, apiFile)
    expectOnlyRule(violations, 'api-unknown', 8)
    expect(violations.map((item) => item.match)).toEqual([
      'http.get<unknown>(',
      'http.post<unknown>(',
      'http.put<unknown>(',
      'http.delete<unknown>(',
      'http.request<unknown>(',
      'httpClient.request<unknown>(',
      'uploadFiles<unknown>(',
      'requestPreserving<unknown>('
    ])
  })

  it('反例 3：未传 <T> 泛型参数的裸 http/httpClient.*( / uploadFiles( / requestPreserving( 调用全拦截', () => {
    const content = [
      'http.get("/a")',
      'http.post("/b", {})',
      'http.put("/c", {})',
      'http.delete("/d")',
      'http.request({ url: "/e" })',
      'httpClient.get("/g")',
      'uploadFiles("/upload", files)',
      'requestPreserving({ url: "/f" })'
    ].join('\n')

    const violations = scanApiUnknown(content, apiFile)
    expectOnlyRule(violations, 'api-unknown', 8)
    expect(violations.map((item) => item.match)).toEqual([
      'http.get(',
      'http.post(',
      'http.put(',
      'http.delete(',
      'http.request(',
      'httpClient.get(',
      'uploadFiles(',
      'requestPreserving('
    ])
  })

  it('防吞行：字符串中的 "**/oa/**" 不会触发假块注释吞掉后续裸调用', () => {
    const content = [
      'const pattern = "**/oa/**"',
      'export const load = () => http.get("/real")'
    ].join('\n')

    const violations = scanApiUnknown(content, apiFile)
    expectOnlyRule(violations, 'api-unknown', 1)
    expect(violations[0].line).toBe(2)
    expect(violations[0].match).toBe('http.get(')
  })

  it('正例：显式强类型调用、注释/字符串字面量与辅助函数 raw: unknown 均放行', () => {
    const content = [
      '// http.get("/commented") Promise<unknown>',
      '/* uploadFiles("/commented") ApiResult<unknown> */',
      'const doc = "http.post(\'/literal\') Promise<unknown>"',
      'interface UserDto { id: number }',
      'export function normalize(raw: unknown): string { return String(raw ?? "") }',
      'export const getUser = (): Promise<UserDto> => http.get<UserDto>("/user")',
      'export const saveUser = (): Promise<void> => http.post<void>("/user", {})',
      'export const putUser = () => http.put<UserDto>("/user", {})',
      'export const delUser = () => http.delete<void>("/user")',
      'export const reqUser = () => http.request<ApiResult<UserDto>>({ url: "/user" })',
      'export const reqClient = () => httpClient.request<ApiResult<UserDto>>({ url: "/user" })',
      'export const up = () => uploadFiles<string[]>("/upload", [])',
      'export const keep = () => requestPreserving<UserDto>({ url: "/keep" })'
    ].join('\n')

    expect(scanApiUnknown(content, apiFile)).toEqual([])
  })

  it('作用域：仅 src/api/** 生效；src/modules/**、src/core/**、tests/** 与 *.d.ts 豁免', () => {
    const bad = 'export const x = () => http.get("/x")'

    expect(API_UNKNOWN_SCOPE_PREFIX).toBe('src/api/')
    expect(scanApiUnknown(bad, 'src/api/oa/demo.ts')).toHaveLength(1)
    for (const exemptFile of [
      'src/modules/demo/index.ts',
      'src/core/http/index.ts',
      'tests/unit/api-demo.spec.ts',
      'src/api/demo.d.ts'
    ]) {
      expect(scanApiUnknown(bad, exemptFile)).toEqual([])
    }
  })
})

describe('T-0081 规则 6 test-cast：tests/** 暴力强转与 any 注解清零', () => {
  const testFile = 'tests/unit/demo/sample.spec.ts'

  it('反例 1：as any / as unknown as / (x as unknown) as T / as never / : any / any[] / Array<any> 全部精准命中', () => {
    const content = [
      'const a = raw as any',
      'const b = raw as unknown as { id: number }',
      'const c = (raw as unknown) as { id: number }',
      'const d = raw as never',
      'const e: any = 1',
      'const f: any[] = []',
      'const g: Array<any> = []'
    ].join('\n')

    const violations = scanTestCasts(content, testFile)
    expectOnlyRule(violations, 'test-cast', 7)
    expect(violations.map((item) => ({ line: item.line, match: item.match }))).toEqual([
      { line: 1, match: 'as any' },
      { line: 2, match: 'as unknown as' },
      { line: 3, match: 'as unknown as' },
      { line: 4, match: 'as never' },
      { line: 5, match: ': any' },
      { line: 6, match: 'any[]' },
      { line: 7, match: 'any' }
    ])
  })

  it('防吞行 1：Playwright glob "**/oa/**" 后紧跟 as unknown as 不吞行、全量拦截', () => {
    const content = [
      'await page.route("**/oa/**", (route) => route.continue())',
      'const sawShell = Boolean((window as unknown as Record<string, boolean>).__sawAppShell)',
      'const sawMark = Boolean((window as unknown as Record<string, boolean>).__sawWatermark)'
    ].join('\n')

    const violations = scanTestCasts(content, 'tests/e2e/sample.spec.ts')
    expectOnlyRule(violations, 'test-cast', 2)
    expect(violations.map((item) => ({ line: item.line, match: item.match }))).toEqual([
      { line: 2, match: 'as unknown as' },
      { line: 3, match: 'as unknown as' }
    ])
  })

  it('防漏扫 2：单测字符串内的 "<!--" 绝不触发 HTML 注释状态机导致后续 as any 漏扫', () => {
    const content = [
      'const htmlSnippet = "<!-- <div>unclosed html comment in string"',
      'const leaked = payload as any',
      'const alsoLeaked = payload as never'
    ].join('\n')

    const violations = scanTestCasts(content, testFile)
    expectOnlyRule(violations, 'test-cast', 2)
    expect(violations.map((item) => ({ line: item.line, match: item.match }))).toEqual([
      { line: 2, match: 'as any' },
      { line: 3, match: 'as never' }
    ])
  })

  it('正例：expect.any(...)、注释/字符串字面量与合法单次类型收窄均不误报', () => {
    const content = [
      '// const ignored = raw as any',
      '/* const ignored2 = raw as unknown as Foo */',
      'const text = "raw as never; const x: any = 1"',
      'expect(payload).toEqual({ id: expect.any(Number), name: expect.any(String) })',
      'const widened = payload as unknown',
      'const narrowed = payload as { id: number }',
      'try { run() } catch (err: unknown) { expect(err).toBeDefined() }'
    ].join('\n')

    expect(scanTestCasts(content, testFile)).toEqual([])
  })

  it('白名单精确边界：仅放行 tests/helpers/** 与 2 份门禁自测文件，严禁扩大', () => {
    const bad = 'const bad = raw as unknown as { id: number }'

    expect(TEST_CAST_EXEMPT_PREFIXES).toEqual(['tests/helpers/'])
    expect(TEST_CAST_EXEMPT_FILES).toEqual([
      'tests/unit/hardening-gates.spec.ts',
      'tests/unit/flow/flow-field-grid-gate.spec.ts'
    ])

    for (const allowedFile of [
      'tests/helpers/api-mocks.ts',
      'tests/helpers/nested/dom-bridge.ts',
      'D:\\repo\\tests\\helpers\\api-mocks.ts',
      'tests/unit/hardening-gates.spec.ts',
      'tests/unit/flow/flow-field-grid-gate.spec.ts',
      'src/modules/demo/not-test.ts'
    ]) {
      expect(scanTestCasts(bad, allowedFile)).toEqual([])
    }

    for (const blockedFile of [
      'tests/unit/other.spec.ts',
      'tests/e2e/other.spec.ts',
      'tests/helpers-fake/bridge.ts',
      'tests/unit/hardening-gates-extra.spec.ts'
    ]) {
      expectOnlyRule(scanTestCasts(bad, blockedFile), 'test-cast', 1)
    }
  })
})

describe('T-0081 规则 7 oa-api-tamper：oa-api.ts 横幅与 SHA-256 防篡改', () => {
  const realOaApiContent = fs.readFileSync(path.join(process.cwd(), OA_API_RELATIVE_PATH), 'utf-8')

  it('正例：真实 src/types/api/oa-api.ts（LF 与 CRLF 换行）均通过横幅与 SHA-256 校验', () => {
    const lfContent = realOaApiContent.replace(/\r\n/g, '\n')
    const crlfContent = lfContent.replace(/\n/g, '\r\n')

    expect(lfContent.startsWith(OA_API_GENERATED_BANNER)).toBe(true)
    expect(computeOaApiSha256(lfContent)).toBe(OA_API_EXPECTED_SHA256)
    expect(computeOaApiSha256(crlfContent)).toBe(OA_API_EXPECTED_SHA256)
    expect(scanOaApiTamper(lfContent)).toEqual([])
    expect(scanOaApiTamper(crlfContent)).toEqual([])
  })

  it('反例 1：保留横幅但手工追加代码 -> 触发 sha256-mismatch', () => {
    const tampered = `${realOaApiContent}\nexport type ManualBackdoor = Record<string, unknown>\n`
    const violations = scanOaApiTamper(tampered)

    expectOnlyRule(violations, 'oa-api-tamper', 1)
    expect(violations[0].match).toMatch(/^sha256-mismatch:[a-f0-9]{12}$/)
  })

  it('反例 2：删改自动生成横幅 -> 触发 missing-generated-banner 与 sha256-mismatch', () => {
    const tampered = '// eslint-disable\nexport type paths = Record<string, never>\n'
    const violations = scanOaApiTamper(tampered)

    expectOnlyRule(violations, 'oa-api-tamper', 2)
    expect(violations.map((item) => item.match)[0]).toBe('missing-generated-banner')
    expect(violations.map((item) => item.match)[1]).toMatch(/^sha256-mismatch:/)
  })

  it('作用域：非 oa-api.ts 的 src/ 文件直接返回 []', () => {
    expect(scanOaApiTamper('export const a = 1', 'src/modules/demo/a.ts')).toEqual([])
  })
})

describe('T-0081 scanProjectHardening：临时工程七规则聚合（含 tests/ 与 oa-api.ts 篡改）', () => {
  it('同步检出 api-unknown、test-cast 与 oa-api-tamper，且 oa-api.ts 保持规则 1/4 豁免、白名单测试文件豁免', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-hardening-t0081-'))
    try {
      const apiBad = path.join(tempDir, 'src', 'api', 'demo.ts')
      const oaApi = path.join(tempDir, 'src', 'types', 'api', 'oa-api.ts')
      const testBad = path.join(tempDir, 'tests', 'unit', 'bad.spec.ts')
      const testHelper = path.join(tempDir, 'tests', 'helpers', 'bridge.ts')
      const gateSelfTest = path.join(tempDir, 'tests', 'unit', 'hardening-gates.spec.ts')
      const flowGateSelfTest = path.join(
        tempDir,
        'tests',
        'unit',
        'flow',
        'flow-field-grid-gate.spec.ts'
      )

      for (const file of [apiBad, oaApi, testBad, testHelper, gateSelfTest, flowGateSelfTest]) {
        fs.mkdirSync(path.dirname(file), { recursive: true })
      }

      fs.writeFileSync(apiBad, 'export const load = () => http.get("/demo")', 'utf-8')
      // 含门禁绕过指令与弱类型，验证规则 1/4 仍对 oa-api.ts 豁免，但规则 7 精准拦截篡改
      fs.writeFileSync(
        oaApi,
        '// eslint-disable\nexport type Hack = Record<string, unknown>\n',
        'utf-8'
      )
      fs.writeFileSync(
        testBad,
        [
          'const glob = "**/oa/**"',
          'const html = "<!--"',
          'const x = raw as unknown as { id: number }',
          'const y = raw as any'
        ].join('\n'),
        'utf-8'
      )
      fs.writeFileSync(testHelper, 'export const bridge = (x: unknown) => x as any', 'utf-8')
      fs.writeFileSync(gateSelfTest, 'const sample = raw as never', 'utf-8')
      fs.writeFileSync(flowGateSelfTest, 'const sample: any = 1', 'utf-8')

      const { violations, scannedCount } = scanProjectHardening(path.join(tempDir, 'src'), tempDir)

      // 计入 src/api/demo.ts + tests/unit/bad.spec.ts 共 2 个有效扫描文件
      expect(scannedCount).toBe(2)

      const apiViolations = violations.filter((item) => item.rule === 'api-unknown')
      const testViolations = violations.filter((item) => item.rule === 'test-cast')
      const tamperViolations = violations.filter((item) => item.rule === 'oa-api-tamper')

      expect(apiViolations).toHaveLength(1)
      expect(testViolations).toHaveLength(2)
      expect(tamperViolations).toHaveLength(2)
      // oa-api.ts 不触发 gate-bypass 或 weak-type
      expect(violations.filter((item) => item.rule === 'gate-bypass')).toEqual([])
      expect(violations.filter((item) => item.rule === 'weak-type')).toEqual([])
      // 白名单文件均不触发 test-cast
      expect(
        testViolations.every((item) => normalizePath(item.file).includes('tests/unit/bad.spec.ts'))
      ).toBe(true)
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })
})

describe('T-0087 规则 8 token-in-url & js-href-uri：URL 凭据与 javascript: 伪协议清零', () => {
  it('token-in-url 反例：字符串字面量、模板字面量 Head/Middle/Tail 与 .vue 模板均精准命中且行号准确', () => {
    const tsContent = [
      'const u1 = "/oa/dlid/1/1?token=abc"',
      "const u2 = '/oa/onlinePreview?fileId=1&token=xyz'",
      'const u3 = `/oa/dlid/${id}/1?token=${tok}`',
      'const u4 = `?token=${tok}`',
      'const u5 = `${base}&TOKEN=999`'
    ].join('\n')

    const tsViolations = scanTokenInUrl(tsContent, 'src/modules/demo/url.ts')
    expectOnlyRule(tsViolations, 'token-in-url', 5)
    expect(tsViolations.map((item) => item.line)).toEqual([1, 2, 3, 4, 5])

    const vueContent = [
      '<template>',
      '  <img src="/oa/dlid/1/1?token=leaked" />',
      '</template>',
      '<script setup lang="ts">',
      'const q = `${base}?a=1&token=${tok}`',
      '</script>'
    ].join('\n')
    const vueViolations = scanTokenInUrl(vueContent, 'src/modules/demo/BadUrl.vue')
    expectOnlyRule(vueViolations, 'token-in-url', 2)
    expect(vueViolations.map((item) => item.line).sort((a, b) => a - b)).toEqual([2, 5])
  })

  it('token-in-url 防吞行与豁免：**/oa/** / <!-- 字符串不吞行；正则字面量与注释零误报（保护 quillCompat / sanitizeHtml）', () => {
    const withFakeComments = [
      'const glob = "**/oa/**"',
      'const html = "<!--"',
      'const leaked = `/oa/dlid/${id}/1?token=${t}`'
    ].join('\n')
    const hits = scanTokenInUrl(withFakeComments, 'src/modules/demo/NoSwallow.ts')
    expectOnlyRule(hits, 'token-in-url', 1)
    expect(hits[0].line).toBe(3)

    const safeContent = [
      '// 历史遗留 /oa/dlid/1/1?token=xxx 已清理',
      '/* &token=ignored */',
      'const stripRe = /([?&])token=[^&#]*/gi',
      "const headerKey = 'token'",
      "const headers = { token: 'ok' }"
    ].join('\n')
    expect(scanTokenInUrl(safeContent, 'src/components/rich-text/quillCompat.ts')).toEqual([])

    const safeVue = [
      '<template>',
      '  <!-- <img src="/oa/dlid/1/1?token=commented" /> -->',
      '  <img :src="blobUrl" />',
      '</template>'
    ].join('\n')
    expect(scanTokenInUrl(safeVue, 'src/modules/demo/Safe.vue')).toEqual([])

    // 真实富文本适配层与净化器零误报
    const quillSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/components/rich-text/quillCompat.ts'),
      'utf-8'
    )
    const sanitizeSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/core/utils/sanitizeHtml.ts'),
      'utf-8'
    )
    expect(scanTokenInUrl(quillSrc, 'src/components/rich-text/quillCompat.ts')).toEqual([])
    expect(scanTokenInUrl(sanitizeSrc, 'src/core/utils/sanitizeHtml.ts')).toEqual([])
  })

  it('js-href-uri 反例与正例：精准拦截静态/动态 href="javascript:..."，注释与正常链接放行', () => {
    const badVue = [
      '<template>',
      '  <a href="javascript:;" @click="go">链接1</a>',
      "  <a href='JavaScript:void(0)'>链接2</a>",
      '  <a',
      '    class="issue-link"',
      '    :href="\'javascript:;\'"',
      '  >链接3</a>',
      '</template>'
    ].join('\n')

    const hits = scanJsHrefUri(badVue, 'src/modules/demo/BadHref.vue')
    expectOnlyRule(hits, 'js-href-uri', 3)
    expect(hits.map((item) => item.line)).toEqual([2, 3, 6])

    const safeVue = [
      '<template>',
      '  <!-- <a href="javascript:;">注释内忽略</a> -->',
      '  <a href="https://example.com" target="_blank" rel="noopener noreferrer">外链</a>',
      '  <button type="button" @click="go">安全按钮</button>',
      '</template>'
    ].join('\n')
    expect(scanJsHrefUri(safeVue, 'src/modules/demo/SafeHref.vue')).toEqual([])
    expect(scanJsHrefUri('<a href="javascript:;">x</a>', 'src/modules/demo/plain.ts')).toEqual([])
  })
})

describe('T-0087 规则 9 platform-global / raw-download-anchor / dynamic-script-injection', () => {
  it('platform-global 反例：window.* / globalThis.* / document.cookie|title / URL.* / createElement("a") / 裸全局全拦截', () => {
    const content = [
      'const glob = "**/oa/**"',
      'const html = "<!--"',
      'window.open("/a")',
      'window.close()',
      'window.print()',
      'window.localStorage.getItem("k")',
      'window.sessionStorage.setItem("k", "v")',
      'window.indexedDB.open("db")',
      'window.location.reload()',
      'window.history.back()',
      'globalThis.open("/b")',
      'globalThis.localStorage.clear()',
      'globalThis.sessionStorage.clear()',
      'globalThis.location.assign("/")',
      'const c = document.cookie',
      'document.title = "OA"',
      'const u = URL.createObjectURL(blob)',
      'URL.revokeObjectURL(u)',
      'const a = document.createElement("a")',
      'localStorage.getItem("x")',
      'sessionStorage.setItem("y", "1")',
      'indexedDB.open("z")',
      'history.back()',
      'open("/raw")'
    ].join('\n')

    const hits = scanPlatformGlobals(content, 'src/modules/demo/Coupled.ts')
    expectOnlyRule(hits, 'platform-global', 22)
    expect(hits.map((item) => item.line)).toEqual([
      3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24
    ])
    expect(hits.some((item) => item.match === "document.createElement('a')")).toBe(true)
  })

  it('platform-global 正例：局部声明、属性名、类型注解、注释、字符串与合法 DOM API 均零误报', () => {
    const safeContent = [
      '// window.open("/comment") localStorage.clear()',
      '/* document.createElement("a") URL.createObjectURL(b) */',
      "const doc = \"window.open('/x'); sessionStorage.getItem('k')\"",
      'interface NavModel { location: string; history: string[]; open: () => void }',
      'function open(id: number) { return id }',
      'const close = () => true',
      'const print = (flag: boolean) => flag',
      'const obj = { open: 1, location: "fz", history: [] }',
      'export function run(location: string) {',
      '  const canvas = document.createElement("canvas")',
      '  return [open(1), close(), print(true), obj.open, location, canvas]',
      '}'
    ].join('\n')

    expect(scanPlatformGlobals(safeContent, 'src/modules/demo/Clean.ts')).toEqual([])
  })

  it('PLATFORM_BRIDGE_ALLOWLIST 锁死精确边界：仅 4 项桥接白名单豁免，非白名单 src/core/** 仍拦截', () => {
    expect(PLATFORM_BRIDGE_ALLOWLIST).toEqual([
      'src/core/platform/',
      'src/core/storage/index.ts',
      'src/core/http/transfer.ts',
      'src/core/lodop/index.ts'
    ])

    const sample = 'window.open("/x"); URL.createObjectURL(b); document.createElement("a")'
    for (const allowed of [
      'src/core/platform/navigation.ts',
      'src/core/platform/file.ts',
      'src/core/storage/index.ts',
      'src/core/http/transfer.ts',
      'src/core/lodop/index.ts'
    ]) {
      expect(scanPlatformGlobals(sample, allowed)).toEqual([])
    }

    for (const blocked of [
      'src/core/utils/sanitizeHtml.ts',
      'src/core/feedback/payloadBuilder.ts',
      'src/core/storage/extra.ts',
      'src/core/http/instance.ts',
      'src/core/platform-fake/bridge.ts',
      'src/modules/demo/Bad.ts'
    ]) {
      expectOnlyRule(scanPlatformGlobals(sample, blocked), 'platform-global', 3)
    }
  })

  it('raw-download-anchor：精准拦截单行与跨行 <a download> / <a :download> / <a v-bind:download>，注释与普通属性零误报', () => {
    const badVue = [
      '<template>',
      '  <a href="/a.pdf" download>下载1</a>',
      '  <a',
      '    :href="url"',
      "    :title=\"a > b ? 'x' : 'y'\"",
      '    :download="fileName"',
      '  >下载2</a>',
      '  <a',
      '    href="/b.pdf"',
      '    v-bind:download="name"',
      '  >下载3</a>',
      '</template>'
    ].join('\n')

    const hits = scanRawDownloadAnchor(badVue, 'src/modules/demo/BadDownload.vue')
    expectOnlyRule(hits, 'raw-download-anchor', 3)
    expect(hits.map((item) => item.line)).toEqual([2, 6, 10])

    const safeVue = [
      '<template>',
      '  <!-- <a href="/x" download="commented.pdf">忽略</a> -->',
      '  <a href="https://example.com" title="download" class="download-btn">安全外链</a>',
      '  <a-button download>非原生锚点</a-button>',
      '</template>'
    ].join('\n')
    expect(scanRawDownloadAnchor(safeVue, 'src/modules/demo/SafeDownload.vue')).toEqual([])
  })

  it('dynamic-script-injection 与 DYNAMIC_SCRIPT_ALLOWLIST：仅放行 src/core/platform/print.ts，其余含 core/platform/file.ts 均拦截', () => {
    expect(DYNAMIC_SCRIPT_ALLOWLIST).toEqual(['src/core/platform/print.ts'])

    const badCode = [
      'const s1 = document.createElement("script")',
      "const s2 = document.createElement('SCRIPT')",
      'const s3 = window.document.createElement(`script`)'
    ].join('\n')

    expect(scanDynamicScriptInjection(badCode, 'src/core/platform/print.ts')).toEqual([])
    expect(scanDynamicScriptInjection(badCode, 'D:\\repo\\src\\core\\platform\\print.ts')).toEqual(
      []
    )

    for (const blocked of [
      'src/core/platform/file.ts',
      'src/core/lodop/index.ts',
      'src/core/utils/helper.ts',
      'src/modules/demo/Inject.ts'
    ]) {
      expectOnlyRule(scanDynamicScriptInjection(badCode, blocked), 'dynamic-script-injection', 3)
    }

    // 注释、字符串与非 script 标签放行
    const safeCode = [
      '// document.createElement("script")',
      'const text = "document.createElement(\'script\')"',
      'const div = document.createElement("div")'
    ].join('\n')
    expect(scanDynamicScriptInjection(safeCode, 'src/modules/demo/SafeDom.ts')).toEqual([])
  })

  it('临时工程聚合：scanProjectHardening 同步拦截规则 8～9 五类违规并放行精准白名单', () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-hardening-t0087-'))
    try {
      const badVue = path.join(tempDir, 'src', 'modules', 'demo', 'BadPlatform.vue')
      const badCore = path.join(tempDir, 'src', 'core', 'utils', 'badUtil.ts')
      const allowedPrint = path.join(tempDir, 'src', 'core', 'platform', 'print.ts')
      const allowedStorage = path.join(tempDir, 'src', 'core', 'storage', 'index.ts')
      const oaApi = path.join(tempDir, 'src', 'types', 'api', 'oa-api.ts')

      for (const file of [badVue, badCore, allowedPrint, allowedStorage, oaApi]) {
        fs.mkdirSync(path.dirname(file), { recursive: true })
      }

      fs.writeFileSync(
        badVue,
        [
          '<template>',
          '  <a href="javascript:;" @click="onClick">伪协议</a>',
          '  <a',
          '    href="/file"',
          '    download="a.pdf"',
          '  >直链下载</a>',
          '</template>',
          '<script setup lang="ts">',
          'const url = `/oa/dlid/1/1?token=${tok}`',
          'function onClick() {',
          '  window.open(url)',
          '}',
          '</script>'
        ].join('\n'),
        'utf-8'
      )
      fs.writeFileSync(
        badCore,
        'export const inject = () => document.createElement("script")\n',
        'utf-8'
      )
      fs.writeFileSync(
        allowedPrint,
        'export const probe = () => { window.print(); return document.createElement("script") }\n',
        'utf-8'
      )
      fs.writeFileSync(
        allowedStorage,
        'export const read = () => window.localStorage.getItem("k")\n',
        'utf-8'
      )
      const validOaApiContent = fs.readFileSync(
        path.join(process.cwd(), OA_API_RELATIVE_PATH),
        'utf-8'
      )
      fs.writeFileSync(oaApi, validOaApiContent, 'utf-8')

      const { violations } = scanProjectHardening(path.join(tempDir, 'src'), tempDir)
      expect(violations.map((item) => item.rule).sort()).toEqual([
        'dynamic-script-injection',
        'js-href-uri',
        'platform-global',
        'raw-download-anchor',
        'token-in-url'
      ])
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('ESLint D26 平台解耦门禁：拦截业务层裸 window.open / localStorage / <a download> 及禁用注释绕过，放行局部函数与 src/core/**', async () => {
    const eslint = new ESLint()

    const [vueRes] = await eslint.lintText(
      [
        '<template>',
        '  <a href="/x" download>下载</a>',
        '  <a href="/y" :download="name">动态下载</a>',
        '  <button type="button" @click="window.open(\'/z\')">开窗</button>',
        '  <span>{{ localStorage.getItem("k") }}</span>',
        '</template>',
        '<script setup lang="ts">',
        'const name = "a.pdf"',
        'function open() { return name }',
        'window.open("/script-bad")',
        'localStorage.getItem("script-bad")',
        'void open()',
        '</script>'
      ].join('\n'),
      { filePath: 'src/modules/demo/__platform-gate-probe__.vue' }
    )

    const vueRestricted = vueRes.messages.filter((m) => m.ruleId === 'vue/no-restricted-syntax')
    expect(vueRestricted).toHaveLength(4)
    expect(vueRes.messages.some((m) => m.ruleId === 'no-restricted-properties')).toBe(true)
    expect(vueRes.messages.some((m) => m.ruleId === 'no-restricted-globals')).toBe(true)

    // 防绕过：禁止 eslint-disable no-restricted-globals / no-restricted-properties
    const [disableRes] = await eslint.lintText(
      [
        '// eslint-disable-next-line no-restricted-globals',
        'export const a = 1',
        '// eslint-disable-next-line no-restricted-properties',
        'export const b = 2'
      ].join('\n'),
      { filePath: 'src/modules/demo/__disable-probe__.ts' }
    )
    const disableHits = disableRes.messages.filter(
      (m) => m.ruleId === 'eslint-comments/no-restricted-disable'
    )
    expect(disableHits.length).toBeGreaterThanOrEqual(2)

    // 豁免：src/core/** 不受 ESLint 平台全局规则拦截（改由 check-hardening-gates 白名单守卫）
    const [coreRes] = await eslint.lintText(
      'export const openWin = () => window.open("/ok", "_blank")\n',
      { filePath: 'src/core/platform/__core-probe__.ts' }
    )
    expect(
      coreRes.messages.filter(
        (m) => m.ruleId === 'no-restricted-globals' || m.ruleId === 'no-restricted-properties'
      )
    ).toEqual([])
  })
})

describe('T-0071 / T-0081 / T-0087 真仓回归锚点：src/ + tests/ + oa-api.ts 全仓九项门禁零违规', () => {
  it('scanProjectHardening(真实 src) 返回 [] 且扫描文件数 > 1000', () => {
    // Vitest 以 Worktree 根为 cwd；全仓覆盖 src/（规则 1～5、8～9）、tests/（规则 6）与 oa-api.ts（规则 7）
    const repoRoot = process.cwd()
    const { violations, scannedCount } = scanProjectHardening(path.join(repoRoot, 'src'), repoRoot)

    expect(violations).toEqual([])
    expect(scannedCount).toBeGreaterThan(1000)
  })
})
