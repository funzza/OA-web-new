/**
 * 全站四档无损字号与界面比例预设清单与守卫（T-0119）
 * 档位：95% 紧凑 / 100% 标准 / 110% 舒适（新默认）/ 120% 特大
 * 严禁采用 CSS zoom 或 transform: scale()，全链路经 html[data-scale="..."] 令牌驱动。
 */

/** 95% 紧凑档（高密度宽表视图） */
export const COMPACT_UI_SCALE = 'compact' as const

/** 100% 标准档（常规办公排印） */
export const STANDARD_UI_SCALE = 'standard' as const

/** 110% 舒适档（默认推荐 · 舒展清晰） */
export const COMFORTABLE_UI_SCALE = 'comfortable' as const

/** 120% 特大档（大字关怀 · 远距护眼） */
export const LARGE_UI_SCALE = 'large' as const

/** 受控界面显示比例预设 ID 联合类型 */
export type UiScalePresetId =
  | typeof COMPACT_UI_SCALE
  | typeof STANDARD_UI_SCALE
  | typeof COMFORTABLE_UI_SCALE
  | typeof LARGE_UI_SCALE

/** 默认界面显示比例（Owner 拍板：110% 舒适为全站新默认，与 :root 默认排印令牌严格对齐） */
export const DEFAULT_UI_SCALE: UiScalePresetId = COMFORTABLE_UI_SCALE

/** 界面显示比例 swStorage 持久化键名 */
export const UI_SCALE_STORAGE_KEY = 'uiScale' as const

/** 界面显示比例预设元信息 */
export interface UiScalePresetMeta {
  readonly id: UiScalePresetId
  readonly label: string
  readonly ratioLabel: string
  readonly description: string
  /** 顶栏紧凑分段胶囊短标签（95% / 100% / 110% 舒适 / 120% 特大） */
  readonly pillLabel: string
  /** 命令面板检索关键词 */
  readonly keywords: readonly string[]
}

/** 全站注册的四档无损字号与显示比例清单 */
export const UI_SCALE_PRESETS: readonly UiScalePresetMeta[] = [
  {
    id: COMPACT_UI_SCALE,
    label: '紧凑',
    ratioLabel: '95%',
    description: '高密度宽表视图',
    pillLabel: '95%',
    keywords: ['95', '95%', '紧凑', '高密度', '宽表', '缩小', '小字', 'compact']
  },
  {
    id: STANDARD_UI_SCALE,
    label: '标准',
    ratioLabel: '100%',
    description: '常规办公排印',
    pillLabel: '100%',
    keywords: ['100', '100%', '标准', '常规', '原尺寸', 'standard']
  },
  {
    id: COMFORTABLE_UI_SCALE,
    label: '舒适',
    ratioLabel: '110%',
    description: '默认推荐 · 舒展清晰',
    pillLabel: '110% 舒适',
    keywords: ['110', '110%', '舒适', '默认', '推荐', '舒展', '放大', 'comfortable']
  },
  {
    id: LARGE_UI_SCALE,
    label: '特大',
    ratioLabel: '120%',
    description: '大字关怀 · 远距护眼',
    pillLabel: '120% 特大',
    keywords: ['120', '120%', '特大', '大字', '放大', '关怀', '护眼', '最大', 'large']
  }
] as const

const REGISTERED_UI_SCALE_IDS: ReadonlySet<string> = new Set(
  UI_SCALE_PRESETS.map((item) => item.id)
)

const UI_SCALE_PRESET_MAP: ReadonlyMap<UiScalePresetId, UiScalePresetMeta> = new Map(
  UI_SCALE_PRESETS.map((item) => [item.id, item])
)

/** 类型守卫：判定值是否为已注册的受控显示比例 ID */
export function isUiScalePreset(value: unknown): value is UiScalePresetId {
  return typeof value === 'string' && REGISTERED_UI_SCALE_IDS.has(value)
}

/** 根据显示比例 ID 获取注册元信息（缺省回退默认舒适档） */
export function getUiScalePreset(id: UiScalePresetId): UiScalePresetMeta {
  return UI_SCALE_PRESET_MAP.get(id) ?? UI_SCALE_PRESETS[2]
}

/** 归一化任意外部/持久化输入为合法显示比例，脏值安全回退 DEFAULT_UI_SCALE */
export function normalizeUiScale(value: unknown): UiScalePresetId {
  if (typeof value !== 'string') return DEFAULT_UI_SCALE
  const trimmed = value.trim()
  return isUiScalePreset(trimmed) ? trimmed : DEFAULT_UI_SCALE
}
