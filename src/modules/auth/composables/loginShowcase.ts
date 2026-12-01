/**
 * 登录页「每日一景」工程实景资产注册表与选择策略（D28 / T-0105）
 * 约束：
 * - 首发仅上架风控通过的 p05（login-s305.webp）与 p03（login-yagen.webp），坚决不上 p02 / p09 / p01；
 * - 均通过 ES import 静态引入，确保 pnpm build:gray (--base=/next/) 自动重写产物路径；
 * - 未经核实的工程信息不编造铭牌，caption 置空留作后续扩充字段；
 * - 首次登录判定统一经 swStorage（严禁业务层直调 localStorage）。
 */

import loginS305Url from '@/assets/showcase/login-s305.webp'
import loginYagenUrl from '@/assets/showcase/login-yagen.webp'
import { swStorage } from '@/core/storage'

export interface LoginShowcaseCaption {
  readonly title: string
  readonly subtitle: string
}

export interface LoginShowcaseScene {
  readonly id: 's305' | 'yagen'
  readonly src: string
  readonly lqip: string
  readonly alt: string
  readonly objectPosition: string
  readonly baseScale: number
  readonly targetScale: number
  readonly caption?: LoginShowcaseCaption
}

export interface ShowcaseStorageLike {
  get: <T>(key: string) => T | null
  set: (key: string, value: unknown) => void
}

export const LOGIN_SHOWCASE_SEEN_KEY = 'loginShowcaseSeen'

const S305_LQIP =
  'data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAACwBACdASogABIAPv1qrU6rJiQiMBgMAWAfiWQAtOgNjYUXlR5OqzT9+oz/zxUwAP6iPpVTWqHzghGQ2eWgefCo/f3eTzLeej+NvaRECNt2TrK89W8tC5iZFzIFtNBrgUkcXO+IhS10NGdcxRWABOIBW9suauFGvk+DWeChWkekgAAA'

const YAGEN_LQIP =
  'data:image/webp;base64,UklGRp4AAABXRUJQVlA4IJIAAAAwBQCdASogABIAPwFqq08rJiOiMAgBYCAJagCpJ1j6AEu4z1bPdBm8sHkVzGJPrtWeAAD+oFDvX0RTF++PX6ssY5Hpp4/QapS3zbcNkyCrgUfickRlzQteqk5SYqKBrnVK9G6GHoJazFTUn+uAtN6okaqgvRwO59ijs8dT3i7EZg0dyqvI3Lf8ITw/dB8OUAAAAA=='

/** 首发 2 帧风控通过实景图：p05（省道305）与 p03（内蒙牙根），caption 按口径置空 */
export const LOGIN_SHOWCASE_SCENES: readonly LoginShowcaseScene[] = [
  {
    id: 's305',
    src: loginS305Url,
    lqip: S305_LQIP,
    alt: '宏发路桥工程实景',
    objectPosition: '0% 70%',
    baseScale: 1,
    targetScale: 1.04
  },
  {
    id: 'yagen',
    src: loginYagenUrl,
    lqip: YAGEN_LQIP,
    alt: '宏发路桥林间公路实景',
    objectPosition: '100% 0%',
    baseScale: 1.12,
    targetScale: 1.16
  }
] as const

/** 计算指定日期为当年第几天（1..366） */
export function getDayOfYear(date: Date = new Date()): number {
  const yearStart = new Date(date.getFullYear(), 0, 1)
  const currentDay = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((currentDay.getTime() - yearStart.getTime()) / 86400000)
  return diffDays + 1
}

/**
 * 解析当日展示实景：
 * - 首次访问固定展示首帧 p05（s305）并记录已访问标记；
 * - 后续按 dayOfYear % scenes.length 每天稳定展示一帧（无自动轮播与进度条）。
 */
export function resolveDailyShowcaseScene(
  date: Date = new Date(),
  storage: ShowcaseStorageLike = swStorage
): LoginShowcaseScene {
  const seen = storage.get<string>(LOGIN_SHOWCASE_SEEN_KEY)
  if (!seen) {
    storage.set(LOGIN_SHOWCASE_SEEN_KEY, '1')
    return LOGIN_SHOWCASE_SCENES[0]
  }
  const index = getDayOfYear(date) % LOGIN_SHOWCASE_SCENES.length
  return LOGIN_SHOWCASE_SCENES[index] ?? LOGIN_SHOWCASE_SCENES[0]
}
