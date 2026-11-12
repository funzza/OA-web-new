/**
 * 绩效管理 V1 模块接口统一导出（任务卡 T-0037）
 * 依据 D18 机器门禁：业务页面仅允许从 src/api/ 引入接口函数与 TS 类型。
 *
 * 域划分对照旧前端 src/api/performance.js:9-466 七域 + 页面内联调用收口
 * （form-builder.ts / result.ts / department.ts 注释附旧文件:行号）：
 * - settings      绩效考核设置 + appraisalRelation（考核人）
 * - form-builder  考核表构建器 + 模板入口（VFormDesigner UMD formTemplatesConfigs）
 * - content-storage 填报/打分/驳回/部门绩效关联（/contentStorage/*）
 * - result        结果查询/报送/导出（LI-119 Blob 鉴权下载）
 * - department    部门考核关系/互评/自评/打分
 * - progress      报送进度
 * - org           机构列表（旧页面内联 /sm/org/*）
 * - v2-settings   GeneralSettings 页专用 V2 接口（该页实体已走 V2）
 */

export * from './types'
export * from './settings'
export * from './form-builder'
export * from './content-storage'
export * from './result'
export * from './department'
export * from './progress'
export * from './org'
export * from './v2-settings'
