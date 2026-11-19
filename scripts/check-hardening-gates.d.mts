export type HardeningRule = 'weak-type' | 'inline-dialog' | 'raw-v-html' | 'gate-bypass'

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

/** 自动生成的接口类型文件：不纳入扫描集，规则 1 / 规则 4 永久豁免 */
export const OA_API_RELATIVE_PATH: string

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

/** 按文件路径作用域聚合四类规则 */
export function scanFileContent(content: string, filePath?: string): HardeningViolation[]

/** 扫描指定目录下的四项防回退门禁 */
export function scanProjectHardening(
  targetDir: string,
  rootDir?: string
): {
  violations: HardeningViolation[]
  scannedCount: number
}
