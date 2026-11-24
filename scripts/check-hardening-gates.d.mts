export type HardeningRule =
  | 'weak-type'
  | 'inline-dialog'
  | 'raw-v-html'
  | 'gate-bypass'
  | 'api-unknown'
  | 'test-cast'
  | 'oa-api-tamper'

export interface HardeningViolation {
  rule: HardeningRule
  file: string
  line: number
  match: string
  content: string
}

/** 参与防回退扫描的源码扩展名 */
export const SOURCE_EXTENSIONS: string[]

/** 规则 1（weak-type）作用域前缀：仅业务模块与接口层 */
export const WEAK_TYPE_SCOPE_PREFIXES: string[]

/** 规则 5（api-unknown）作用域前缀：仅接口层 */
export const API_UNKNOWN_SCOPE_PREFIX: string

/** 规则 6（test-cast）白名单目录前缀：仅底层测试环境桥接辅助库 */
export const TEST_CAST_EXEMPT_PREFIXES: string[]

/** 规则 6（test-cast）白名单文件：仅 2 份门禁自测反例文件，严禁扩大 */
export const TEST_CAST_EXEMPT_FILES: string[]

/** 自动生成的接口类型文件：规则 1 / 规则 4 豁免，由规则 7 防篡改守卫 */
export const OA_API_RELATIVE_PATH: string

/** 规则 7（oa-api-tamper）：自动生成接口类型文件首部横幅 */
export const OA_API_GENERATED_BANNER: string

/** 规则 7（oa-api-tamper）：src/types/api/oa-api.ts 归一 LF 后的预期 SHA-256 指纹 */
export const OA_API_EXPECTED_SHA256: string

/** 剥离代码行中的单行注释（//），准确跳过 http://、https://、ftp:// 等协议 URL */
export function stripLineComment(line: string): string

/** 按行剥离 HTML / 块 / 行注释，产出有效代码行；跨行注释状态在行间保持 */
export function iterateCodeLines(content: string): Iterable<{
  lineNum: number
  code: string
  original: string
}>

/** 扫描伪类型与暴力强转（规则 1，仅 src/modules/** 与 src/api/**） */
export function scanWeakTypes(content: string, filePath?: string): HardeningViolation[]

/** 扫描内联弹窗挂载（规则 2，全仓 src/**） */
export function scanInlineDialogs(content: string, filePath?: string): HardeningViolation[]

/** 扫描未净化 v-html（规则 3，仅全仓 src/** 的 .vue 文件） */
export function scanRawVHtml(content: string, filePath?: string): HardeningViolation[]

/** 扫描门禁绕过指令（规则 4，全仓 src/**，排除自动生成的 oa-api.ts） */
export function scanGateBypass(content: string, filePath?: string): HardeningViolation[]

/** 扫描接口层弱响应类型与裸调用（规则 5，仅 src/api/**） */
export function scanApiUnknown(content: string, filePath?: string): HardeningViolation[]

/** 扫描测试目录暴力强转与 any 注解（规则 6，仅 tests/**，白名单仅限 helpers 与 2 份门禁自测文件） */
export function scanTestCasts(content: string, filePath?: string): HardeningViolation[]

/** 计算 oa-api.ts 归一 LF 后的 SHA-256 指纹 */
export function computeOaApiSha256(content: string): string

/** 扫描自动生成接口类型文件是否被手工篡改（规则 7，仅 src/types/api/oa-api.ts） */
export function scanOaApiTamper(content: string, filePath?: string): HardeningViolation[]

/** 按文件路径作用域聚合防回退规则（规则 1～7） */
export function scanFileContent(content: string, filePath?: string): HardeningViolation[]

/** 扫描指定工程的七项防回退门禁（src/**、tests/** 与 oa-api.ts） */
export function scanProjectHardening(
  targetDir: string,
  rootDir?: string
): {
  violations: HardeningViolation[]
  scannedCount: number
}
