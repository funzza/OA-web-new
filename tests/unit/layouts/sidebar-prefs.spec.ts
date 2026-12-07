import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { createMemoryStorage, type SwStorageLike } from '@/core/storage'
import { SIDEBAR_DOMAINS } from '@/layouts/composables/sidebarDomains'
import {
  MAX_SIDEBAR_FAVORITES,
  SIDEBAR_PREFS_KEY_PREFIX,
  buildSidebarPrefsStorageKey,
  createDefaultSidebarPrefsStore,
  isSidebarFavoriteEligible,
  parseSidebarPrefsStore,
  useSidebarPrefs
} from '@/layouts/composables/useSidebarPrefs'
import type { FlattenedNavMenuItem, NavMenuItem } from '@/layouts/composables/useNavTree'

const USER_ID = 101
const OTHER_USER_ID = 202
let backing: SwStorageLike

function navItem(id: string, name: string, path: string): NavMenuItem {
  return { id, name, path, target: path, isExternal: false }
}

function flatItem(id: string, name: string, path: string): FlattenedNavMenuItem {
  return { ...navItem(id, name, path), groupPath: [] }
}

function createPrefs(menus: FlattenedNavMenuItem[] = []) {
  return useSidebarPrefs({
    getUserId: () => USER_ID,
    getFlattenedMenus: () => menus,
    getBacking: () => backing
  })
}

beforeEach(() => {
  backing = createMemoryStorage()
})

afterEach(() => {
  backing.removeItem(buildSidebarPrefsStorageKey(USER_ID))
  backing.removeItem(buildSidebarPrefsStorageKey(OTHER_USER_ID))
  backing.removeItem(buildSidebarPrefsStorageKey(null))
})

describe('侧栏偏好键与默认结构', () => {
  it('按明确 userId 建键，空值回退 guest 且 0 不丢失', () => {
    expect(buildSidebarPrefsStorageKey(USER_ID)).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:101`)
    expect(buildSidebarPrefsStorageKey(' 202 ')).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:202`)
    expect(buildSidebarPrefsStorageKey(0)).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:0`)
    expect(buildSidebarPrefsStorageKey(null)).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:guest`)
    expect(buildSidebarPrefsStorageKey(undefined)).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:guest`)
  })

  it('默认六组全部折叠且常用尚未自定义', () => {
    expect(createDefaultSidebarPrefsStore()).toEqual({
      favoritesCustomized: false,
      favorites: [],
      collapsedDomainIds: SIDEBAR_DOMAINS.map(({ id }) => id)
    })
  })
})

describe('侧栏默认常用与收藏上限', () => {
  it('默认仅从已授权叶子派生，只认 /flow/new 与 /flow/waitdeal', () => {
    const newFlow = flatItem('new', '新建流程', '/flow/new')
    const newMod = flatItem('newmod', '新建模板流程', '/flow/newmod')
    const waitDeal = flatItem('wait', '待办事项', '/flow/waitdeal')
    const prefs = createPrefs([newMod, newFlow, waitDeal])

    expect(prefs.favoriteItems.value).toEqual([newFlow, waitDeal])
    expect(prefs.favoriteIdSet.value).toEqual(new Set(['new', 'wait']))
    expect(prefs.prefs.value.favoritesCustomized).toBe(false)
    expect(prefs.prefs.value.favorites).toEqual([])
  })

  it('/flow/newmod 是配置项，缺失 /flow/new 时不再回退预置，无权限时不预置', () => {
    const newMod = flatItem('newmod', '新建模板流程', '/flow/newmod')
    expect(createPrefs([newMod]).favoriteItems.value).toEqual([])
    expect(createPrefs([flatItem('home', '工作台', '/index/mfindex')]).favoriteItems.value).toEqual(
      []
    )
  })

  it('手动清空默认常用后标记自定义，重载也不会复活', () => {
    const newFlow = flatItem('new', '新建流程', '/flow/new')
    const waitDeal = flatItem('wait', '待办事项', '/flow/waitdeal')
    const prefs = createPrefs([newFlow, waitDeal])

    expect(prefs.toggleFavorite(newFlow)).toBe('removed')
    expect(prefs.toggleFavorite(waitDeal)).toBe('removed')
    expect(prefs.prefs.value).toMatchObject({ favoritesCustomized: true, favorites: [] })
    expect(prefs.favoriteItems.value).toEqual([])

    prefs.reload()
    expect(prefs.prefs.value.favoritesCustomized).toBe(true)
    expect(prefs.favoriteItems.value).toEqual([])
  })

  it('常用最多 8 项，第 9 项返回 limit 且不落盘', () => {
    const menus = Array.from({ length: 10 }, (_, index) =>
      flatItem(`m-${index + 1}`, `菜单${index + 1}`, `/page/${index + 1}`)
    )
    const prefs = createPrefs(menus)

    for (const item of menus.slice(0, MAX_SIDEBAR_FAVORITES)) {
      expect(prefs.toggleFavorite(item)).toBe('added')
    }
    expect(prefs.toggleFavorite(menus[8]!)).toBe('limit')
    expect(prefs.prefs.value.favorites).toHaveLength(MAX_SIDEBAR_FAVORITES)
    expect(prefs.favoriteItems.value).toHaveLength(MAX_SIDEBAR_FAVORITES)
  })
})

describe('侧栏分域折叠持久化与账号隔离', () => {
  it('单组与全部组折叠状态写入对应 userId 的存储键', () => {
    const prefs = createPrefs()
    for (const { id } of SIDEBAR_DOMAINS) {
      expect(prefs.isDomainCollapsed(id)).toBe(true)
    }

    prefs.toggleDomain('daily')
    expect(prefs.isDomainCollapsed('daily')).toBe(false)
    expect(prefs.isDomainCollapsed('admin')).toBe(true)
    expect(
      parseSidebarPrefsStore(backing.getItem(buildSidebarPrefsStorageKey(USER_ID)))
        .collapsedDomainIds
    ).not.toContain('daily')

    const reloaded = createPrefs()
    expect(reloaded.isDomainCollapsed('daily')).toBe(false)
    reloaded.setAllDomainsCollapsed(false)
    expect(SIDEBAR_DOMAINS.every(({ id }) => !reloaded.isDomainCollapsed(id))).toBe(true)
    reloaded.setAllDomainsCollapsed(true)
    expect(SIDEBAR_DOMAINS.every(({ id }) => reloaded.isDomainCollapsed(id))).toBe(true)
  })

  it('切换 userId 自动重载，两个账号的收藏互不串台', () => {
    const userId = ref<number>(USER_ID)
    const notice = flatItem('notice', '通知公告', '/info/index')
    const newFlow = flatItem('new', '新建流程', '/flow/new')
    const menus = [notice, newFlow]
    const prefs = useSidebarPrefs({
      getUserId: () => userId.value,
      getFlattenedMenus: () => menus,
      getBacking: () => backing
    })

    expect(prefs.toggleFavorite(notice)).toBe('added')
    userId.value = OTHER_USER_ID
    expect(prefs.storageKey.value).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:202`)
    expect(prefs.isFavorite('notice')).toBe(false)
    expect(prefs.toggleFavorite(newFlow)).toBe('removed')

    userId.value = USER_ID
    expect(prefs.storageKey.value).toBe(`${SIDEBAR_PREFS_KEY_PREFIX}:101`)
    expect(prefs.isFavorite('notice')).toBe(true)
    expect(backing.getItem(buildSidebarPrefsStorageKey(USER_ID))).not.toBeNull()
    expect(backing.getItem(buildSidebarPrefsStorageKey(OTHER_USER_ID))).not.toBeNull()
  })
})

describe('侧栏偏好解析清洗与越权防护', () => {
  it('损坏 JSON、非对象与错误字段类型安全降级', () => {
    const defaults = createDefaultSidebarPrefsStore()
    for (const raw of [null, '', '   ', '{bad-json', '[]', '"text"', 'null']) {
      expect(parseSidebarPrefsStore(raw)).toEqual(defaults)
    }
  })

  it('合法字段逐个清洗：去重截断、忽略非法 ID 与未知分域', () => {
    const parsed = parseSidebarPrefsStore(
      JSON.stringify({
        favoritesCustomized: 'yes',
        favorites: [' a ', '', 123, 'b', 'a', 'c', 'd', 'e', 'f', 'g', 'h', 'i'],
        collapsedDomainIds: ['daily', 'daily', 'invalid', 3, 'system']
      })
    )

    expect(parsed).toEqual({
      favoritesCustomized: false,
      favorites: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
      collapsedDomainIds: ['daily', 'system']
    })
  })

  it('失效、越权与主页收藏自动过滤，未授权项不可切换收藏', () => {
    const key = buildSidebarPrefsStorageKey(USER_ID)
    backing.setItem(
      key,
      JSON.stringify({
        favoritesCustomized: true,
        favorites: ['ok', 'missing', 'new', 'home'],
        collapsedDomainIds: []
      })
    )
    const ok = flatItem('ok', '通知公告', '/info/index')
    const home = flatItem('home', '工作台', '/index/mfindex')
    const prefs = createPrefs([ok, home])
    const ghost = flatItem('ghost', '越权菜单', '/admin/secret')

    expect(prefs.favoriteItems.value).toEqual([ok])
    expect(prefs.isFavorite('missing')).toBe(false)
    expect(prefs.isFavorite('home')).toBe(false)
    expect(prefs.toggleFavorite(ghost)).toBe('ineligible')
    expect(prefs.toggleFavorite(home)).toBe('ineligible')
  })

  it('停用菜单（任意层级）不进入我的常用，也不可新增收藏', () => {
    const key = buildSidebarPrefsStorageKey(USER_ID)
    backing.setItem(
      key,
      JSON.stringify({
        favoritesCustomized: true,
        favorites: ['tech', 'ok'],
        collapsedDomainIds: []
      })
    )
    // 停用名单（技术中心 / 菜系添加）在任意层级生效：本地残留收藏与新增收藏都被拦截
    const hiddenTop = flatItem('tech', '技术中心', '/##')
    const nestedHidden: FlattenedNavMenuItem = {
      ...navItem('vege', '菜系添加', '/administrator/vegeTables'),
      groupPath: ['行政管理']
    }
    const ok = flatItem('ok', '通知公告', '/info/index')
    const prefs = createPrefs([hiddenTop, nestedHidden, ok])

    expect(prefs.favoriteItems.value).toEqual([ok])
    expect(prefs.isFavorite('tech')).toBe(false)
    expect(prefs.toggleFavorite(nestedHidden)).toBe('ineligible')
    expect(prefs.isFavorite('vege')).toBe(false)
    // ok 原本就在本地残留收藏里，再次 toggle 应移除
    expect(prefs.toggleFavorite(ok)).toBe('removed')
    expect(prefs.isFavorite('ok')).toBe(false)
  })

  it('我的常用条目按侧栏展示改名规则显示新名字（Owner 第二批裁定）', () => {
    const key = buildSidebarPrefsStorageKey(USER_ID)
    backing.setItem(
      key,
      JSON.stringify({
        favoritesCustomized: true,
        favorites: ['file-req', 'info-leaf'],
        collapsedDomainIds: []
      })
    )
    const fileReq = flatItem('file-req', '文件权限申请记录', '/system/FileAccessReqRecord')
    const infoLeaf = flatItem('info-leaf', '信息管理', '/info/manage')
    const prefs = createPrefs([fileReq, infoLeaf])

    // 「文件权限申请记录」按任意层级规则改名为「文件下载权限申请」；
    // 一级限定规则（信息管理→公文信息）只作用于一级模块目录，不适用于常用叶子条目
    expect(prefs.favoriteItems.value.map(({ name }) => name)).toEqual([
      '文件下载权限申请',
      '信息管理'
    ])
    expect(prefs.isFavorite('file-req')).toBe(true)
  })

  it('主页、空路径与带查询串的主页均不可收藏', () => {
    for (const path of ['', '/index', '/index/mfindex?from=sidebar', '/dashboard/']) {
      expect(isSidebarFavoriteEligible({ path })).toBe(false)
    }
    expect(isSidebarFavoriteEligible({ path: '/flow/new' })).toBe(true)
  })
})
