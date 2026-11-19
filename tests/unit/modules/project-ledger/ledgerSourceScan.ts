/**
 * 工程六大台账单元测试 · 源码扫描辅助（任务卡 T-0068 返工 · Slice C 拆分产物）
 *
 * 由 ledgerTestSupport.ts 抽出，避免共享辅助文件有效行顶格；原导出语义不变，
 * 统一经 ledgerTestSupport.ts 重导出，既有 spec 的 import 路径无需改动。
 * 本文件非用例文件（vitest 仅收集 *.spec.ts），不含 describe/it。
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const HERE = path.dirname(fileURLToPath(import.meta.url))

export function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}

export const PROJECT_ROOT = findProjectRoot(HERE)
export const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/project-ledger')
export const API_SRC = path.join(PROJECT_ROOT, 'src/api/project')
export const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

/** 读取模块与接口层源码（LI-112 源码级回归） */
export function readSources(dir: string): Array<{ file: string; content: string }> {
  const result: Array<{ file: string; content: string }> = []
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|vue)$/.test(entry.name)) {
        result.push({ file: full, content: stripComments(fs.readFileSync(full, 'utf-8')) })
      }
    }
  }
  walk(dir)
  return result
}

/** 剥离注释后再做源码扫描，避免说明性注释误判 */
export function stripComments(source: string): string {
  const noHtmlComment = source.replace(/<!--[\s\S]*?-->/g, '')
  const noBlockComment = noHtmlComment.replace(/\/\*[\s\S]*?\*\//g, '')
  return noBlockComment.replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

export const MODULE_SOURCES = [...readSources(MODULE_SRC), ...readSources(API_SRC)]
