export interface ColorViolation {
  file: string
  line: number
  match: string
  content: string
}

export const ALLOWED_RELATIVE_PATH: string

export function stripLineComment(line: string): string

export function scanContent(content: string, filePath?: string): ColorViolation[]

export function scanProject(
  targetDir: string,
  rootDir?: string
): {
  violations: ColorViolation[]
  scannedCount: number
}
