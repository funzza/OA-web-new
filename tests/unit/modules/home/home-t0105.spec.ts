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
  resolveHeroCareCapsule
} from '@/modules/home/composables/homePresentation'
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

  it('HomeHeroBanner 按主题切换离线双色调蓝条图并展示节气胶囊与竖排口号', async () => {
    const authStore = useAuthStore()
    const settingStore = useSettingStore()
    authStore.userInfo = {
      userId: 1,
      loginCode: 'zhangjg',
      userName: '张建国',
      entShortName: '宏发路桥'
    }

    const wrapper = mount(HomeHeroBanner, {
      props: {
        waitDealCount: 0,
        now: new Date(2026, 6, 23, 10, 0)
      }
    })

    expect(wrapper.find('.hero-backdrop-img').attributes('src')).toContain('hero-dongpo-light')
    expect(wrapper.text()).toContain('待办已清零，辛苦了')
    expect(wrapper.find('.hero-care-pill').text()).toContain('大暑')
    expect(wrapper.find('.hero-vertical-slogan').text()).toContain('取精用宏')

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
