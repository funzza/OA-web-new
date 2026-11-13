/**
 * 绩效 V2 考核设置域接口类型聚合入口（T-0038）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/api/performanceV2/*.js` 的 JSDoc 契约与 7 个设置页实际消费字段整理。
 * 因 D18 max-lines 门禁按域拆分为三份（各 ≤400 行），本文件仅承载公共类型
 * 并做统一聚合再导出——api 各文件与页面统一从 `./types` 导入，路径不变：
 * - types-scheme.ts：方案 + 方案成员（对照旧 schemeApi/schemeMembershipApi）
 * - types-config.ts：部门配置 + 员工配置 + 完整性检查 + 互评关系
 *   （对照旧 departmentConfigApi/employeeConfigApi/preflightApi/mutualRelationApi）
 * - types-publication.ts：发布组 + 通讯录只读 + 模板列表
 *   （对照旧 publicationGroupApi/directoryApi/templateApi）
 * - types-template.ts：模板管理详情/创建/更新/生命周期/推送 + 预设 + 复用来源
 *   （对照旧 templateApi/templatePresetApi；T-0041）
 *
 * 后端响应中未被页面消费的附加字段经 `[key: string]: unknown` 索引签名透传，
 * 不收敛旧响应结构；系数一律为十进制字符串，版本号一律为 JSON 整数。
 */
import type { PeriodIdentity, PeriodDiscoveryData } from '@/modules/performance-shared'

/** 周期身份：periodType + periodKey 双键唯一确定一个考核周期 */
export type PeriodRef = PeriodIdentity

export type { PeriodDiscoveryData }

/** id（方案/模板/发布组等根身份）在旧契约中为 JSON 整数，宽松承接字符串形态 */
export type OaId = number | string

// ===== 周期发现（discoverPeriods） =====

/**
 * 周期发现查询参数：合法键仅 entryClass（HANDLING | HISTORY | CONFIG）与
 * periodType（MONTHLY | QUARTERLY）；未知键（如过期游标）绝不发送。
 * 入参与共享层 DiscoverPeriodsFn 的 Record<string, unknown> 口径一致。
 */
export type DiscoverPeriodsQuery = Record<string, unknown>

export * from './types-scheme'
export * from './types-config'
export * from './types-publication'
export * from './types-template'
