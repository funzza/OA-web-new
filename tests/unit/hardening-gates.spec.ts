import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import {
  scanWeakTypes,
  scanInlineDialogs,
  scanRawVHtml,
  scanGateBypass,
  scanFileContent,
  scanProjectHardening,
  OA_API_RELATIVE_PATH,
  WEAK_TYPE_SCOPE_PREFIXES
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
      // 自动生成接口类型文件与 .d.ts 声明文件均不纳入扫描集
      fs.writeFileSync(oaApiFile, '// eslint-disable', 'utf-8')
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

describe('T-0071 真仓回归锚点：src/ 全仓零违规', () => {
  it('scanProjectHardening(真实 src) 返回 [] 且扫描文件数 > 1000', () => {
    // Vitest 以 Worktree 根为 cwd；main @ e101b4f 基线实测 1394 个源码文件
    // （已排除自动生成的 src/types/api/oa-api.ts 与全部 *.d.ts 声明文件）
    const repoRoot = process.cwd()
    const { violations, scannedCount } = scanProjectHardening(path.join(repoRoot, 'src'), repoRoot)

    expect(violations).toEqual([])
    expect(scannedCount).toBeGreaterThan(1000)
  })
})
