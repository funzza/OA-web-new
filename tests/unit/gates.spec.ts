import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, it, expect } from 'vitest'
import { ESLint } from 'eslint'
import {
  scanContent,
  scanProject,
  ALLOWED_RELATIVE_PATH,
  type ColorViolation
} from '../../scripts/check-hardcoded-colors.mjs'

describe('D18 机器门禁及反例单测验证 (gates.spec.ts)', () => {
  describe('门禁 1: check:colors 硬编码颜色扫描反例验证', () => {
    it('违规反例：发现十六进制色值与 rgb/rgba/hsl 必须产生违规报错', () => {
      const badSnippet = `
        .sample-class {
          background-color: #176be5;
          border: 1px solid #fff;
          color: rgba(35, 50, 70, 0.9);
          box-shadow: 0 0 10px hsl(210, 50%, 50%);
        }
      `
      const violations: ColorViolation[] = scanContent(badSnippet, 'src/modules/bad.vue')
      expect(violations.length).toBe(4)
      const matches: string[] = violations.map((v: ColorViolation) => v.match)
      expect(matches).toContain('#176be5')
      expect(matches).toContain('#fff')
      expect(matches.some((m: string) => m.toLowerCase().startsWith('rgba'))).toBe(true)
      expect(matches.some((m: string) => m.toLowerCase().startsWith('hsl'))).toBe(true)
    })

    it('违规反例（审查必改点）：包含 https:// 代码行出现色值不得被当成注释跳过', () => {
      const httpsSnippet = `
        <template>
          <a href="https://oa.jxhflq.com:4890/file" style="color: #ff0000">下载链接</a>
          <svg xmlns="https://www.w3.org/2000/svg" fill="#176be5"></svg>
        </template>
      `
      const violations: ColorViolation[] = scanContent(httpsSnippet, 'src/modules/https-demo.vue')
      expect(violations.length).toBe(2)
      const matches: string[] = violations.map((v: ColorViolation) => v.match)
      expect(matches).toContain('#ff0000')
      expect(matches).toContain('#176be5')
    })

    it('违规反例（审查必改点）：大写 RGB / RGBA / HSL / HSLA 必须全部被拦截', () => {
      const upperFuncSnippet = `
        .btn-test {
          color: RGB(255, 0, 0);
          background: RGBA(0, 0, 0, 0.5);
          border-color: HSL(120, 100%, 50%);
          outline-color: HSLA(240, 100%, 50%, 0.8);
        }
      `
      const violations: ColorViolation[] = scanContent(
        upperFuncSnippet,
        'src/modules/upper-func.scss'
      )
      expect(violations.length).toBe(4)
    })

    it('路径豁免反例（审查必改点）：调用 scanProject 实测仅精确豁免 src/styles/tokens.scss，业务子目录同名文件不予豁免', () => {
      expect(ALLOWED_RELATIVE_PATH).toBe('src/styles/tokens.scss')

      const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-color-test-'))
      try {
        const tempSrc = path.join(tempDir, 'src')
        const allowedFile = path.join(tempSrc, 'styles', 'tokens.scss')
        const forbiddenFile = path.join(tempSrc, 'modules', 'sub', 'tokens.scss')

        fs.mkdirSync(path.dirname(allowedFile), { recursive: true })
        fs.mkdirSync(path.dirname(forbiddenFile), { recursive: true })

        // 两个文件均写入相同的硬编码色值
        fs.writeFileSync(allowedFile, '$primary-color: #176be5;\n', 'utf-8')
        fs.writeFileSync(forbiddenFile, '$sub-color: #176be5;\n', 'utf-8')

        const result = scanProject(tempSrc, tempDir)

        expect(result.scannedCount).toBe(2)
        expect(result.violations.length).toBe(1)
        expect(result.violations[0].match).toBe('#176be5')
        expect(result.violations[0].file.replace(/\\/g, '/')).toContain(
          'src/modules/sub/tokens.scss'
        )
      } finally {
        fs.rmSync(tempDir, { recursive: true, force: true })
      }
    })

    it('合法正例：hash 路由、id 选择器、变量引用与行/块注释不应被误判', () => {
      const safeSnippet = `
        // 这里提到旧色值 #176be5 作为参考，注释不应报错
        const redirectUrl = '#/notLoginOnlineFilePreview/Index'
        const homeHash = '#/index/mfindex'
        const routerPath = '/#/'
        /* 块注释中的 #c04b4b 亦不应误判 */
        const cssVar = 'var(--blue)'
        const appElem = document.querySelector('#app')
        const externalLink = 'https://oa.jxhflq.com:4890/oa' // 尾随注释 #ffffff
      `
      const violations: ColorViolation[] = scanContent(safeSnippet, 'src/modules/safe.ts')
      expect(violations.length).toBe(0)
    })

    it('W3-Theme-Prep 违规反例：color-mix()、@container 与 CSS/SVG 具名硬编码色值必须全部拦截', () => {
      const badModernAndNamed = `
        <template>
          <svg fill="white" stroke="black"></svg>
        </template>
        <style scoped lang="scss">
        @container (min-width: 480px) {
          .panel {
            color: white;
            background-color: color-mix(in srgb, var(--blue) 20%, transparent);
            border: 1px solid gray;
          }
        }
        </style>
      `
      const violations: ColorViolation[] = scanContent(badModernAndNamed, 'src/modules/modern.vue')
      const matches = violations.map((v) => v.match.toLowerCase())
      expect(matches).toContain('white')
      expect(matches).toContain('black')
      expect(matches).toContain('@container')
      expect(matches).toContain('color-mix(')
      expect(matches).toContain('gray')
    })

    it('W3-Theme-Prep 合法正例：transparent / currentColor / inherit / initial / unset / var(--blue) / url 路径放行', () => {
      const legalCss = `
        <template>
          <svg fill="none" stroke="currentColor"></svg>
        </template>
        <style scoped lang="scss">
        .clean {
          color: currentColor;
          background: transparent url('/assets/white-logo.png') no-repeat;
          border-color: inherit;
          outline-color: initial;
          caret-color: unset;
          background-color: var(--blue);
          border: 1px solid var(--red-soft);
        }
        </style>
      `
      expect(scanContent(legalCss, 'src/modules/clean.vue')).toEqual([])
    })
  })

  describe('门禁 2 & 3 & 4: ESLint 机器规则与反例验证', () => {
    // 实例化与工程根配置对齐的 ESLint 对象
    const eslint = new ESLint()

    it('门禁 2 反例：页面/模块直调 axios 必须被 no-restricted-imports 拦截', async () => {
      const invalidAxiosCode = `
import axios from 'axios'
export const request = () => axios.get('/test')
`
      const [res] = await eslint.lintText(invalidAxiosCode, {
        filePath: 'src/modules/user/bad-request.ts'
      })

      const error = res.messages.find((m) => m.ruleId === 'no-restricted-imports')
      expect(error).toBeDefined()
      expect(error?.message).toContain('严禁直接引入 axios')
    })

    it('门禁 2 反例：页面/组件直调 @/core/http 必须被 no-restricted-imports 拦截', async () => {
      const invalidHttpVue = `<script setup lang="ts">
import { client } from '@/core/http'
export const getData = () => client.get('/test')
</script>
`
      const [res] = await eslint.lintText(invalidHttpVue, {
        filePath: 'src/components/MyTable.vue'
      })

      const error = res.messages.find((m) => m.ruleId === 'no-restricted-imports')
      expect(error).toBeDefined()
      expect(error?.message).toContain('严禁在页面或组件中直调 @/core/http')
    })

    it('门禁 2 正例：src/core/http 内导入 axios 与 src/api 内导入 @/core/http 允许放行', async () => {
      const legalHttpCore = `import axios from 'axios'\nexport const client = axios.create()\n`
      const [resCore] = await eslint.lintText(legalHttpCore, {
        filePath: 'src/core/http/client.ts'
      })
      const coreAxiosError = resCore.messages.find((m) => m.ruleId === 'no-restricted-imports')
      expect(coreAxiosError).toBeUndefined()

      const legalApi = `import { client } from '@/core/http'\nexport const getUser = () => client.get('/user')\n`
      const [resApi] = await eslint.lintText(legalApi, {
        filePath: 'src/api/user.ts'
      })
      const apiError = resApi.messages.find((m) => m.ruleId === 'no-restricted-imports')
      expect(apiError).toBeUndefined()
    })

    it('门禁 3 反例：单文件有效代码超过 400 行必须触发 max-lines 报错', async () => {
      const lines = Array.from({ length: 405 }, (_, i) => `export const val_${i} = ${i}`)
      const longCode = lines.join('\n')

      const [res] = await eslint.lintText(longCode, {
        filePath: 'src/modules/large-module.ts'
      })

      const error = res.messages.find((m) => m.ruleId === 'max-lines')
      expect(error).toBeDefined()
      expect(error?.message).toContain('400')
    })

    it('门禁 3 正例：自动生成的 src/types/api/oa-api.ts 豁免 400 行上限', async () => {
      const lines = Array.from(
        { length: 405 },
        (_, i) => `export interface Model_${i} { id: number }`
      )
      const longApiTypesCode = lines.join('\n')

      const [res] = await eslint.lintText(longApiTypesCode, {
        filePath: 'src/types/api/oa-api.ts'
      })

      const error = res.messages.find((m) => m.ruleId === 'max-lines')
      expect(error).toBeUndefined()
    })

    it('门禁 4 反例：严禁通过行内 eslint-disable 关闭核心门禁规则', async () => {
      const disableAttemptCode = `
// eslint-disable-next-line max-lines
export const dummy = 1
/* eslint-disable no-restricted-imports */
import axios from 'axios'
export const get = () => axios.get('/')
`
      const [res] = await eslint.lintText(disableAttemptCode, {
        filePath: 'src/modules/attempt-bypass.ts'
      })

      const disableError = res.messages.find(
        (m) => m.ruleId === 'eslint-comments/no-restricted-disable'
      )
      expect(disableError).toBeDefined()
      expect(disableError?.message).toMatch(/not allowed/)
    })
  }, 60000)
})
