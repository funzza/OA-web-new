import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

type DebtViolationRule =
  | 'invalid-syntax'
  | 'range-out-of-bounds'
  | 'undefined-anchor'
  | 'orphan-anchor'
  | 'unregistered-api'
  | 'duplicate-anchor'

interface DebtAnchorViolation {
  rule: DebtViolationRule
  file: string
  line: number
  match: string
  content: string
}

interface SourceAnchorReference {
  id: string
  prefix: 'BD' | 'SEC'
  num: number
  file: string
  line: number
  match: string
  content: string
}

interface DocAnchorDef {
  id: string
  file: string
  line: number
  content: string
}

interface ExtractedApiExport {
  name: string
  kind: 'function' | 'flow-api'
  file: string
  line: number
  content: string
}

interface ScanDebtAnchorsResult {
  mode: 'syntax' | 'strict'
  violations: DebtAnchorViolation[]
  scannedSourceCount: number
  scannedApiFileCount: number
  referencedAnchorCount: number
  definedAnchorCount: number
  extractedApiCount: number
}

interface DebtAnchorsModule {
  OA_API_RELATIVE_PATH: string
  resolveAllowedModuleRanges: (relPath: string) => Array<[number, number]>
  isAnchorInAllowedRange: (anchorId: string, relPath: string) => boolean
  scanSourceAnchorsInContent: (
    content: string,
    filePath: string,
    rootDir?: string
  ) => { references: SourceAnchorReference[]; violations: DebtAnchorViolation[] }
  extractDocDefinitionsAndApis: (
    content: string,
    filePath: string,
    options?: { extractApis?: boolean }
  ) => {
    definitions: Map<string, DocAnchorDef>
    registeredApis: Set<string>
    duplicates: DebtAnchorViolation[]
  }
  extractApiRequestExportsFromSource: (content: string, filePath: string) => ExtractedApiExport[]
  extractApiRequestExportsFromFiles: (
    fileEntries: Array<{ file: string; content: string }>
  ) => ExtractedApiExport[]
  scanDebtAnchors: (
    rootDir: string,
    options?: { mode?: 'syntax' | 'strict' }
  ) => ScanDebtAnchorsResult
  parseCliMode: (argv: string[]) => 'syntax' | 'strict'
}

let gate: DebtAnchorsModule

beforeAll(async () => {
  const scriptUrl = pathToFileURL(
    path.resolve(process.cwd(), 'scripts/check-debt-anchors.mjs')
  ).href
  const loaded: DebtAnchorsModule = await import(scriptUrl)
  gate = loaded
})

function writeFixtureFiles(rootDir: string, files: Array<[string, string]>): void {
  for (const [relPath, text] of files) {
    const target = path.join(rootDir, relPath)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    fs.writeFileSync(target, text, 'utf-8')
  }
}

function withTempFixture(files: Array<[string, string]>, run: (tempRoot: string) => void): void {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-debt-anchors-'))
  try {
    writeFixtureFiles(tempRoot, files)
    run(tempRoot)
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
}

describe('T-0076 债务锚点门禁：标签语法与号段边界校验', () => {
  it('正例：标准 BD/SEC 3位标签合法解析，且 *.d.ts 与 oa-api.ts 自动豁免', () => {
    const { references, violations } = gate.scanSourceAnchorsInContent(
      [
        '/**',
        ' * @backend-debt(BD-001) 全局空串防御',
        ' * @backend-debt(BD-250) @security-debt(SEC-251)',
        ' */',
        'export const ok = true'
      ].join('\n'),
      'src/api/flow/holiday.ts'
    )

    expect(violations).toEqual([])
    expect(references.map((r) => r.id)).toEqual(['BD-001', 'BD-250', 'SEC-251'])

    expect(
      gate.scanSourceAnchorsInContent('// @backend-debt(BD-000)', 'src/env.d.ts').violations
    ).toEqual([])
    expect(
      gate.scanSourceAnchorsInContent('// @backend-debt(BD-000)', gate.OA_API_RELATIVE_PATH)
        .violations
    ).toEqual([])
  })

  it('反例：缺括号、空格畸形、非3位数字、000、跨前缀全部报 invalid-syntax', () => {
    const badSnippet = [
      '// @backend-debt BD-001',
      '// @backend-debt(BD-001',
      '// @backend-debt( BD-001 )',
      '// @backend-debt(BD-12)',
      '// @backend-debt(BD-1234)',
      '// @backend-debt(BD-000)',
      '// @security-debt(SEC-000)',
      '// @backend-debt(SEC-001)',
      '// @security-debt(BD-001)'
    ].join('\n')

    const { references, violations } = gate.scanSourceAnchorsInContent(
      badSnippet,
      'src/api/sys/auth.ts'
    )
    expect(references).toEqual([])
    expect(violations).toHaveLength(9)
    expect(violations.every((v) => v.rule === 'invalid-syntax')).toBe(true)
    expect(violations.map((v) => v.line)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('号段边界：001~099 全仓放行，>=700 全仓越界，100~699 严格对齐子目录号段表', () => {
    const validCases: Array<[string, string]> = [
      ['src/core/http/types.ts', 'BD-002'],
      ['src/types/api.ts', 'SEC-039'],
      ['src/api/index.ts', 'BD-195'],
      ['src/api/sys/user.ts', 'BD-119'],
      ['src/api/system/entConfig.ts', 'SEC-122'],
      ['src/api/staff/index.ts', 'SEC-150'],
      ['src/api/file-url.ts', 'SEC-160'],
      ['src/api/file/index.ts', 'BD-165'],
      ['src/api/msg/index.ts', 'SEC-172'],
      ['src/api/home/index.ts', 'SEC-170'],
      ['src/api/profile-entrust/index.ts', 'SEC-180'],
      ['src/api/info/index.ts', 'SEC-186'],
      ['src/api/signature/index.ts', 'SEC-193'],
      ['src/api/flow/form-factory.ts', 'BD-200'],
      ['src/flow/components/FlowShell.vue', 'BD-249'],
      ['src/api/flow/holiday.ts', 'BD-250'],
      ['src/api/flow/reimburse.ts', 'SEC-264'],
      ['src/api/flow/admin-general/car.ts', 'SEC-265'],
      ['src/api/flow/admin-seal-licence/seal.ts', 'SEC-280'],
      ['src/api/flow/contract-manage/index.ts', 'BD-286'],
      ['src/api/flow/contract-manage/pcc-record.ts', 'SEC-282'],
      ['src/api/flow/contract-manage/contract-change.ts', 'SEC-283'],
      ['src/api/flow/publish-info/index.ts', 'SEC-300'],
      ['src/api/flow/hr-attendance/trip.ts', 'SEC-315'],
      ['src/api/flow/hr-staff/staff-entry.ts', 'SEC-330'],
      ['src/api/flow/fin-expense/boardExpense.ts', 'SEC-350'],
      ['src/api/flow/project-bid/deposit.ts', 'SEC-370'],
      ['src/api/project/core.ts', 'SEC-400'],
      ['src/api/project/ledger.ts', 'SEC-431'],
      ['src/api/project/contract.ts', 'SEC-450'],
      ['src/api/project/build.ts', 'BD-469'],
      ['src/api/bid-detection/bid.ts', 'SEC-471'],
      ['src/api/crm/hr-roster.ts', 'SEC-500'],
      ['src/api/crm/attendance.ts', 'SEC-525'],
      ['src/api/licence/index.ts', 'SEC-541'],
      ['src/api/car-qual/index.ts', 'SEC-555'],
      ['src/api/drp-material/drp.ts', 'SEC-565'],
      ['src/api/financial/index.ts', 'SEC-580'],
      ['src/api/administrator/index.ts', 'SEC-590'],
      ['src/api/management/index.ts', 'BD-599'],
      ['src/api/stat/processCost.ts', 'SEC-600'],
      ['src/api/performance-v1/form-builder.ts', 'SEC-625'],
      ['src/api/performance-v2-settings/templates.ts', 'SEC-650'],
      ['src/api/performance-v2-eval/selfForm.ts', 'SEC-670'],
      ['src/api/performance-v2-hr/summary.ts', 'SEC-685'],
      ['src/modules/crm-hr/views/StaffView.vue', 'SEC-501'],
      ['src/modules/flow/holiday/views/HolidayView.vue', 'BD-255'],
      ['src/modules/flow/contract-manage/views/AlterationOfContractView.vue', 'BD-288'],
      ['src/modules/flow/contract-manage/views/ContractCachetApplyNewView.vue', 'SEC-280']
    ]

    for (const [relPath, id] of validCases) {
      expect(gate.isAnchorInAllowedRange(id, relPath), `${relPath} -> ${id}`).toBe(true)
    }

    const outOfBoundsSnippet = [
      '// @backend-debt(BD-700)',
      '// @security-debt(SEC-999)',
      '// @backend-debt(BD-120)'
    ].join('\n')
    const { violations } = gate.scanSourceAnchorsInContent(
      outOfBoundsSnippet,
      'src/api/sys/user.ts'
    )
    expect(violations).toHaveLength(3)
    expect(violations.every((v) => v.rule === 'range-out-of-bounds')).toBe(true)
    expect(violations.map((v) => v.match)).toEqual(['BD-700', 'SEC-999', 'BD-120'])

    expect(gate.isAnchorInAllowedRange('BD-200', 'src/api/flow/holiday.ts')).toBe(false)
    expect(gate.isAnchorInAllowedRange('BD-100', 'src/core/http/types.ts')).toBe(false)
    expect(gate.isAnchorInAllowedRange('BD-279', 'src/api/flow/contract-manage/index.ts')).toBe(
      false
    )
    expect(gate.isAnchorInAllowedRange('BD-300', 'src/api/flow/contract-manage/index.ts')).toBe(
      false
    )
    expect(
      gate.isAnchorInAllowedRange(
        'SEC-279',
        'src/modules/flow/contract-manage/views/AlterationOfContractView.vue'
      )
    ).toBe(false)
    expect(
      gate.isAnchorInAllowedRange(
        'SEC-300',
        'src/modules/flow/contract-manage/views/AlterationOfContractView.vue'
      )
    ).toBe(false)
  })
})

describe('T-0076 债务锚点门禁：文档提取、--syntax 与 --strict 全链路夹具', () => {
  it('文档提取：识别表格首列与单条标题，忽略区间说明、围栏代码与 URL 末段同名词', () => {
    const md = [
      '## 4. 后端坏设计主表（`BD-001 ~ BD-099`）',
      '正文说明：模块级号段为 `BD-100 ~ BD-699`，勿误判 `BD-699`。',
      '',
      '| 号段 | 说明 |',
      '| --- | --- |',
      '| `BD-100 ~ BD-199` | 公共支撑区间行 |',
      '',
      '| 编号 | 摘要 |',
      '| --- | --- |',
      '| **`BD-001`** | 空串序列化 |',
      '| `SEC-001` | 富文本泄露 |',
      '',
      '##### `SEC-002`（Critical）：动态表单泄露',
      '',
      '```ts',
      '// 代码示例中的表格假行不应计入',
      '// | `BD-098` | 围栏内假定义 |',
      '```',
      '',
      '| 接口函数 | 旧路径 |',
      '| --- | --- |',
      '| `fetchUserApi` | `POST /sm/user/unregisteredFn` |'
    ].join('\n')

    const { definitions, registeredApis } = gate.extractDocDefinitionsAndApis(
      md,
      'docs/checklists/demo.md',
      { extractApis: true }
    )
    expect([...definitions.keys()].sort()).toEqual(['BD-001', 'SEC-001', 'SEC-002'])
    expect(registeredApis.has('fetchUserApi')).toBe(true)
    expect(registeredApis.has('unregisteredFn')).toBe(false)
  })

  it('--syntax 模式：未定义 SEC/BD-0xx 报错，未落盘底稿预标放行，已落盘对应底稿严格校验', () => {
    withTempFixture(
      [
        [
          'docs/checklists/phase0-fullstack-security-audit.md',
          ['| 编号 | 摘要 |', '| --- | --- |', '| `BD-001` | 空串 |', '| `SEC-001` | 令牌 |'].join(
            '\n'
          )
        ],
        [
          'docs/checklists/phase1-bd-draft-400-600-proj-stat-perf.md',
          ['| 编号 | 摘要 |', '| --- | --- |', '| `BD-401` | 项目 |', '| `BD-625` | 绩效 |'].join(
            '\n'
          )
        ],
        [
          'src/types/api.ts',
          '// @backend-debt(BD-001) @backend-debt(BD-099) @security-debt(SEC-055)\nexport const a = 1'
        ],
        ['src/api/flow/form-factory.ts', '// @backend-debt(BD-200)\nexport const f = 1'],
        ['src/api/crm/hr.ts', '// @backend-debt(BD-501)\nexport const h = 1'],
        [
          'src/api/project/core.ts',
          '// @backend-debt(BD-401) @backend-debt(BD-402)\nexport const p = 1'
        ]
      ],
      (tempRoot) => {
        const res = gate.scanDebtAnchors(tempRoot, { mode: 'syntax' })
        // BD-200（200底稿未落盘）与 BD-501（400-600底稿不覆盖500~599）在 syntax 下放行；
        // BD-099（全局0xx未定义）、SEC-055（SEC未定义）、BD-402（400底稿已落盘但未定义）报错
        expect(res.violations.every((v) => v.rule === 'undefined-anchor')).toBe(true)
        expect(res.violations.map((v) => v.match).sort()).toEqual(['BD-099', 'BD-402', 'SEC-055'])
      }
    )
  })

  it('--strict 模式：检出未落盘 undefined-anchor、底稿悬空 orphan-anchor 与局部 helper 漏登 unregistered-api', () => {
    const apiFlowCode = [
      "import { http, downloadAndSaveBlob } from '@/core/http'",
      "import { createFlowFormApi } from '@/api/flow/form-factory'",
      '// @backend-debt(BD-250)',
      'export interface HolidayDto { id: number }',
      'export const holidayFlowApi = createFlowFormApi("/busi/holiday")',
      'export function saveHolidayApi(dto: HolidayDto) { return holidayFlowApi.save(dto) }',
      'function localPostHelper(url: string) { return http.post(url) }',
      'export function indirectBatchApi() { return localPostHelper("/busi/holiday/batch") }',
      'export function exportHolidayExcelApi() { return downloadAndSaveBlob("/busi/holiday/export") }',
      'export function buildHolidayPreviewUrl(id: string) { return `/preview/${id}` }',
      'export function generateHolidayIdempotencyKey() { return "uuid-key" }'
    ].join('\n')

    const apiPerfCode = [
      "import { httpClient } from '@/core/http'",
      '// @backend-debt(BD-685) @backend-debt(BD-688)',
      'export class ClientGuardError extends Error {}',
      'async function requestEnvelope(url: string) { return httpClient.request({ url }) }',
      'export async function getTargetsPage(page: number) { return requestEnvelope(`/targets?p=${page}`) }',
      'export async function getAllTargets() {',
      '  async function step(p: number) { return getTargetsPage(p) }',
      '  return step(1)',
      '}'
    ].join('\n')

    withTempFixture(
      [
        [
          'docs/checklists/phase0-fullstack-security-audit.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-001` | 全局未引用不报孤儿 |',
            '| `SEC-001` | 安全未引用不报孤儿 |'
          ].join('\n')
        ],
        [
          'docs/checklists/phase1-bd-draft-200-flow.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-250` | 已引用流程债 |',
            '| `BD-251` | 悬空模块债（源码未引用） |',
            '',
            '| 导出符号 | 旧端点 |',
            '| --- | --- |',
            '| `holidayFlowApi` | `/busi/holiday/*` |',
            '| `saveHolidayApi` | `POST /busi/holiday/save` |'
          ].join('\n')
        ],
        [
          'docs/checklists/phase1-bd-draft-400-600-proj-stat-perf.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-685` | 绩效债 |',
            '',
            '| 导出符号 | 旧端点 |',
            '| --- | --- |',
            '| `getTargetsPage` | `GET /targets` |'
          ].join('\n')
        ],
        ['src/api/flow/holiday.ts', apiFlowCode],
        ['src/api/flow/index.ts', "export * from './holiday'\n"],
        ['src/api/performance-v2-hr/department-replace.ts', apiPerfCode]
      ],
      (tempRoot) => {
        const res = gate.scanDebtAnchors(tempRoot, { mode: 'strict' })

        const byRule = (rule: DebtViolationRule) =>
          res.violations
            .filter((v) => v.rule === rule)
            .map((v) => v.match)
            .sort()

        expect(byRule('undefined-anchor')).toEqual(['BD-688'])
        expect(byRule('orphan-anchor')).toEqual(['BD-251'])
        // indirectBatchApi（经 localPostHelper）、exportHolidayExcelApi（经 downloadAndSaveBlob）、
        // getAllTargets（经内部递归 step -> getTargetsPage -> requestEnvelope）均须精准检出；
        // 纯 URL/幂等键工具函数、纯类、重导出桶 index.ts 均不误报
        expect(byRule('unregistered-api')).toEqual([
          'exportHolidayExcelApi',
          'getAllTargets',
          'indirectBatchApi'
        ])
      }
    )
  })

  it('--strict 正例：支持 Phase 4 docs/handbook/04-*.md 与 06-backend-blueprint/*.md 全闭合零违规', () => {
    withTempFixture(
      [
        [
          'docs/handbook/04-security-architecture.md',
          ['| 编号 | 摘要 |', '| --- | --- |', '| `SEC-100` | 登录安全 |'].join('\n')
        ],
        [
          'docs/handbook/06-backend-blueprint/01-common-sys.md',
          [
            '### `BD-001`：空串序列化',
            '### `BD-101`：用户查询契约',
            '',
            '| 模块文件 | 接口标识符 | 新契约 |',
            '| --- | --- | --- |',
            '| `src/api/sys/user.ts` | `pageUserApi`、`uploadAvatarApi` | `GET /api/v2/users` |'
          ].join('\n')
        ],
        [
          'src/api/sys/user.ts',
          [
            "import { http, uploadFiles } from '@/core/http'",
            '// @backend-debt(BD-001) @backend-debt(BD-101) @security-debt(SEC-100)',
            'export function pageUserApi() { return http.get("/sm/user/page") }',
            'export const uploadAvatarApi = (file: File) => uploadFiles("/sm/user/avatar", file)'
          ].join('\n')
        ]
      ],
      (tempRoot) => {
        const res = gate.scanDebtAnchors(tempRoot, { mode: 'strict' })
        expect(res.violations).toEqual([])
        expect(res.extractedApiCount).toBe(2)
      }
    )
  })

  it('重号检测（duplicate-anchor）：拦截同文档同形态重定义，放行总览表 + 详述标题合法配对', () => {
    const md = [
      '| 编号 | 摘要 |',
      '| --- | --- |',
      '| `SEC-001` | 总览表行（合法首见） |',
      '| `BD-101` | 首次表格定义 |',
      '| `BD-101` | 同文档第二次表格定义（重号） |',
      '',
      '##### `SEC-001`（Critical）：同文档详述标题（与总览表配对合法）',
      '##### `SEC-001`（Critical）：同文档第二次标题（重号）',
      '### `BD-102`：首次标题定义',
      '### `BD-102`：同文档第二次标题定义（重号）'
    ].join('\n')

    const { definitions, duplicates } = gate.extractDocDefinitionsAndApis(
      md,
      'docs/checklists/demo-dup.md'
    )
    expect([...definitions.keys()].sort()).toEqual(['BD-101', 'BD-102', 'SEC-001'])
    expect(duplicates.every((v) => v.rule === 'duplicate-anchor')).toBe(true)
    expect(duplicates.map((v) => `${v.match}@L${v.line}`)).toEqual([
      'BD-101@L5',
      'SEC-001@L8',
      'BD-102@L10'
    ])
  })

  it('重号检测（duplicate-anchor）：拦截跨同级台账重号（draft 间 / phase0 与 draft / handbook 间），放行跨阶段共存', () => {
    withTempFixture(
      [
        [
          'docs/checklists/phase0-fullstack-security-audit.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-001` | 全局空串 |',
            '| `SEC-100` | 安全 |'
          ].join('\n')
        ],
        [
          'docs/checklists/phase1-bd-draft-100-common-sys.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-101` | 公共支撑 |',
            '| `SEC-100` | 与 phase0 重号 |'
          ].join('\n')
        ],
        [
          'docs/checklists/phase1-bd-draft-200-flow.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-101` | 与 100 底稿重号 |',
            '| `BD-200` | 流程底座 |'
          ].join('\n')
        ],
        [
          'docs/handbook/04-security-architecture.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `SEC-100` | Phase 4 正式归档（跨阶段不冲突） |'
          ].join('\n')
        ],
        [
          'docs/handbook/06-backend-blueprint/01-common-sys.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-101` | Phase 4 正式归档（跨阶段不冲突） |',
            '| `SEC-100` | 与 handbook 04 重号 |'
          ].join('\n')
        ],
        [
          'src/api/sys/user.ts',
          '// @backend-debt(BD-001) @backend-debt(BD-101) @security-debt(SEC-100)\nexport const u = 1'
        ],
        ['src/api/flow/form-factory.ts', '// @backend-debt(BD-200)\nexport const f = 1']
      ],
      (tempRoot) => {
        const syntaxRes = gate.scanDebtAnchors(tempRoot, { mode: 'syntax' })
        const strictRes = gate.scanDebtAnchors(tempRoot, { mode: 'strict' })

        const syntaxDups = syntaxRes.violations
          .filter((v) => v.rule === 'duplicate-anchor')
          .map((v) => `${v.file}:${v.match}`)
          .sort()
        const strictDups = strictRes.violations
          .filter((v) => v.rule === 'duplicate-anchor')
          .map((v) => `${v.file}:${v.match}`)
          .sort()

        const expected = [
          'docs/checklists/phase1-bd-draft-100-common-sys.md:SEC-100',
          'docs/checklists/phase1-bd-draft-200-flow.md:BD-101',
          'docs/handbook/06-backend-blueprint/01-common-sys.md:SEC-100'
        ]
        expect(syntaxDups).toEqual(expected)
        expect(strictDups).toEqual(expected)
      }
    )
  })

  it('--strict 跨文件委托封装解析：识别跨 src/api/ 委托请求封装与桶重导出，对纯工具函数零误报', () => {
    withTempFixture(
      [
        [
          'docs/checklists/phase1-bd-draft-100-common-sys.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-150` | 员工分页 |',
            '',
            '| 导出符号 | 旧端点 |',
            '| --- | --- |',
            '| `pageStaffApi` | `GET /staff/base/page` |',
            '| `pageRegisteredWrapperApi` | `GET /staff/base/page` |'
          ].join('\n')
        ],
        ['src/api/file-url.ts', 'export function getApiBaseUrl(): string { return "/oa" }\n'],
        [
          'src/api/staff/raw.ts',
          [
            "import { http } from '@/core/http'",
            '// @backend-debt(BD-150)',
            'export function pageStaffApi() { return http.get("/staff/base/page") }'
          ].join('\n')
        ],
        ['src/api/staff/index.ts', "export * from './raw'\n"],
        [
          'src/api/system/auditBid.ts',
          [
            "import { pageStaffApi } from '@/api/staff'",
            "import * as staffApi from '@/api/staff'",
            "import { getApiBaseUrl } from '../file-url'",
            'export function pageRegisteredWrapperApi() { return pageStaffApi() }',
            'export function pageUnregisteredWrapperApi() { return pageStaffApi() }',
            'export function pageNamespaceWrapperApi() { return staffApi.pageStaffApi() }',
            'export function buildPreviewLink(id: string) { return `${getApiBaseUrl()}/${id}` }'
          ].join('\n')
        ]
      ],
      (tempRoot) => {
        const res = gate.scanDebtAnchors(tempRoot, { mode: 'strict' })
        expect(res.extractedApiCount).toBe(4)
        expect(res.violations.every((v) => v.rule === 'unregistered-api')).toBe(true)
        expect(res.violations.map((v) => v.match).sort()).toEqual([
          'pageNamespaceWrapperApi',
          'pageUnregisteredWrapperApi'
        ])
      }
    )
  })

  it('台账越界与越界孤儿拦截：底稿定义 | BD-999 | 与 phase0 定义 | SEC-700 | 报 range-out-of-bounds 且 --strict 同步报 orphan-anchor', () => {
    withTempFixture(
      [
        [
          'docs/checklists/phase0-fullstack-security-audit.md',
          ['| 编号 | 摘要 |', '| --- | --- |', '| `SEC-700` | 越界安全锚点 |'].join('\n')
        ],
        [
          'docs/checklists/phase1-bd-draft-200-flow.md',
          [
            '| 编号 | 摘要 |',
            '| --- | --- |',
            '| `BD-250` | 合法流程债 |',
            '| `BD-999` | 越界孤儿锚点 |'
          ].join('\n')
        ],
        ['src/api/flow/holiday.ts', '// @backend-debt(BD-250)\nexport const ok = true\n']
      ],
      (tempRoot) => {
        const syntaxRes = gate.scanDebtAnchors(tempRoot, { mode: 'syntax' })
        expect(
          syntaxRes.violations
            .filter((v) => v.rule === 'range-out-of-bounds')
            .map((v) => v.match)
            .sort()
        ).toEqual(['BD-999', 'SEC-700'])

        const strictRes = gate.scanDebtAnchors(tempRoot, { mode: 'strict' })
        expect(
          strictRes.violations
            .filter((v) => v.rule === 'range-out-of-bounds')
            .map((v) => v.match)
            .sort()
        ).toEqual(['BD-999', 'SEC-700'])
        expect(
          strictRes.violations
            .filter((v) => v.rule === 'orphan-anchor')
            .map((v) => v.match)
            .sort()
        ).toEqual(['BD-999'])
      }
    )
  })
})

describe('T-0076 / T-0081 CLI 参数与真实仓库回归基线', () => {
  it('parseCliMode 默认 syntax，支持 --syntax / --strict，拒绝非法参数', () => {
    expect(gate.parseCliMode([])).toBe('syntax')
    expect(gate.parseCliMode(['--syntax'])).toBe('syntax')
    expect(gate.parseCliMode(['--strict'])).toBe('strict')
    expect(() => gate.parseCliMode(['--unknown'])).toThrow(/未知命令行参数/)
  })

  it('真实仓库运行 --syntax 模式断言 0 违规且完整加载 173+ 台账锚点', () => {
    const repoRoot = process.cwd()
    const result = gate.scanDebtAnchors(repoRoot, { mode: 'syntax' })

    expect(result.violations).toEqual([])
    expect(result.scannedSourceCount).toBeGreaterThan(1000)
    expect(result.definedAnchorCount).toBeGreaterThanOrEqual(173)
  })

  it('真实仓库运行 --strict 模式断言 0 违规、0 重号、100% API 覆盖闭合', () => {
    const repoRoot = process.cwd()
    const result = gate.scanDebtAnchors(repoRoot, { mode: 'strict' })

    expect(result.violations).toEqual([])
    expect(result.scannedSourceCount).toBeGreaterThan(1000)
    expect(result.scannedApiFileCount).toBeGreaterThanOrEqual(177)
    expect(result.extractedApiCount).toBeGreaterThanOrEqual(1100)
    expect(result.definedAnchorCount).toBeGreaterThanOrEqual(380)
    expect(result.referencedAnchorCount).toBeGreaterThanOrEqual(300)
  })
})
