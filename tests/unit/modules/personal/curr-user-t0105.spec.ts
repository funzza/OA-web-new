/**
 * 个人中心 D28 / T-0105 精修专项单测
 * 覆盖：首字头像回退、部门回显对齐 authStore.userInfo.orgName、空字段「暂未维护」柔和占位、
 *       安全设置（改密）跳转与外观偏好双主题切换。
 */
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import CurrUserView from '@/modules/personal/views/CurrUserView.vue'
import { useAuthStore } from '@/stores/auth'
import {
  DARK_THEME,
  DEFAULT_THEME,
  OBSIDIAN_BLUE_THEME,
  OBSIDIAN_COPPER_THEME,
  THEME_PRESETS,
  useSettingStore,
  XUANZHI_COPPER_THEME
} from '@/stores/setting'

const routerPushMock = vi.fn()
const routerReplaceMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/personal/curruser', query: {} }),
  useRouter: () => ({
    push: routerPushMock,
    replace: routerReplaceMock
  })
}))

describe('CurrUserView 个人中心精修 (curr-user-t0105.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('无自定义头像时展示品牌蓝渐变首字头像，部门严格回显 authStore.userInfo.orgName，空字段展示「暂未维护」', async () => {
    const authStore = useAuthStore()
    authStore.userInfo = {
      userId: 201,
      userName: '林工',
      staffName: '林建华',
      loginCode: 'linjh',
      orgName: '路桥工程部',
      stationName: '',
      mobile: '',
      avatarId: 0
    }

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    // 首字头像取员工姓名首字「林」
    expect(wrapper.find('.avatar-initial-box').text()).toBe('林')
    expect(wrapper.find('.avatar-img').exists()).toBe(false)

    // 部门回显对齐 authStore.userInfo.orgName
    expect(wrapper.text()).toContain('路桥工程部')

    // 空字段改柔和灰字「暂未维护」，不再显示冷硬 '-'
    expect(wrapper.text()).toContain('暂未维护')
    const emptyCells = wrapper.findAll('.detail-text.is-empty')
    expect(emptyCells.length).toBeGreaterThanOrEqual(2)

    // 切换至更换头像页签，方形/圆形均渲染首字头像预览
    const navButtons = wrapper.findAll('button.nav-item')
    await navButtons[1].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.preview-initial')).toHaveLength(2)
    expect(wrapper.findAll('.preview-initial')[0].text()).toBe('林')
  })

  it('安全设置快捷卡片可直达改密页，外观偏好卡片实时切换澄空浅色与星夜深色主题', async () => {
    const authStore = useAuthStore()
    const settingStore = useSettingStore()
    authStore.userInfo = {
      userId: 202,
      userName: '陈主管',
      loginCode: 'chenzg',
      orgName: '综合办公室'
    }

    const wrapper = mount(CurrUserView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(wrapper.find('.quick-prefs-grid').exists()).toBe(true)
    expect(wrapper.text()).toContain('安全设置')
    expect(wrapper.text()).toContain('外观偏好')

    // 点击「修改登录密码」跳转 /system/change
    const pwdBtn = wrapper.findAll('button').find((btn) => btn.text().includes('修改登录密码'))
    expect(pwdBtn).toBeDefined()
    await pwdBtn?.trigger('click')
    expect(routerPushMock).toHaveBeenCalledWith('/system/change')

    // 展示全部 7 套主题紧凑色卡网格，并支持一键点选实时切换
    const themeBtns = wrapper.findAll('.theme-option-btn')
    expect(themeBtns).toHaveLength(THEME_PRESETS.length)
    expect(wrapper.find('.pref-current-tag').text()).toBe('象牙清朗')
    expect(wrapper.find('.pref-font-license').text()).toContain(
      '界面排版采用 HarmonyOS Sans SC 字体（遵循华为 HarmonyOS Sans 字体许可协议）'
    )

    const obsidianBtn = wrapper.find(`.theme-option-btn[data-theme-id="${OBSIDIAN_BLUE_THEME}"]`)
    await obsidianBtn.trigger('click')
    expect(settingStore.theme).toBe(OBSIDIAN_BLUE_THEME)
    expect(settingStore.isDark).toBe(true)
    expect(wrapper.find('.pref-current-tag').text()).toBe('曜墨深色')

    const copperDarkBtn = wrapper.find(
      `.theme-option-btn[data-theme-id="${OBSIDIAN_COPPER_THEME}"]`
    )
    await copperDarkBtn.trigger('click')
    expect(settingStore.theme).toBe(OBSIDIAN_COPPER_THEME)
    expect(settingStore.isDark).toBe(true)

    const starryBtn = wrapper.find(`.theme-option-btn[data-theme-id="${DARK_THEME}"]`)
    await starryBtn.trigger('click')
    expect(settingStore.theme).toBe(DARK_THEME)
    expect(settingStore.isDark).toBe(true)

    const copperLightBtn = wrapper.find(
      `.theme-option-btn[data-theme-id="${XUANZHI_COPPER_THEME}"]`
    )
    await copperLightBtn.trigger('click')
    expect(settingStore.theme).toBe(XUANZHI_COPPER_THEME)
    expect(settingStore.isDark).toBe(false)

    const defaultBtn = wrapper.find(`.theme-option-btn[data-theme-id="${DEFAULT_THEME}"]`)
    await defaultBtn.trigger('click')
    expect(settingStore.theme).toBe(DEFAULT_THEME)
    expect(settingStore.isDark).toBe(false)
    expect(wrapper.find('.pref-current-tag').text()).toBe('象牙清朗')
  })
})
