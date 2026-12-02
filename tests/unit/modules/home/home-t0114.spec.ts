import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import * as apiModule from '@/api'
import HomeHeroBanner from '@/modules/home/components/HomeHeroBanner.vue'
import HomeNoticeCard from '@/modules/home/components/HomeNoticeCard.vue'
import {
  isHiddenHomeInfoCategory,
  isNoticeCategoryGroup
} from '@/modules/home/composables/usePortalHome'
import PortalHomeView from '@/modules/home/views/PortalHomeView.vue'
import { useAuthStore } from '@/stores/auth'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

const viewStubs = {
  HomeHeroBanner: {
    props: ['waitDealCount'],
    template: '<div class="hero-banner-stub" />'
  },
  HomeQuickEntries: {
    props: ['waitDealCount', 'unreadCount', 'noticeCount', 'noticeBigCate'],
    template: '<div class="quick-entries-stub" :data-notice-count="noticeCount" />'
  },
  HomeFlowCenterCard: {
    props: ['activeType', 'tasks', 'loading', 'waitDealTotal'],
    template: '<section class="flow-center-stub" />'
  },
  HomeScheduleCard: {
    props: ['selectedDay', 'schedules', 'loading'],
    template: '<section class="schedule-card-stub" />'
  },
  HomeContactCard: {
    props: ['activeTab', 'keyword', 'contacts', 'loading'],
    template: '<section class="contact-card-stub" />'
  },
  'el-icon': { template: '<i class="el-icon-stub"><slot /></i>' }
}

const fullInfoGroups: apiModule.InfoCategoryGroup[] = [
  {
    bigCate: 2,
    bigCateName: '通知',
    infos: [{ wfInstId: 101, infoTitle: '国庆节放假通知', importance: 2, issueDate: '2026-09-28' }]
  },
  {
    bigCate: 3,
    bigCateName: '公告',
    infos: [
      { wfInstId: 102, infoTitle: '年度招标结果公告', importance: 1, issueDate: '2026-09-25' }
    ]
  },
  {
    bigCate: 4,
    bigCateName: '红头文件',
    infos: [
      {
        wfInstId: 103,
        infoTitle: '宏发路桥安全生产红头文件',
        importance: 3,
        issueDate: '2026-09-20'
      }
    ]
  },
  {
    bigCate: 1,
    bigCateName: '公司新闻',
    infos: [
      { wfInstId: 104, infoTitle: '高速项目顺利通车', importance: 1, issueDate: '2026-09-18' }
    ]
  },
  {
    bigCate: 5,
    bigCateName: '规章制度',
    infos: []
  },
  {
    bigCate: 6,
    bigCateName: '企业文化',
    infos: [
      { wfInstId: 106, infoTitle: '传承红色基因筑牢初心', importance: 1, issueDate: '2026-09-10' }
    ]
  },
  {
    bigCate: 7,
    bigCateName: '会议记录',
    infos: [
      { wfInstId: 107, infoTitle: '九月经营例会纪要', importance: 1, issueDate: '2026-09-09' }
    ]
  },
  {
    bigCate: 8,
    bigCateName: '收文流程',
    infos: [{ wfInstId: 108, infoTitle: '交通厅来文登记', importance: 1, issueDate: '2026-09-08' }]
  }
]

describe('T-0114 工作台首页红头归并、冗余移除、黄金双栏 2×2 重排与公司全称纠错', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    pushMock.mockClear()
    vi.restoreAllMocks()
  })

  describe('#2 HomeHeroBanner 兜底公司全称纠错', () => {
    it('entShortName 缺失或为空串时兜底展示「江西省宏发路桥建筑工程有限公司」', () => {
      const authStore = useAuthStore()
      authStore.userInfo = {
        userId: 1,
        loginCode: 'tester',
        userName: '测试员',
        entShortName: ''
      }

      const wrapper = mount(HomeHeroBanner, {
        props: { waitDealCount: 0 }
      })

      expect(wrapper.text()).toContain('江西省宏发路桥建筑工程有限公司')
      expect(wrapper.text()).not.toContain('宏发路桥建设有限公司')
    })

    it('entShortName 有值时优先展示用户所属企业名称', () => {
      const authStore = useAuthStore()
      authStore.userInfo = {
        userId: 2,
        loginCode: 'tester2',
        userName: '王明',
        entShortName: '宏发路桥'
      }

      const wrapper = mount(HomeHeroBanner, {
        props: { waitDealCount: 2 }
      })

      expect(wrapper.text()).toContain('宏发路桥')
      expect(wrapper.text()).not.toContain('宏发路桥建设有限公司')
    })
  })

  describe('#13 信息栏目归并去重与低频冗余过滤纯函数', () => {
    it('isNoticeCategoryGroup 正确归并通知(2)、公告(3)与红头文件，且防御空串 ""', () => {
      expect(isNoticeCategoryGroup({ bigCate: 2, bigCateName: '通知', infos: [] })).toBe(true)
      expect(isNoticeCategoryGroup({ bigCate: '3', bigCateName: '公告', infos: [] })).toBe(true)
      expect(isNoticeCategoryGroup({ bigCate: 4, bigCateName: '红头文件', infos: [] })).toBe(true)
      expect(isNoticeCategoryGroup({ bigCate: '', bigCateName: '企业红头公文', infos: [] })).toBe(
        true
      )
      expect(isNoticeCategoryGroup({ bigCate: '', bigCateName: '公司新闻', infos: [] })).toBe(false)
      expect(isNoticeCategoryGroup({ bigCate: 1, bigCateName: '公司新闻', infos: [] })).toBe(false)
    })

    it('isHiddenHomeInfoCategory 过滤会议记录与收文（收文流程），保留核心资讯栏目', () => {
      expect(isHiddenHomeInfoCategory({ bigCate: 7, bigCateName: '会议记录', infos: [] })).toBe(
        true
      )
      expect(isHiddenHomeInfoCategory({ bigCate: 8, bigCateName: '收文流程', infos: [] })).toBe(
        true
      )
      expect(isHiddenHomeInfoCategory({ bigCate: 9, bigCateName: '收文', infos: [] })).toBe(true)
      expect(isHiddenHomeInfoCategory({ bigCate: 1, bigCateName: '公司新闻', infos: [] })).toBe(
        false
      )
      expect(isHiddenHomeInfoCategory({ bigCate: 5, bigCateName: '规章制度', infos: [] })).toBe(
        false
      )
      expect(isHiddenHomeInfoCategory({ bigCate: 6, bigCateName: '企业文化', infos: [] })).toBe(
        false
      )
      expect(isHiddenHomeInfoCategory({ bigCate: '', bigCateName: '', infos: [] })).toBe(false)
    })
  })

  describe('#13 HomeNoticeCard 三页签切换与「更多 >」对应跳转', () => {
    it('支持 [通知 | 公告 | 红头文件] 三页签平滑切换，且「更多 >」跳转各自 bigCate', async () => {
      const wrapper = mount(HomeNoticeCard, {
        props: { groups: fullInfoGroups.slice(0, 3) },
        global: {
          stubs: { 'el-icon': { template: '<i><slot /></i>' } }
        }
      })

      const tabs = wrapper.findAll('.notice-tab-btn')
      expect(tabs).toHaveLength(3)
      expect(tabs.map((btn) => btn.text())).toEqual(['通知', '公告', '红头文件'])
      expect(wrapper.text()).toContain('国庆节放假通知')

      await wrapper.find('.card-more-link').trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/info/index?bigCate=2')

      await tabs[1].trigger('click')
      expect(wrapper.text()).toContain('年度招标结果公告')
      await wrapper.find('.card-more-link').trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/info/index?bigCate=3')

      await tabs[2].trigger('click')
      expect(wrapper.text()).toContain('宏发路桥安全生产红头文件')
      expect(wrapper.findAll('.badge-hot')).toHaveLength(1)
      await wrapper.find('.card-more-link').trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/info/index?bigCate=4')
    })
  })

  describe('#13 PortalHomeView 黄金双栏 + 2×2 四宫格与冗余卡片/请求清理', () => {
    function setupHomeApiMocks(groups: apiModule.InfoCategoryGroup[]) {
      vi.spyOn(apiModule, 'pageWaitDealTaskApi').mockResolvedValue({ list: [], total: 0 })
      vi.spyOn(apiModule, 'getSmDictValByKeyCodeApi').mockResolvedValue(
        groups.map((g) => ({ keyValue: String(g.bigCate ?? ''), valueName: g.bigCateName ?? '' }))
      )
      const listInfoSpy = vi.spyOn(apiModule, 'listInfoByBigCatesApi').mockResolvedValue(groups)
      vi.spyOn(apiModule, 'listScheduleApi').mockResolvedValue([])
      vi.spyOn(apiModule, 'listContactApi').mockResolvedValue([])
      vi.spyOn(apiModule, 'listUnreadMsgApi').mockResolvedValue([])
      const filedownSpy = vi.spyOn(apiModule, 'filedownListApi').mockResolvedValue([])
      return { listInfoSpy, filedownSpy }
    }

    it('红头文件归入公告卡、不渲染会议记录/收文流程/文件资料、不发 filedownListApi 请求、构成 2×2 四宫格', async () => {
      const { listInfoSpy, filedownSpy } = setupHomeApiMocks(fullInfoGroups)

      const wrapper = mount(PortalHomeView, {
        global: { stubs: viewStubs }
      })
      await flushPromises()

      // 保持后端原请求契约不变，且不再发起首页无用的 filedownListApi(0) 请求
      expect(listInfoSpy).toHaveBeenCalledWith(['2', '3', '4', '1', '5', '6', '7', '8'])
      expect(filedownSpy).not.toHaveBeenCalled()

      // 无三栏独立公告区，右栏仅保留日程 + 通讯录，无文件资料卡
      expect(wrapper.find('.portal-area-notice').exists()).toBe(false)
      expect(wrapper.find('.file-card').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('文件资料')
      expect(wrapper.text()).not.toContain('会议记录')
      expect(wrapper.text()).not.toContain('收文流程')

      const rail = wrapper.find('.portal-area-rail')
      expect(rail.find('.schedule-card-stub').exists()).toBe(true)
      expect(rail.find('.contact-card-stub').exists()).toBe(true)

      // 左主栏下方 .information-grid 直接承载 1 张公告红头卡 + 3 张常规核心资讯卡 = 4 卡 2×2 四宫格
      const infoGrid = wrapper.find('.portal-area-main .information-grid')
      expect(infoGrid.exists()).toBe(true)
      expect(infoGrid.classes()).not.toContain('is-three-up')

      const directCards = infoGrid.findAll(':scope > section')
      expect(directCards).toHaveLength(4)
      expect(directCards[0].classes()).toContain('notice-card')
      expect(directCards.slice(1).map((card) => card.find('.home-card-title').text())).toEqual([
        '公司新闻',
        '规章制度',
        '企业文化'
      ])

      // 红头文件仅在公告卡页签中出现一次，常规信息卡中不再出现重复红头文件卡
      const noticeTabs = directCards[0].findAll('.notice-tab-btn').map((btn) => btn.text())
      expect(noticeTabs).toEqual(['通知', '公告', '红头文件'])
      expect(wrapper.find('.quick-entries-stub').attributes('data-notice-count')).toBe('3')
    })

    it('极端租户无公告组但有 3 个常规栏目时，information-grid 自动切换 3 等分满行类', async () => {
      const onlyNormalGroups = fullInfoGroups.filter((g) => [1, 5, 6].includes(Number(g.bigCate)))
      setupHomeApiMocks(onlyNormalGroups)

      const wrapper = mount(PortalHomeView, {
        global: { stubs: viewStubs }
      })
      await flushPromises()

      const infoGrid = wrapper.find('.portal-area-main .information-grid')
      expect(infoGrid.exists()).toBe(true)
      expect(infoGrid.classes()).toContain('is-three-up')
      expect(infoGrid.findAll(':scope > section')).toHaveLength(3)
      expect(wrapper.find('.notice-card').exists()).toBe(false)
    })

    it('样式布局契约：废除 ≥1800px 三栏空洞，采用黄金双栏与 ≥768px 对称双列网格', () => {
      const portalSrc = readFileSync(
        resolve(process.cwd(), 'src/modules/home/views/PortalHomeView.vue'),
        'utf-8'
      )
      const gridSrc = readFileSync(
        resolve(process.cwd(), 'src/modules/home/components/HomeInfoGrid.vue'),
        'utf-8'
      )

      expect(portalSrc).not.toContain('min-width: 1800px')
      expect(portalSrc).toContain('minmax(0, 1.7fr) minmax(340px, 0.95fr)')
      expect(portalSrc).toContain('max-width: 1080px')
      expect(portalSrc).not.toContain('HomeFileCard')
      expect(gridSrc).toContain('repeat(2, minmax(0, 1fr))')
      expect(gridSrc).toContain('max-width: 767px')
    })
  })
})
