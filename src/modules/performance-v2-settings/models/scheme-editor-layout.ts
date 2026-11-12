/**
 * 个人/部门方案编辑器共享的等级表布局（T-0038 移植）
 *
 * 移植自旧 `src/views/performance/v2/schemes/schemeEditorLayout.js`
 * （只读参照 76d3468 基准，101 行），语义零改动，仅做 TypeScript 类型化
 * 与中文 JSDoc。
 *
 * 列顺序、共享列宽与使用说明文案由 G-V2-FE-SCHEME-EDITOR-UX 冻结。
 * 校验规则与保存载荷留在编辑器 / 共享 validation 中；本模块仅供展示。
 */

/** 弹窗宽度：足以容纳个人方案区间表，输入框不再是 80px 窄列 */
export const SCHEME_EDITOR_DIALOG_WIDTH = '1120px'

/**
 * 两张表必须共享的列宽（两个编辑器同宽）。排序列同样使用右侧步进器的
 * el-input-number，因此不能压缩到 80。
 */
export const SCHEME_EDITOR_SHARED_COLUMN_WIDTHS = {
  coefficient: 130,
  description: 200,
  sort: 130,
  delete: 56
} as const

/** 个人方案区间上下限列宽需容纳 3 位整数加右侧步进器 */
export const PERSONAL_INTERVAL_BOUND_WIDTH = 150

/** 个人方案等级表列宽（冻结值） */
export const PERSONAL_SCHEME_COLUMN_WIDTHS = {
  grade: 120,
  minInclusive: PERSONAL_INTERVAL_BOUND_WIDTH,
  maxInclusive: PERSONAL_INTERVAL_BOUND_WIDTH,
  coefficient: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.coefficient,
  description: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.description,
  sort: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.sort,
  delete: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.delete
} as const

/** 部门方案等级表列宽（冻结值） */
export const DEPARTMENT_SCHEME_COLUMN_WIDTHS = {
  name: 140,
  code: 110,
  category: 120,
  coefficient: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.coefficient,
  description: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.description,
  sort: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.sort,
  delete: SCHEME_EDITOR_SHARED_COLUMN_WIDTHS.delete
} as const

/** 冻结的从左到右列头文案（空字符串即删除列） */
export const PERSONAL_SCHEME_COLUMN_LABELS = {
  grade: '等级',
  minInclusive: '下限',
  maxInclusive: '上限',
  coefficient: '系数',
  description: '说明',
  sort: '排序',
  delete: ''
} as const

/** 部门方案冻结的从左到右列头文案（空字符串即删除列） */
export const DEPARTMENT_SCHEME_COLUMN_LABELS = {
  name: '等级名称',
  code: '编码',
  category: '类别',
  coefficient: '系数',
  description: '说明',
  sort: '排序',
  delete: ''
} as const

/** 个人方案等级表列顺序（冻结） */
export const PERSONAL_SCHEME_COLUMN_ORDER = [
  'grade',
  'minInclusive',
  'maxInclusive',
  'coefficient',
  'description',
  'sort',
  'delete'
] as const

/** 部门方案等级表列顺序（冻结） */
export const DEPARTMENT_SCHEME_COLUMN_ORDER = [
  'name',
  'code',
  'category',
  'coefficient',
  'description',
  'sort',
  'delete'
] as const

/**
 * 个人方案编辑器与详情共享的连续区间图例。展示区间 a-b 表示分数≥a 且
 * <b+1（85-89 覆盖 85 至不含 90，89.5 属于 85-89，90.0 进入下一档）；
 * 最后一档包含 120 分。匹配始终在服务端完成；浏览器绝不把分数映射到档位。
 */
export const PERSONAL_SCHEME_INTERVAL_LEGEND =
  '分数区间按连续小数匹配：如 85-89 表示 85 分及以上且低于 90 分，89.5 属于 85-89，90.0 进入下一档；最后一档包含 120 分。'

/** 始终可见的使用说明（仅既有规则，不发明新规则） */
export const PERSONAL_SCHEME_USAGE_NOTES = [
  PERSONAL_SCHEME_INTERVAL_LEGEND,
  '必须从 0 连续覆盖到 120，无重叠、无断档。',
  '下限、上限为 0~120 的整数。',
  '系数为 0~9.9999，最多 4 位小数。',
  '等级是标签。'
] as const

/** 部门方案编辑器始终可见的使用说明 */
export const DEPARTMENT_SCHEME_USAGE_NOTES = [
  '部门方案是离散等级，不是分数区间。',
  '等级编码必须唯一。',
  '类别为奖励、中性或惩罚。',
  '系数格式与个人方案相同：0~9.9999，最多 4 位小数。',
  '连续达到此月数后，部门考核系数对全员生效。'
] as const
