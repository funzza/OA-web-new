export interface ColorViolation {
  file: string
  line: number
  match: string
  content: string
}

export const ALLOWED_RELATIVE_PATH: string

export function stripLineComment(line: string): string

export function scanUnsupportedCssSyntax(content: string, filePath?: string): ColorViolation[]

export function scanContent(content: string, filePath?: string): ColorViolation[]

export function scanProject(
  targetDir: string,
  rootDir?: string
): {
  violations: ColorViolation[]
  scannedCount: number
}

/** 解析设计令牌文件中定义的全部 --* 变量名集合 */
export function parseDefinedTokens(content: string): Set<string>

/** 收集当前文件自身局部定义的 --* 变量名集合（样式块声明 + Vue 动态内联样式键） */
export function collectLocalDefinedVars(content: string): Set<string>

/** 扫描单份内容中的未定义 CSS 变量引用（var(--xxx)，含嵌套 fallback 与动态插值） */
export function scanUndefinedCssVars(
  content: string,
  filePath?: string,
  definedTokens?: Set<string>
): ColorViolation[]

/** 扫描指定目录下引用的未定义 CSS 变量（对照 src/styles/tokens.scss 定义集） */
export function scanProjectCssVars(
  targetDir: string,
  rootDir?: string,
  tokensFile?: string
): {
  violations: ColorViolation[]
  scannedCount: number
}
