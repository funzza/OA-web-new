import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { swStorage } from '@/core/storage'
import LoginPhotoShowcase from '@/modules/auth/components/LoginPhotoShowcase.vue'
import {
  getDayOfYear,
  LOGIN_SHOWCASE_SCENES,
  LOGIN_SHOWCASE_SEEN_KEY,
  resolveDailyShowcaseScene,
  type LoginShowcaseScene
} from '@/modules/auth/composables/loginShowcase'

describe('登录页每日一景与实景门面组件 (login-showcase.spec.ts)', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
  })

  it('首发资产严格锁定 p05(s305) 与 p03(yagen)，避瑕裁切准确且不编造未核实铭牌', () => {
    expect(LOGIN_SHOWCASE_SCENES).toHaveLength(2)
    expect(LOGIN_SHOWCASE_SCENES[0]).toMatchObject({
      id: 's305',
      objectPosition: '0% 70%',
      baseScale: 1,
      targetScale: 1.04
    })
    expect(LOGIN_SHOWCASE_SCENES[0].caption).toBeUndefined()
    expect(LOGIN_SHOWCASE_SCENES[0].lqip).toMatch(/^data:image\/webp;base64,/)

    expect(LOGIN_SHOWCASE_SCENES[1]).toMatchObject({
      id: 'yagen',
      objectPosition: '100% 0%',
      baseScale: 1.12,
      targetScale: 1.16
    })
    expect(LOGIN_SHOWCASE_SCENES[1].caption).toBeUndefined()
    expect(LOGIN_SHOWCASE_SCENES[1].lqip).toMatch(/^data:image\/webp;base64,/)
  })

  it('首次访问经 swStorage 固定返回 p05(s305)，后续按 dayOfYear % n 稳定切换', () => {
    // 2026-01-01 为第 1 天（1 % 2 === 1），但首次访问必须固定展示 s305
    const jan1 = new Date(2026, 0, 1)
    expect(getDayOfYear(jan1)).toBe(1)

    const first = resolveDailyShowcaseScene(jan1)
    expect(first.id).toBe('s305')
    expect(swStorage.get<string>(LOGIN_SHOWCASE_SEEN_KEY)).toBe('1')

    // 非首次访问：第 1 天 -> index 1 (yagen)，第 2 天 -> index 0 (s305)
    expect(resolveDailyShowcaseScene(new Date(2026, 0, 1)).id).toBe('yagen')
    expect(resolveDailyShowcaseScene(new Date(2026, 0, 2)).id).toBe('s305')
  })

  it('LoginPhotoShowcase 渲染红白 BrandMark、全角标语、4 向 Scrim，首发不挂铭牌且加载失败回退矢量桥', async () => {
    const wrapper = mount(LoginPhotoShowcase, {
      props: {
        scene: LOGIN_SHOWCASE_SCENES[1]
      },
      global: {
        stubs: {
          BrandBridgeArt: {
            name: 'BrandBridgeArt',
            props: ['variant'],
            template: '<svg class="bridge-fallback-stub" :data-variant="variant"></svg>'
          }
        }
      }
    })

    expect(wrapper.find('.brand-mark-plate .brand-mark').exists()).toBe(true)
    expect(wrapper.find('.brand-mark-plate .brand-mark--lg').exists()).toBe(true)
    expect(wrapper.findAll('.brand-default-plate')).toHaveLength(1)
    expect(wrapper.find('.brand-default-plate .brand-default-mark').attributes('src')).toMatch(
      /(hongfa-mark\.svg|^data:image\/svg\+xml)/
    )
    expect(wrapper.find('.brand-letter').exists()).toBe(false)
    expect(wrapper.find('.brand-name').text()).toBe('江西省宏发路桥建筑工程有限公司')
    expect(wrapper.find('.brand-sub').text()).toBe('HONGFA ROAD & BRIDGE · OA 协同办公平台')
    expect(wrapper.text()).not.toContain('/next/')
    expect(wrapper.find('.brand-slogan').text()).toBe('取精用宏，踔厉奋发')
    expect(wrapper.findAll('.showcase-scrim-layer')).toHaveLength(5)
    expect(wrapper.find('.showcase-caption').exists()).toBe(false)

    const photo = wrapper.find('.showcase-photo')
    expect(photo.exists()).toBe(true)
    expect(photo.attributes('style')).toContain('object-position: 100% 0%')

    // 加载完成触发淡入态
    await photo.trigger('load')
    expect(wrapper.find('.showcase-photo.is-loaded').exists()).toBe(true)

    // 加载失败时自动兜底矢量斜拉桥
    await photo.trigger('error')
    expect(wrapper.find('.bridge-fallback-stub').exists()).toBe(true)
    expect(wrapper.find('.bridge-fallback-stub').attributes('data-variant')).toBe('login')
  })

  it('传入已核实 caption 时正常渲染右下角工程铭牌', () => {
    const customScene: LoginShowcaseScene = {
      ...LOGIN_SHOWCASE_SCENES[0],
      caption: {
        title: '省道305线黑城至海原公路工程',
        subtitle: '宁夏·中卫｜2025'
      }
    }
    const wrapper = mount(LoginPhotoShowcase, {
      props: { scene: customScene }
    })

    expect(wrapper.find('.showcase-caption').exists()).toBe(true)
    expect(wrapper.find('.caption-title').text()).toBe('省道305线黑城至海原公路工程')
    expect(wrapper.find('.caption-subtitle').text()).toBe('宁夏·中卫｜2025')
  })

  it('T-0120 方案 B 左上角品牌标识采用 size="lg" 零白框透明矢量直出并绑定专属投影令牌', () => {
    const sfcSource = readFileSync(
      resolve(process.cwd(), 'src/modules/auth/components/LoginPhotoShowcase.vue'),
      'utf-8'
    )
    expect(sfcSource).toContain('<BrandMark size="lg" />')

    const plateRuleMatch = sfcSource.match(/\.brand-mark-plate\s*\{([\s\S]*?)\n\}/)
    expect(plateRuleMatch).not.toBeNull()
    const plateBlock = plateRuleMatch?.[1] ?? ''
    expect(plateBlock).toContain('var(--login-brand-mark-drop-shadow)')
    expect(plateBlock).not.toContain('.brand-default-plate')
    expect(plateBlock).not.toMatch(/\bwidth\s*:\s*40px/)
    expect(plateBlock).not.toMatch(/\bheight\s*:\s*40px/)
    expect(plateBlock).not.toMatch(/background\s*:\s*var\(--on-primary\)/)
    expect(plateBlock).not.toContain('.brand-letter')
  })
})
