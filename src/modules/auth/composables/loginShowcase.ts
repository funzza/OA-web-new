/**
 * 登录页「全屏实景画廊轮播」工程实景资产注册表与初始化策略（T-0122）
 * 约束：
 * - 5 帧工程实景 WebP 全部经 ES import 静态引入，确保 pnpm build:gray (--base=/next/) 自动重写产物路径；
 * - 每帧内置真实 32px 极小 WebP base64 LQIP 与核实工程铭牌，首帧固定为工业大道（东坡区南段）新建工程；
 * - 访问标记统一经 swStorage 持久化（严禁业务层直调 localStorage）。
 */

import loginDongpoUrl from '@/assets/showcase/login-dongpo.webp'
import loginQingtongxiaUrl from '@/assets/showcase/login-qingtongxia.webp'
import loginS305Url from '@/assets/showcase/login-s305.webp'
import loginS422Url from '@/assets/showcase/login-s422.webp'
import loginYagenUrl from '@/assets/showcase/login-yagen.webp'
import { swStorage } from '@/core/storage'

export type LoginShowcaseSceneId = 'dongpo' | 's422' | 'yagen' | 's305' | 'qingtongxia'

export interface LoginShowcaseCaption {
  readonly title: string
  readonly subtitle: string
}

export interface LoginShowcaseScene {
  readonly id: LoginShowcaseSceneId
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
export const LOGIN_CAROUSEL_INTERVAL_MS = 8000
export const LOGIN_CAROUSEL_FADE_MS = 1200

const DONGPO_LQIP =
  'data:image/webp;base64,UklGRrIAAABXRUJQVlA4IKYAAACwBQCdASogABIAPwFqq08rJaOiMBgMAWAgCWoArCBBQYrBXw1M6B7m33/dTGRteD/VHCUJyAAA/rQlYzh9v0aVHFxl/h8uK7Ca9kkM2Qv7FCzHqvsqEB/USv1RrnhWICuZFfqivWZoQEJLEKfgGiKRk6/7Ww7yMIs9AyRJkQObHAJsJNraP2l7XAlDlVx5OWsP2lzEjz8Nt+Au6bqlI82ITUHBwAAA'

const S422_LQIP =
  'data:image/webp;base64,UklGRsYAAABXRUJQVlA4ILoAAABQBQCdASogABUAPwFsrU8rJiQiMAgBYCAJQBadA9EfHIeo7s0ZfRlYjjEb3rt2kOLOsAAA/t/mqGDkosj3NCPkAvNryhxXsXIIfJWzmmD+yl+xBWLToOjsU2Im9CnXHp7FjPsIhSSD46J4yg4kfxZRmlTBS2tcpa+fKY5gFlIJM3/oIiZfQ5648MHAtCt8xnGyklZvxCuDQFD9qfpnXqszSVteyMVq0+Zv3JhZu5ChT7pLPa74hHSzgAA='

const YAGEN_LQIP =
  'data:image/webp;base64,UklGRp4AAABXRUJQVlA4IJIAAAAwBQCdASogABIAPwFqq08rJiOiMAgBYCAJagCpJ1j6AEu4z1bPdBm8sHkVzGJPrtWeAAD+oFDvX0RTF++PX6ssY5Hpp4/QapS3zbcNkyCrgUfickRlzQteqk5SYqKBrnVK9G6GHoJazFTUn+uAtN6okaqgvRwO59ijs8dT3i7EZg0dyqvI3Lf8ITw/dB8OUAAAAA=='

const S305_LQIP =
  'data:image/webp;base64,UklGRo4AAABXRUJQVlA4IIIAAACwBACdASogABIAPv1qrU6rJiQiMBgMAWAfiWQAtOgNjYUXlR5OqzT9+oz/zxUwAP6iPpVTWqHzghGQ2eWgefCo/f3eTzLeej+NvaRECNt2TrK89W8tC5iZFzIFtNBrgUkcXO+IhS10NGdcxRWABOIBW9suauFGvk+DWeChWkekgAAA'

const QINGTONGXIA_LQIP =
  'data:image/webp;base64,UklGRpwAAABXRUJQVlA4IJAAAAAQBQCdASogABQAPwFmqk6rJSOiMAgBYCAJZAC06CHYKlMZd93CnyW2aU7CO9uItwngAP6uintzPC/rwaR0MJ8ZcuanjcYzLQV2kBFvMdIBOtSA8gzzDIped15bZewsqGj51CYp2dEq1GBUtBcFRlMP06PHPJieejOQQosB9LuF3MVFI+jxF8yp12vkYX4AAAA='

/** 登录页全屏画廊 5 帧实景资产（首帧默认工业大道东坡区南段新建工程） */
export const LOGIN_SHOWCASE_SCENES: readonly LoginShowcaseScene[] = [
  {
    id: 'dongpo',
    src: loginDongpoUrl,
    lqip: DONGPO_LQIP,
    alt: '工业大道（东坡区南段）新建工程实景',
    objectPosition: '50% 50%',
    baseScale: 1,
    targetScale: 1.035,
    caption: {
      title: '工业大道（东坡区南段）新建工程',
      subtitle: '工程实景'
    }
  },
  {
    id: 's422',
    src: loginS422Url,
    lqip: S422_LQIP,
    alt: 'S422 贵溪公路改建工程实景',
    objectPosition: '50% 50%',
    baseScale: 1,
    targetScale: 1.035,
    caption: {
      title: 'S422 贵溪公路改建工程',
      subtitle: '工程实景'
    }
  },
  {
    id: 'yagen',
    src: loginYagenUrl,
    lqip: YAGEN_LQIP,
    alt: '内蒙牙根林间公路工程实景',
    objectPosition: '100% 15%',
    baseScale: 1.1,
    targetScale: 1.135,
    caption: {
      title: '内蒙牙根林间公路工程',
      subtitle: '工程实景'
    }
  },
  {
    id: 's305',
    src: loginS305Url,
    lqip: S305_LQIP,
    alt: '省道305线黑城至海原公路实景',
    objectPosition: '50% 65%',
    baseScale: 1,
    targetScale: 1.035,
    caption: {
      title: '省道305线黑城至海原公路',
      subtitle: '工程实景'
    }
  },
  {
    id: 'qingtongxia',
    src: loginQingtongxiaUrl,
    lqip: QINGTONGXIA_LQIP,
    alt: '青铜峡至银川正源街快速通道实景',
    objectPosition: '50% 50%',
    baseScale: 1,
    targetScale: 1.035,
    caption: {
      title: '青铜峡至银川正源街快速通道',
      subtitle: '工程实景'
    }
  }
] as const

/** 记录登录页工程实景已访问标记（经 swStorage 落盘） */
export function markShowcaseVisited(storage: ShowcaseStorageLike = swStorage): void {
  if (storage.get<string>(LOGIN_SHOWCASE_SEEN_KEY) !== '1') {
    storage.set(LOGIN_SHOWCASE_SEEN_KEY, '1')
  }
}

/** 解析初始展示帧索引：记录已访问标记并固定返回首帧索引 0（dongpo） */
export function resolveInitialShowcaseIndex(storage: ShowcaseStorageLike = swStorage): number {
  markShowcaseVisited(storage)
  return 0
}

/** 计算指定日期为当年第几天（1..366） */
export function getDayOfYear(date: Date = new Date()): number {
  const yearStart = new Date(date.getFullYear(), 0, 1)
  const currentDay = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((currentDay.getTime() - yearStart.getTime()) / 86400000)
  return diffDays + 1
}

/**
 * 解析当日展示实景（保留作兼容辅助调用）：
 * - 首次访问固定返回首帧 dongpo 并记录已访问标记；
 * - 后续按 dayOfYear % scenes.length 映射至实景列表。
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
