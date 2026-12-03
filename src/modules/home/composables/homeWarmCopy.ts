/**
 * 首页横幅「时段 × 季节」全员日常暖心话纯函数工具（T-0121）
 * - 严格按公历月份划分四季，严禁跨季错配（冬无防暑、夏无保暖）；
 * - 7 个精准时段池，11:00–11:59 独立临近午饭池，吃什么话题隔天偶遇且 12:00 后绝不出现；
 * - 按 (dayOfYear + slotPrimeOffset) % pool.length 确定性轮换：同日同时段稳定不乱跳，跨日/跨时段自然焕新；
 * - 纯本地计算、零外部接口、无 emoji。
 */

export type WarmSeason = 'spring' | 'summer' | 'autumn' | 'winter'

export type WarmTimeSlot =
  'earlyMorning' | 'morning' | 'preLunch' | 'noon' | 'afternoon' | 'evening' | 'lateNight'

const SEASONAL_CARE_BY_SEASON: Readonly<Record<WarmSeason, readonly [string, string, string]>> = {
  winter: [
    '天气冷了，通勤和一线作业都注意添衣保暖',
    '冬日寒凉，多喝点热水暖暖身子',
    '天冷路滑，早晚出门注意防寒与出行安全'
  ],
  spring: [
    '春天气温多变，早晚记得适当增减衣物',
    '春风和煦，愿今天的心情和工作一样顺畅',
    '换季容易春困，抽空起身活动一下'
  ],
  summer: [
    '天气炎热，记得多补水，一线作业注意防暑降温',
    '盛夏高温，室内外温差大，注意劳逸结合',
    '天热心静，喝口凉白开降降温再继续'
  ],
  autumn: [
    '秋高气爽，正是稳步推进工作的好时节',
    '入秋昼夜温差大，早晚记得多带件外套',
    '秋燥易乏，记得多喝水润润嗓子'
  ]
}

const EARLY_MORNING_COMMON: readonly string[] = [
  '新的一天开始了，愿今天一切顺顺利利',
  '早安，喝杯温水醒醒神，开启今天的工作',
  '步履不停，今天也稳稳推进',
  '清晨思路最清亮，先把今天的事理出头绪'
]

const MORNING_COMMON: readonly string[] = [
  '忙归忙，记得多喝水、抬头歇歇眼',
  '上午精力正好，先把最要紧的事理顺',
  '今天也要加油，一步一步把事办妥',
  '专注办公的同时，偶尔活动一下肩颈',
  '不急不躁，按节奏把上午的活儿落扎实'
]

/**
 * 11:00–11:59 临近午饭独立候选池（固定 5 句：2 句午饭话题 + 3 句收尾关怀，穿插排布隔天偶遇）
 */
const PRE_LUNCH_POOL: readonly string[] = [
  '上午快收尾了，忙完记得去吃顿热乎饭',
  '快到饭点了，今天中午打算吃点什么？',
  '工作别太赶，再过一会儿就能安心吃午饭了',
  '忙完手头这件，想想中午吃点什么犒劳自己',
  '上午辛苦了，记得多喝水、准备午休放松一下'
]

const NOON_COMMON: readonly string[] = [
  '中午别凑合，吃饱小憩一会儿下午更有精神',
  '午休时间，放下手头事好好歇会儿',
  '上午辛苦了，趁午间放松一下眼睛和肩颈',
  '午间慢下来喘口气，下午做事更从容'
]

const AFTERNOON_COMMON: readonly string[] = [
  '下午容易犯困，起来走两步、喝杯水提提神',
  '稳稳当当推进，离收工又近了一步',
  '专注做事的同时，别忘了抬头看看远处',
  '把今天的事一件件理顺，节奏由你掌握',
  '下午茶时间，喝口水给自己充充电'
]

const EVENING_COMMON: readonly string[] = [
  '忙完手头这一阵，早点收工回家吧',
  '傍晚了，别太劳累，注意劳逸结合',
  '今天辛苦了，下班路上注意安全',
  '忙了一整天，记得好好吃顿晚饭'
]

const LATE_NIGHT_POOL: readonly string[] = [
  '夜深了，再忙也记得早点休息',
  '这么晚还在忙，注意身体、别熬太久',
  '工作明天再继续，早点歇息吧'
]

const SLOT_PRIME_OFFSETS: Readonly<Record<WarmTimeSlot, number>> = {
  earlyMorning: 3,
  morning: 7,
  preLunch: 11,
  noon: 17,
  afternoon: 23,
  evening: 29,
  lateNight: 31
}

/**
 * 按公历月份（1–12）严格划分季节：
 * - spring: 3、4、5 月
 * - summer: 6、7、8 月
 * - autumn: 9、10 月
 * - winter: 11、12、1、2 月
 */
export function resolveSeason(month: number): WarmSeason {
  const normalized = Math.floor(Number.isFinite(month) ? month : 1)
  if (normalized >= 3 && normalized <= 5) return 'spring'
  if (normalized >= 6 && normalized <= 8) return 'summer'
  if (normalized >= 9 && normalized <= 10) return 'autumn'
  return 'winter'
}

/**
 * 按本地时刻划分 7 个精准暖心话时段：
 * 05:00–08:59 earlyMorning ｜ 09:00–10:59 morning ｜ 11:00–11:59 preLunch
 * 12:00–13:29 noon ｜ 13:30–17:59 afternoon ｜ 18:00–22:59 evening ｜ 23:00–04:59 lateNight
 */
export function resolveWarmTimeSlot(date: Date = new Date()): WarmTimeSlot {
  const minutes = date.getHours() * 60 + date.getMinutes()
  if (minutes >= 5 * 60 && minutes < 9 * 60) return 'earlyMorning'
  if (minutes >= 9 * 60 && minutes < 11 * 60) return 'morning'
  if (minutes >= 11 * 60 && minutes < 12 * 60) return 'preLunch'
  if (minutes >= 12 * 60 && minutes < 13 * 60 + 30) return 'noon'
  if (minutes >= 13 * 60 + 30 && minutes < 18 * 60) return 'afternoon'
  if (minutes >= 18 * 60 && minutes < 23 * 60) return 'evening'
  return 'lateNight'
}

/** 拼装指定时段与季节的候选暖心话池 */
export function buildWarmCopyPool(slot: WarmTimeSlot, season: WarmSeason): readonly string[] {
  const seasonal = SEASONAL_CARE_BY_SEASON[season]
  switch (slot) {
    case 'earlyMorning':
      return [...EARLY_MORNING_COMMON, seasonal[0], seasonal[2]]
    case 'morning':
      return [...MORNING_COMMON, seasonal[0], seasonal[1]]
    case 'preLunch':
      return PRE_LUNCH_POOL
    case 'noon':
      return [...NOON_COMMON, seasonal[1], seasonal[2]]
    case 'afternoon':
      return [...AFTERNOON_COMMON, ...seasonal]
    case 'evening':
      return [...EVENING_COMMON, seasonal[0], seasonal[2]]
    case 'lateNight':
      return LATE_NIGHT_POOL
  }
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 1)
  const current = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((current.getTime() - start.getTime()) / 86400000) + 1
}

/** 解析当前日期时刻对应的全员日常暖心话（同日同时段确定性稳定，跨日/跨时段轮换） */
export function resolveDailyWarmCopy(date: Date = new Date()): string {
  const season = resolveSeason(date.getMonth() + 1)
  const slot = resolveWarmTimeSlot(date)
  const pool = buildWarmCopyPool(slot, season)
  const dayOfYear = getDayOfYear(date)
  const index = (dayOfYear + SLOT_PRIME_OFFSETS[slot]) % pool.length
  return pool[index] ?? pool[0]
}
