import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import * as flowCenterApi from '@/api/flow/center'
import { getActiveLocalBacking } from '@/core/platform/storage'
import { buildPersonalCommonFlowStorageKey } from '@/modules/flow/center/composables/usePersonalCommonFlows'
import HomeHeroBanner from '@/modules/home/components/HomeHeroBanner.vue'
import HomeQuickEntries from '@/modules/home/components/HomeQuickEntries.vue'
import {
  formatGreetingLine,
  formatWaitDealSummary,
  resolveDailyWarmCopy,
  resolveHeroCareCapsule
} from '@/modules/home/composables/homePresentation'
import {
  buildWarmCopyPool,
  resolveSeason,
  resolveWarmTimeSlot,
  type WarmSeason,
  type WarmTimeSlot
} from '@/modules/home/composables/homeWarmCopy'
import { SOLAR_TERMS_2026_2030 } from '@/modules/home/composables/solarTerms2026To2030'
import { resolveHomeFavoriteFlows } from '@/modules/home/composables/useHomeFavoriteFlows'
import { useAuthStore } from '@/stores/auth'
import { DARK_THEME, useSettingStore } from '@/stores/setting'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

describe('首页 D28 施工节气关怀、双色调蓝条与我的常用 (home-t0105.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    pushMock.mockClear()
    vi.restoreAllMocks()
    getActiveLocalBacking().removeItem(buildPersonalCommonFlowStorageKey(42, false))
    getActiveLocalBacking().removeItem(buildPersonalCommonFlowStorageKey(null, false))
  })

  it('2026–2030 预计算表包含完整 5 年 × 24 节气共 120 条日期映射', () => {
    expect(Object.keys(SOLAR_TERMS_2026_2030)).toHaveLength(120)
  })

  it('resolveHeroCareCapsule 严格遵守 节日 > 二十四节气施工关怀 > 周五 15:00 后 优先级', () => {
    // 固定节日：元旦、国庆
    expect(resolveHeroCareCapsule(new Date(2026, 0, 1, 10, 0))).toContain('元旦')
    expect(resolveHeroCareCapsule(new Date(2026, 9, 1, 10, 0))).toContain('国庆')
    // 农历节日：2026 春节 02-17
    expect(resolveHeroCareCapsule(new Date(2026, 1, 17, 10, 0))).toContain('新春')

    // 节气施工关怀：2026 大暑 07-23、小寒 01-05
    expect(resolveHeroCareCapsule(new Date(2026, 6, 23, 9, 0))).toContain('大暑')
    expect(resolveHeroCareCapsule(new Date(2026, 6, 23, 9, 0))).toContain('防暑')
    expect(resolveHeroCareCapsule(new Date(2026, 0, 5, 9, 0))).toContain('小寒')
    expect(resolveHeroCareCapsule(new Date(2026, 0, 5, 9, 0))).toContain('防冻')

    // 2030 闰周期覆盖：2030 芒种 06-05 撞端午，节日优先级高于节气
    expect(resolveHeroCareCapsule(new Date(2030, 5, 5, 16, 0))).toContain('端午')

    // 周五 15:00 后（2026-10-16 为周五）
    expect(resolveHeroCareCapsule(new Date(2026, 9, 16, 14, 59))).toBeNull()
    expect(resolveHeroCareCapsule(new Date(2026, 9, 16, 15, 0))).toBe('周五了，收尾本周待办')

    // 普通工作日返回 null
    expect(resolveHeroCareCapsule(new Date(2026, 9, 14, 10, 0))).toBeNull()
  })

  it('formatGreetingLine 与 formatWaitDealSummary 正确处理深夜档与真实待办数', () => {
    expect(formatGreetingLine('张建国', new Date(2026, 9, 10, 23, 30))).toBe(
      '张建国，夜深了，注意休息'
    )
    expect(formatGreetingLine('', new Date(2026, 9, 10, 2, 0))).toBe('夜深了，注意休息')
    expect(formatGreetingLine('张建国', new Date(2026, 9, 10, 10, 0))).toBe('上午好，张建国')

    expect(formatWaitDealSummary(0)).toBe('待办已清零，辛苦了')
    expect(formatWaitDealSummary(6)).toBe('有 6 项待办等您处理')
  })

  it('T-0121 时段×季节暖心话严格分季防错配、11点档隔天偶遇吃什么且同日同时段稳定', () => {
    // 1. 公历月份严格映射四季
    for (const m of [11, 12, 1, 2]) expect(resolveSeason(m)).toBe('winter')
    for (const m of [3, 4, 5]) expect(resolveSeason(m)).toBe('spring')
    for (const m of [6, 7, 8]) expect(resolveSeason(m)).toBe('summer')
    for (const m of [9, 10]) expect(resolveSeason(m)).toBe('autumn')

    // 2. 7 个精准时段边界核验
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 4, 59))).toBe('lateNight')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 5, 0))).toBe('earlyMorning')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 8, 59))).toBe('earlyMorning')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 9, 0))).toBe('morning')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 10, 59))).toBe('morning')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 11, 0))).toBe('preLunch')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 11, 59))).toBe('preLunch')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 12, 0))).toBe('noon')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 13, 29))).toBe('noon')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 13, 30))).toBe('afternoon')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 17, 59))).toBe('afternoon')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 18, 0))).toBe('evening')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 22, 59))).toBe('evening')
    expect(resolveWarmTimeSlot(new Date(2026, 6, 10, 23, 0))).toBe('lateNight')

    // 3. 严格季节隔离：冬无防暑/炎热/凉白开，夏无添衣/保暖/防寒，全池零 emoji
    const allSlots: WarmTimeSlot[] = [
      'earlyMorning',
      'morning',
      'preLunch',
      'noon',
      'afternoon',
      'evening',
      'lateNight'
    ]
    const allSeasons: WarmSeason[] = ['spring', 'summer', 'autumn', 'winter']
    const emojiPattern = /\p{Extended_Pictographic}/u
    for (const slot of allSlots) {
      for (const season of allSeasons) {
        const pool = buildWarmCopyPool(slot, season)
        for (const text of pool) {
          expect(emojiPattern.test(text)).toBe(false)
          if (season === 'winter') {
            expect(text).not.toMatch(/防暑|炎热|盛夏|高温|凉白开/)
          }
          if (season === 'summer') {
            expect(text).not.toMatch(/添衣|保暖|冬日|寒凉|防寒|外套/)
          }
        }
      }
    }

    // 4. 11:00–11:59 池含 2 句吃什么但非天天必出；12:00 后绝不问「打算吃什么」
    const preLunchPool = buildWarmCopyPool('preLunch', 'summer')
    expect(preLunchPool).toHaveLength(5)
    expect(preLunchPool.filter((line) => line.includes('吃点什么'))).toHaveLength(2)

    const fiveDaysPreLunch = [1, 2, 3, 4, 5].map((day) =>
      resolveDailyWarmCopy(new Date(2026, 6, day, 11, 25))
    )
    const eatTopicCount = fiveDaysPreLunch.filter((line) => line.includes('吃点什么')).length
    expect(eatTopicCount).toBe(2)

    const afterNoonSlots: WarmTimeSlot[] = ['noon', 'afternoon', 'evening', 'lateNight']
    for (const slot of afterNoonSlots) {
      for (const season of allSeasons) {
        for (const text of buildWarmCopyPool(slot, season)) {
          expect(text).not.toContain('打算吃什么')
          expect(text).not.toContain('吃点什么')
        }
      }
    }

    // 5. 同日同时段确定性稳定，跨日自然轮换
    const morningA = resolveDailyWarmCopy(new Date(2026, 0, 15, 9, 10))
    const morningB = resolveDailyWarmCopy(new Date(2026, 0, 15, 10, 45))
    const nextDayMorning = resolveDailyWarmCopy(new Date(2026, 0, 16, 9, 10))
    expect(morningA).toBe(morningB)
    expect(nextDayMorning).not.toBe(morningA)
  })

  it('HomeHeroBanner 展示日常暖心话且按钮保留真实待办数，按主题切换双色调图与节气胶囊', async () => {
    const authStore = useAuthStore()
    const settingStore = useSettingStore()
    authStore.userInfo = {
      userId: 1,
      loginCode: 'zhangjg',
      userName: '张建国',
      entShortName: '宏发路桥'
    }

    const sampleNow = new Date(2026, 6, 23, 10, 0)
    const wrapper = mount(HomeHeroBanner, {
      props: {
        waitDealCount: 7,
        now: sampleNow
      }
    })

    expect(wrapper.find('.hero-backdrop-img').attributes('src')).toContain('hero-dongpo-light')
    expect(wrapper.find('.hero-summary').text()).toBe(resolveDailyWarmCopy(sampleNow))
    expect(wrapper.text()).not.toContain('待办已清零，辛苦了')
    expect(wrapper.text()).not.toContain('有 7 项待办等您处理')
    expect(wrapper.find('.hero-btn--ghost .hero-badge').text()).toBe('7')
    expect(wrapper.find('.hero-care-pill').text()).toContain('大暑')
    expect(wrapper.find('.hero-vertical-slogan').text()).toContain('取精用宏')

    await wrapper.setProps({ waitDealCount: 0 })
    expect(wrapper.find('.hero-btn--ghost .hero-badge').text()).toBe('0')
    expect(wrapper.text()).not.toContain('待办已清零，辛苦了')

    settingStore.setTheme(DARK_THEME)
    await flushPromises()
    expect(wrapper.find('.hero-backdrop-img').attributes('src')).toContain('hero-dongpo-dark')
  })

  it('resolveHomeFavoriteFlows 保持标星顺序且最多返回 3 条有效流程', () => {
    const groups: flowCenterApi.FlowCateWfGroup[] = [
      {
        wfCateId: 1,
        wfInfos: [
          { wfId: 10, wfName: '请假申请', baseUrl: '/flow/holiday' },
          { wfId: 20, wfName: '费用报销', baseUrl: '/flow/ReimburseApply' },
          { wfId: 30, wfName: '公章使用', baseUrl: '/flow/seal' },
          { wfId: 40, wfName: '用车申请', baseUrl: '/flow/car' }
        ]
      }
    ]
    const list = resolveHomeFavoriteFlows(['30', '10', '40', '20'], groups)
    expect(list.map((i) => i.name)).toEqual(['公章使用', '请假申请', '用车申请'])
    expect(list[0].targetPath).toBe('/flow/seal?wfId=30&tacheCode=wfApply')
  })

  it('HomeQuickEntries 第 4 卡读取本地标星前 3 个常用流程并支持点击直达', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = { userId: 42, loginCode: 'u42', userName: '测试员' }
    const storageKey = buildPersonalCommonFlowStorageKey(42, false)
    getActiveLocalBacking().setItem(
      storageKey,
      JSON.stringify({ favorites: ['101', '102'], recents: [] })
    )

    vi.spyOn(flowCenterApi, 'listCateWfApi').mockResolvedValue([
      {
        wfCateId: 1,
        wfInfos: [
          { wfId: 101, wfName: '请假流程', baseUrl: '/flow/holiday' },
          { wfId: 102, wfName: '报销流程', baseUrl: '/flow/ReimburseApply' }
        ]
      }
    ])

    const wrapper = mount(HomeQuickEntries, {
      props: { waitDealCount: 3, unreadCount: 1, noticeCount: 2, noticeBigCate: 2 }
    })
    await flushPromises()

    expect(wrapper.findAll('.kpi-wave')).toHaveLength(0)
    const favBtns = wrapper.findAll('.favorite-chip')
    expect(favBtns).toHaveLength(2)
    expect(favBtns[0].text()).toContain('请假流程')
    expect(favBtns[1].text()).toContain('报销流程')

    await favBtns[0].trigger('click')
    expect(pushMock).toHaveBeenCalledWith('/flow/holiday?wfId=101&tacheCode=wfApply')
  })
})
