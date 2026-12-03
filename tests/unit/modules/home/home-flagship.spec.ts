import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import {
  buildWeekStrip,
  formatHeroDate,
  formatScheduleClock,
  formatWaitDuration,
  getTimeGreeting,
  parseMonthDayParts,
  resolveDailyWarmCopy,
  resolvePriorityLevel,
  resolveTaskCategoryTone
} from '@/modules/home/composables/homePresentation'
import HomeContactCard from '@/modules/home/components/HomeContactCard.vue'
import HomeFlowCenterCard from '@/modules/home/components/HomeFlowCenterCard.vue'
import HomeHeroBanner from '@/modules/home/components/HomeHeroBanner.vue'
import HomeNoticeCard from '@/modules/home/components/HomeNoticeCard.vue'
import HomeQuickEntries from '@/modules/home/components/HomeQuickEntries.vue'
import HomeScheduleCard from '@/modules/home/components/HomeScheduleCard.vue'
import { useAuthStore } from '@/stores/auth'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

const commonStubs = {
  BrandBridgeArt: {
    name: 'BrandBridgeArt',
    props: ['variant'],
    template: '<svg class="bridge-art-stub" :data-variant="variant"></svg>'
  },
  ScheduleCreateDialog: {
    name: 'ScheduleCreateDialog',
    props: ['visible'],
    template: '<div class="schedule-dialog-stub" />'
  },
  'el-icon': { template: '<i class="el-icon-stub"><slot /></i>' },
  'el-button': { template: '<button @click="$emit(\'click\')"><slot /></button>' },
  'el-date-picker': {
    inheritAttrs: false,
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<input class="date-picker-stub" :value="modelValue" />'
  }
}

describe('首页工作台旗舰门面重设计 (home-flagship.spec.ts)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    pushMock.mockClear()
  })

  describe('homePresentation 纯函数计算与空串守卫', () => {
    it('按 6 档时段输出准确问候语并格式化等宽横幅日期', () => {
      expect(getTimeGreeting(new Date(2026, 9, 10, 4, 0))).toBe('夜深了，注意休息')
      expect(getTimeGreeting(new Date(2026, 9, 10, 7, 30))).toBe('早上好')
      expect(getTimeGreeting(new Date(2026, 9, 10, 10, 0))).toBe('上午好')
      expect(getTimeGreeting(new Date(2026, 9, 10, 12, 0))).toBe('中午好')
      expect(getTimeGreeting(new Date(2026, 9, 10, 15, 0))).toBe('下午好')
      expect(getTimeGreeting(new Date(2026, 9, 10, 20, 0))).toBe('晚上好')
      expect(getTimeGreeting(new Date(2026, 9, 10, 23, 15))).toBe('夜深了，注意休息')
      expect(formatHeroDate(new Date(2026, 9, 10))).toBe('2026 年 10 月 10 日 · 星期六')
    })

    it('parseMonthDayParts 拆解红头文件日历块并安全回退异常日期', () => {
      expect(parseMonthDayParts('2026-03-08 09:00:00')).toEqual({ month: '3月', day: '08' })
      expect(parseMonthDayParts('')).toEqual({ month: '公文', day: '--' })
      expect(parseMonthDayParts('invalid')).toEqual({ month: '公文', day: '--' })
    })

    it('formatWaitDuration 按 <1天灰 / 1~3天琥珀 / >3天红 三级降噪并去掉冗余小时', () => {
      const now = new Date('2026/10/10 12:00:00')
      expect(formatWaitDuration('2026-10-10 11:30:00', now)).toEqual({
        label: '刚刚到达',
        tone: 'muted',
        isOverdue: false
      })
      expect(formatWaitDuration('2026-10-10 06:00:00', now)).toEqual({
        label: '已等待 6 小时',
        tone: 'muted',
        isOverdue: false
      })
      expect(formatWaitDuration('2026-10-08 10:00:00', now)).toEqual({
        label: '已等待 2 天',
        tone: 'warn',
        isOverdue: false
      })
      expect(formatWaitDuration('2026-10-06 10:00:00', now)).toEqual({
        label: '已等待 4 天',
        tone: 'danger',
        isOverdue: true
      })
      expect(formatWaitDuration('', now)).toBeNull()
    })

    it('resolvePriorityLevel 防御 Jackson2Object 空串 ""', () => {
      expect(resolvePriorityLevel(3)).toBe('urgent')
      expect(resolvePriorityLevel('2')).toBe('high')
      expect(resolvePriorityLevel('')).toBe('normal')
      expect(resolvePriorityLevel(undefined)).toBe('normal')
    })

    it('resolveTaskCategoryTone 按关键词稳定映射 1..8 业务色', () => {
      expect(resolveTaskCategoryTone('公章使用申请')).toBe(1)
      expect(resolveTaskCategoryTone('年假请假单')).toBe(2)
      expect(resolveTaskCategoryTone('费用报销')).toBe(5)
      expect(resolveTaskCategoryTone('投标保证金')).toBe(6)
    })

    it('formatScheduleClock 与 buildWeekStrip 产出标准 7 日横向周条', () => {
      const ts = new Date(2026, 9, 10, 9, 5).getTime()
      expect(formatScheduleClock(ts)).toBe('09:05')
      expect(formatScheduleClock('')).toBe('--:--')

      const today = new Date(2026, 9, 10)
      const strip = buildWeekStrip('2026-10-12', today)
      expect(strip).toHaveLength(7)
      expect(strip[0]).toMatchObject({ dateStr: '2026-10-10', weekLabel: '今天', isToday: true })
      expect(strip[2]).toMatchObject({ dateStr: '2026-10-12', isSelected: true })
    })
  })

  describe('HomeHeroBanner 欢迎横幅', () => {
    it('展示双色调蓝条图、竖排口号、真实待办文案与双动作按钮跳转', async () => {
      const authStore = useAuthStore()
      authStore.userInfo = {
        userId: 1,
        loginCode: 'zhangjg',
        userName: '张建国',
        entShortName: '宏发路桥'
      }

      const now = new Date(2026, 9, 10, 10, 0)
      const wrapper = mount(HomeHeroBanner, {
        props: { waitDealCount: 7, now },
        global: { stubs: commonStubs }
      })

      expect(wrapper.find('.hero-backdrop-img').exists()).toBe(true)
      expect(wrapper.find('.bridge-art-stub').exists()).toBe(false)
      expect(wrapper.text()).toContain('取精用宏，')
      expect(wrapper.text()).toContain('踔厉奋发')
      expect(wrapper.text()).not.toContain('笃行实干')
      expect(wrapper.text()).toContain('张建国')
      expect(wrapper.find('.hero-summary').text()).toBe(resolveDailyWarmCopy(now))
      expect(wrapper.find('.hero-badge').text()).toBe('7')

      await wrapper.find('.hero-btn--primary').trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/flow/new')

      await wrapper.find('.hero-btn--ghost').trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/flow/waitdeal')
    })
  })

  describe('HomeQuickEntries 4 张 KPI / 我的常用卡', () => {
    it('删除假波浪 SVG，仅展示真实接口数据，第 4 卡无收藏时引导前往新建流程标星', async () => {
      const wrapper = mount(HomeQuickEntries, {
        props: {
          waitDealCount: 5,
          unreadCount: 3,
          noticeCount: 8,
          noticeBigCate: 2
        },
        global: { stubs: commonStubs }
      })

      const cards = wrapper.findAll('.kpi-card')
      expect(cards).toHaveLength(4)
      expect(wrapper.findAll('.kpi-wave')).toHaveLength(0)
      expect(cards[0].text()).toContain('5')
      expect(cards[1].text()).toContain('3')
      expect(cards[2].text()).toContain('8')
      expect(cards[3].find('.kpi-value').exists()).toBe(false)
      expect(cards[3].text()).toContain('我的常用')
      expect(cards[3].text()).toContain('去新建流程标星常用表单')

      await cards[0].trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/flow/waitdeal')
      await cards[1].trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/info/unreadmsg')
      await cards[2].trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/info/index?bigCate=2')
      await cards[3].trigger('click')
      expect(pushMock).toHaveBeenLastCalledWith('/flow/new')
    })
  })

  describe('HomeFlowCenterCard / HomeNoticeCard / HomeScheduleCard 交互', () => {
    it('流程中心展示优先级条、分类标签、超时红点与滑动页签切换', async () => {
      const task = {
        taskId: 88,
        wfInstId: 99,
        wfTitle: '公章使用申请-张建国',
        wfCateName: '公章证照',
        createMan: '张建国',
        actName: '部门审批',
        importance: 3,
        createTime: '2020-01-01 09:00:00'
      }
      const wrapper = mount(HomeFlowCenterCard, {
        props: { activeType: 1, tasks: [task], waitDealTotal: 12 },
        global: { stubs: commonStubs, directives: { loading: () => {} } }
      })

      expect(wrapper.find('.queue-pri.pri-urgent').exists()).toBe(true)
      expect(wrapper.find('.queue-tag.cat-tone-1').text()).toBe('公章证照')
      expect(wrapper.find('.wait-chip.wait-danger.is-overdue').exists()).toBe(true)
      expect(wrapper.find('.wait-chip .wait-dot').exists()).toBe(true)

      await wrapper.find('.queue-action-btn').trigger('click')
      expect(wrapper.emitted('select')?.[0]).toEqual([task])

      const tabs = wrapper.findAll('.seg-btn')
      await tabs[1].trigger('click')
      expect(wrapper.emitted('switch')?.[0]).toEqual([2])
    })

    it('公告红头文件渲染双线版头、月日日历块与多栏目页签切换', async () => {
      const wrapper = mount(HomeNoticeCard, {
        props: {
          groups: [
            {
              bigCate: 2,
              bigCateName: '红头文件',
              infos: [
                {
                  wfInstId: 1,
                  infoTitle: '年度安全生产文件',
                  importance: 3,
                  issueDate: '2026-10-08'
                }
              ]
            },
            {
              bigCate: 3,
              bigCateName: '通知公告',
              infos: [
                { wfInstId: 2, infoTitle: '国庆值班安排', importance: 1, issueDate: '2026-09-29' }
              ]
            }
          ]
        },
        global: { stubs: commonStubs }
      })

      expect(wrapper.find('.redhead-rule').exists()).toBe(true)
      expect(wrapper.find('.notice-cal').text()).toContain('10月')
      expect(wrapper.find('.notice-cal').text()).toContain('08')
      expect(wrapper.findAll('.badge-hot')).toHaveLength(1)

      const tabBtns = wrapper.findAll('.notice-tab-btn')
      expect(tabBtns).toHaveLength(2)
      await tabBtns[1].trigger('click')
      expect(wrapper.text()).toContain('国庆值班安排')
      expect(wrapper.findAll('.badge-hot')).toHaveLength(0)
    })

    it('日程卡片展示 7 日周条与时间轴，点击日期派发 update:selectedDay 与 query', async () => {
      const start = new Date(2026, 9, 10, 9, 0).getTime()
      const end = new Date(2026, 9, 10, 10, 30).getTime()
      const wrapper = mount(HomeScheduleCard, {
        props: {
          selectedDay: '2026-10-10',
          schedules: [
            {
              schId: 1,
              schTitle: '项目推进例会',
              schTypeName: '会议',
              startTime: start,
              endTime: end
            }
          ]
        },
        global: { stubs: commonStubs, directives: { loading: () => {} } }
      })

      const dayCells = wrapper.findAll('.day-cell')
      expect(dayCells).toHaveLength(7)
      expect(wrapper.text()).toContain('09:00')
      expect(wrapper.text()).toContain('10:30')
      expect(wrapper.text()).toContain('项目推进例会')

      await dayCells[3].trigger('click')
      expect(wrapper.emitted('update:selectedDay')).toBeTruthy()
      expect(wrapper.emitted('query')).toBeTruthy()
    })

    it('通讯录速查只读电话默认脱敏并支持按需显隐，查询输入框保持原值不污染（SEC-036）', async () => {
      const wrapper = mount(HomeContactCard, {
        props: {
          activeTab: 1,
          keyword: '张三',
          contacts: [
            { staffId: 1, staffName: '张三', orgName: '工程部', mobile: '13800138000' },
            { staffId: 2, staffName: '李四', orgName: '财务部', officePhone: '073188886666' },
            { staffId: 3, staffName: '王五', orgName: '综合部' }
          ]
        },
        global: {
          stubs: {
            ...commonStubs,
            'el-input': {
              props: ['modelValue'],
              emits: ['update:modelValue'],
              template:
                '<div class="el-input-stub"><input class="keyword-input" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" /><slot name="append" /></div>'
            }
          },
          directives: { loading: () => {} }
        }
      })

      // 搜索框保留原值，不被脱敏污染
      expect((wrapper.find('input.keyword-input').element as HTMLInputElement).value).toBe('张三')

      // 默认渲染掩码态，不暴露明文手机号或座机号
      const phones = wrapper.findAll('.staff-phone')
      expect(phones).toHaveLength(3)
      expect(phones[0].text()).toBe('138****8000')
      expect(wrapper.text()).not.toContain('13800138000')
      expect(phones[1].text()).toBe('073*****6666')
      expect(wrapper.text()).not.toContain('073188886666')
      expect(phones[2].text()).toBe('—')

      // 点击显隐按钮可查看原值并再次掩码
      await phones[0].find('.oa-sensitive-toggle').trigger('click')
      expect(phones[0].text()).toBe('13800138000')
      await phones[0].find('.oa-sensitive-toggle').trigger('click')
      expect(phones[0].text()).toBe('138****8000')
    })
  })
})
