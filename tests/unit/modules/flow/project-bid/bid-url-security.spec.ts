import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { isUrlText } from '@/modules/flow/project-bid/utils/projectBidPure'
import BidUrlLink from '@/modules/flow/project-bid/components/bid-detection/BidUrlLink.vue'
import BidOpenStaffPickerDialog from '@/modules/flow/project-bid/components/bid-detection/BidOpenStaffPickerDialog.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import * as auditBidApi from '@/api/system/auditBid'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies
} from '../../../../helpers/platformStubs'

describe('T-0083 projectBidPure LEGACY_URL_REG 锚点安全校验 (SEC-015)', () => {
  it('放行合法 http:// 与 https:// 链接', () => {
    expect(isUrlText('http://www.example.com/notice')).toBe(true)
    expect(isUrlText('https://bid.hongfa.cn/list?page=1&type=2')).toBe(true)
    expect(isUrlText('  https://a.b.com  ')).toBe(true)
  })

  it('阻断 javascript: / data: / 尾部注入与协议相对地址伪造', () => {
    expect(isUrlText('javascript:alert(1)//http://www.example.com')).toBe(false)
    expect(isUrlText('javascript:http://www.example.com')).toBe(false)
    expect(isUrlText('data:text/html,//https://www.example.com')).toBe(false)
    expect(isUrlText('http://www.example.com" onclick="alert(1)')).toBe(false)
    expect(isUrlText('//www.example.com/notice')).toBe(false)
    expect(isUrlText('ftp://www.example.com/file.zip')).toBe(false)
    expect(isUrlText('')).toBe(false)
    expect(isUrlText(null)).toBe(false)
  })
})

describe('T-0085 BidUrlLink 外链安全属性与平台适配器收口', () => {
  afterEach(() => {
    resetPlatformAdaptersForTest()
  })

  it('合法链接补齐 target="_blank" 与 rel="noopener noreferrer"，点击调用 openExternalUrl', async () => {
    const spies = setupPlatformTestSpies()
    const url = 'https://bid.hongfa.cn/notice/1001'
    const wrapper = mount(BidUrlLink, { props: { url } })

    const anchor = wrapper.find('a.bid-url-link')
    expect(anchor.exists()).toBe(true)
    expect(anchor.attributes('target')).toBe('_blank')
    expect(anchor.attributes('rel')).toBe('noopener noreferrer')
    expect(anchor.attributes('href')).toBe(url)

    await anchor.trigger('click')
    expect(spies.navigation.openExternalUrl).toHaveBeenCalledTimes(1)
    expect(spies.navigation.openExternalUrl).toHaveBeenCalledWith(url)
  })

  it('非法或伪协议链接不渲染锚点且不触发 openExternalUrl', () => {
    const spies = setupPlatformTestSpies()
    const wrapper = mount(BidUrlLink, { props: { url: 'javascript:alert(1)' } })
    expect(wrapper.find('a').exists()).toBe(false)
    expect(spies.navigation.openExternalUrl).not.toHaveBeenCalled()
  })

  it('openExternalUrl 返回 false 或抛出异常时安全捕获并以 ElMessage.warning 提示', async () => {
    const warnSpy = vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({ close: vi.fn() }))
    const spies = setupPlatformTestSpies()
    spies.navigation.openExternalUrl.mockResolvedValueOnce(false)
    const wrapper = mount(BidUrlLink, { props: { url: 'https://bid.hongfa.cn/notice/1002' } })

    await wrapper.find('a.bid-url-link').trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('无法打开外部链接，请检查链接地址或浏览器弹窗设置')

    spies.navigation.openExternalUrl.mockRejectedValueOnce(new Error('blocked'))
    await wrapper.find('a.bid-url-link').trigger('click')
    await flushPromises()
    expect(warnSpy).toHaveBeenCalledWith('打开外部链接失败，请稍后重试')
    warnSpy.mockRestore()
  })
})

describe('T-0085 BidOpenStaffPickerDialog 只读手机号列脱敏展示', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(auditBidApi, 'pageBidOpenManApi').mockResolvedValue({
      list: [
        {
          seqId: 1,
          staffId: 'S-1',
          staffName: '王开标',
          orgName: '招投标部',
          mobile: '13800138000'
        }
      ],
      total: 1,
      pageNo: 1,
      pageSize: 5,
      pages: 1
    })
  })

  it('手机号列接入 OaSensitiveText 默认掩码渲染，不泄露完整明文', async () => {
    const wrapper = mount(BidOpenStaffPickerDialog, {
      props: { visible: false },
      global: { plugins: [ElementPlus] }
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()

    const sensitive = wrapper.findComponent(OaSensitiveText)
    expect(sensitive.exists()).toBe(true)
    expect(sensitive.props('type')).toBe('phone')
    expect(sensitive.props('value')).toBe('13800138000')
    expect(wrapper.text()).toContain('138****8000')
    expect(wrapper.text()).not.toContain('13800138000')
    wrapper.unmount()
  })
})
