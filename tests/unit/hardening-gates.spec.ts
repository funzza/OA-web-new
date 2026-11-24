import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  scanWeakTypes,
  scanInlineDialogs,
  scanRawVHtml,
  scanGateBypass,
  scanApiUnknown,
  scanTestCasts,
  scanOaApiTamper,
  computeOaApiSha256,
  scanFileContent,
  scanProjectHardening,
  OA_API_RELATIVE_PATH,
  OA_API_GENERATED_BANNER,
  OA_API_EXPECTED_SHA256,
  WEAK_TYPE_SCOPE_PREFIXES,
  API_UNKNOWN_SCOPE_PREFIX,
  TEST_CAST_EXEMPT_PREFIXES,
  TEST_CAST_EXEMPT_FILES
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

describe('T-0071 / T-0081 真仓回归锚点：src/ + tests/ + oa-api.ts 全仓零违规', () => {
  it('scanProjectHardening(真实 src) 返回 [] 且扫描文件数 > 1000', () => {
    // Vitest 以 Worktree 根为 cwd；全仓覆盖 src/（规则 1～5）、tests/（规则 6）与 oa-api.ts（规则 7）
    const repoRoot = process.cwd()
    const { violations, scannedCount } = scanProjectHardening(path.join(repoRoot, 'src'), repoRoot)

    expect(violations).toEqual([])
    expect(scannedCount).toBeGreaterThan(1000)
  })
})
