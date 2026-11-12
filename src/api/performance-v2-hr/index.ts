/**
 * 绩效管理 v2 HR 域接口统一出口（T-0040）
 *
 * 依据 D18 机器门禁与 AGENTS.md「接口契约零改动」：本域全部 HTTP 调用收口于
 * src/api/performance-v2-hr/ 下，页面/组件只允许从本出口（@/api/performance-v2-hr）
 * 引入接口函数与 TS 类型，严禁直调 axios 或 @/core/http。
 * 按页面任务拆分为 8 个文件并在本文件统一再导出（骨架先行，除 directory.ts 外
 * 各文件由对应页面任务按本出口既定文件名补齐）：
 * - result-query.ts       员工考核结果查询
 * - summary.ts            当期考核结果汇总
 * - progress.ts           考核进度
 * - score-withdraw.ts     评分撤回
 * - employee-replace.ts   员工考评人替换
 * - department-replace.ts 部门考评人替换
 * - publication.ts        结果待发布
 * - directory.ts          机构树 / 员工联想目录检索（骨架已落地，复用既有封装）
 */

export * from './result-query'
export * from './summary'
export * from './progress'
export * from './score-withdraw'
export * from './employee-replace'
export * from './department-replace'
export * from './publication'
export * from './directory'
