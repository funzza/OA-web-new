import { describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import {
  buildSchedulePayload,
  getTimeOrderError,
  isPositiveValue
} from '@/modules/home/composables/schedule'
import {
  buildFlowDetailUrl,
  formatLocalDate,
  toSafeNumber
} from '@/modules/home/composables/usePortalHome'
import { formatMonthDay } from '@/modules/home/composables/formatDate'
import HomeFileCard from '@/modules/home/components/HomeFileCard.vue'
import HomeInfoGrid from '@/modules/home/components/HomeInfoGrid.vue'
import HomeNoticeCard from '@/modules/home/components/HomeNoticeCard.vue'
import type { InfoCategoryGroup } from '@/api'

const pushMock = vi.fn()
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: pushMock })
}))

describe('工作台首页逻辑与数据契约 (portal-home.spec.ts)', () => {
  describe('流程详情跳转 buildFlowDetailUrl（对齐旧 Index.vue:345-356）', () => {
    it('baseUrl 不含查询参数时使用 ? 连接', () => {
      const url = buildFlowDetailUrl({
        baseUrl: '/flow/holiday',
        wfInstId: 1001,
        procInstId: 2002,
        tacheCode: 'TC_AUDIT',
        taskId: 3003,
        isH: 0,
        userId: 55
      })
      expect(url).toBe(
        '/flow/holiday?wfInstId=1001&procInstId=2002&tacheCode=TC_AUDIT&taskId=3003&isH=0&userId=55'
      )
    })

    it('baseUrl 已含查询参数时使用 & 连接', () => {
      const url = buildFlowDetailUrl({
        baseUrl: '/flow/form?type=annual',
        wfInstId: 999,
        procInstId: 888,
        tacheCode: 'START',
        taskId: 777,
        isH: 1,
        userId: 12
      })
      expect(url).toBe(
        '/flow/form?type=annual&wfInstId=999&procInstId=888&tacheCode=START&taskId=777&isH=1&userId=12'
      )
    })

    it('SEC-021：baseUrl 为外部协议、双斜杠、反斜杠或含控制字符时安全返回空串不导航', () => {
      for (const badBaseUrl of [
        '//evil.example/flow',
        '/\\evil.example',
        'https://evil.example/flow',
        'javascript:alert(1)',
        '/flow/holiday\r\nSet-Cookie:x=1'
      ]) {
        expect(
          buildFlowDetailUrl({
            baseUrl: badBaseUrl,
            wfInstId: 1,
            procInstId: 2
          })
        ).toBe('')
      }
    })
  })

  describe('日程载荷与校验（对齐旧 ScheduleEdit.vue:84-162, 220-250）', () => {
    it('时间统一转换为 13 位毫秒时间戳，并带入 importance=1 与当前执行人', () => {
      const payload = buildSchedulePayload(
        {
          schTitle: '周例会',
          schRecord: '讨论进度',
          startTime: '2026-10-29 09:30:00',
          endTime: '2026-10-29 10:00:00',
          schType: '2'
        },
        { userId: 7, userName: '王五' }
      )
      expect(String(payload.startTime)).toHaveLength(13)
      expect(String(payload.endTime)).toHaveLength(13)
      expect(payload.startTime).toBe(new Date('2026-10-29 09:30:00').getTime())
      expect(payload.endTime).toBe(new Date('2026-10-29 10:00:00').getTime())
      expect(payload.importance).toBe(1)
      expect(payload.schToUser).toBe(7)
      expect(payload.schToUserName).toBe('王五')
    })

    it('开始时间晚于结束时间时提示开始时间错误', () => {
      expect(getTimeOrderError('startTime', '2026-10-29 11:00:00', '2026-10-29 10:00:00')).toBe(
        '开始时间不能晚于结束时间'
      )
    })

    it('结束时间早于开始时间时提示结束时间错误', () => {
      expect(getTimeOrderError('endTime', '2026-10-29 11:00:00', '2026-10-29 10:00:00')).toBe(
        '结束时间不能早于开始时间'
      )
    })

    it('起止顺序正确或任一为空时不报错', () => {
      expect(
        getTimeOrderError('startTime', '2026-10-29 09:00:00', '2026-10-29 10:00:00')
      ).toBeNull()
      expect(getTimeOrderError('endTime', '', '2026-10-29 10:00:00')).toBeNull()
    })

    it('日程类型 is_positive：与旧 validator.js:54 正则行为一致（含小数放行），负数、非数字、空值拒绝', () => {
      expect(isPositiveValue('1')).toBe(true)
      expect(isPositiveValue('1.5')).toBe(true)
      expect(isPositiveValue(12)).toBe(true)
      expect(isPositiveValue('0')).toBe(true)
      expect(isPositiveValue('-1')).toBe(false)
      expect(isPositiveValue('abc')).toBe(false)
      expect(isPositiveValue('')).toBe(false)
    })
  })

  describe('LI-051 文件详情跳转（HomeFileCard.vue）', () => {
    it('点击条目跳转 /myProfile/detail?datumId=', async () => {
      pushMock.mockClear()
      const wrapper = mount(HomeFileCard, {
        props: {
          files: [{ datumId: 12345, datumName: '施工方案', modifyTime: '2026-10-01' }]
        },
        global: {
          stubs: {
            'el-card': { template: '<div><slot name="header" /><slot /></div>' },
            'el-button': { template: '<button><slot /></button>' }
          }
        }
      })
      await wrapper.find('.file-item').trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/myProfile/detail?datumId=12345')
    })

    it('datumId 缺失时降级跳转文件列表，不产出 undefined 查询串', async () => {
      pushMock.mockClear()
      const wrapper = mount(HomeFileCard, {
        props: {
          files: [{ datumName: '无主键文件', modifyTime: '2026-10-01' }]
        },
        global: {
          stubs: {
            'el-card': { template: '<div><slot name="header" /><slot /></div>' },
            'el-button': { template: '<button><slot /></button>' }
          }
        }
      })
      await wrapper.find('.file-item').trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/myProfile/list')
    })

    it('datumId 为空串时降级跳转文件列表，严禁拼出 ?datumId= 空参（铁律④）', async () => {
      pushMock.mockClear()
      const wrapper = mount(HomeFileCard, {
        props: {
          // 后端 Jackson2Object 把 null 主键序列化为 ""，类型层 datumId 即 number | string
          files: [{ datumId: '', datumName: '空串主键文件', modifyTime: '2026-10-01' }]
        },
        global: {
          stubs: {
            'el-card': { template: '<div><slot name="header" /><slot /></div>' },
            'el-button': { template: '<button><slot /></button>' }
          }
        }
      })
      await wrapper.find('.file-item').trigger('click')
      expect(pushMock).toHaveBeenCalledWith('/myProfile/list')
      expect(pushMock).not.toHaveBeenCalledWith('/myProfile/detail?datumId=')
    })
  })

  describe('空串非空守卫 toSafeNumber（Jackson2Object null -> "" 陷阱，铁律④）', () => {
    it('空值/空串统一返回 null，严禁把 "" 当 0', () => {
      expect(toSafeNumber('')).toBeNull()
      expect(toSafeNumber(null)).toBeNull()
      expect(toSafeNumber(undefined)).toBeNull()
    })

    it('合法数值与数字字符串正常转换，NaN 回落 null', () => {
      expect(toSafeNumber(2)).toBe(2)
      expect(toSafeNumber('3')).toBe(3)
      expect(toSafeNumber('abc')).toBeNull()
    })

    it('formatLocalDate 输出 yyyy-MM-dd 补零格式', () => {
      expect(formatLocalDate(new Date(2026, 10, 5))).toBe('2026-11-05')
    })
  })

  describe('首页信息分组展示（HomeInfoGrid / HomeNoticeCard）', () => {
    const groups: InfoCategoryGroup[] = [
      {
        bigCate: 1,
        bigCateName: '行业信息',
        infos: [
          { wfInstId: 11, infoTitle: '普通信息', importance: 1, issueDate: '2026-10-01' },
          { wfInstId: 12, infoTitle: '紧急信息', importance: 3, issueDate: '2026-10-02' },
          // 后端 Jackson2Object 全局把 null 的 importance 序列化为 ""：类型层即 number | string，严禁误判为紧急而亮起 HOT
          { wfInstId: 13, infoTitle: '空重要程度信息', importance: '' }
        ]
      },
      {
        bigCate: 2,
        bigCateName: '通知公告',
        infos: [{ wfInstId: 21, infoTitle: '放假通知', importance: 2, issueDate: '2026-10-03' }]
      }
    ]

    it('常规栏目仅展示紧急度 3 的 HOT 角标，空串不误亮', async () => {
      const wrapper = mount(HomeInfoGrid, {
        props: { groups: [groups[0]] },
        global: {
          stubs: {
            'el-card': { template: '<div><slot name="header" /><slot /></div>' },
            'el-button': { template: '<button><slot /></button>' }
          }
        }
      })
      await flushPromises()
      const text = wrapper.text()
      expect(text).toContain('普通信息')
      expect(text).toContain('紧急信息')
      // 仅紧急（importance=3）一条带 HOT 角标
      expect(wrapper.findAll('.badge-hot')).toHaveLength(1)
    })

    it('通知公告栏目渲染且 HOT 判定同样走空串守卫', async () => {
      const wrapper = mount(HomeNoticeCard, {
        props: { groups: [groups[1]] },
        global: {
          stubs: {
            'el-card': { template: '<div><slot name="header" /><slot /></div>' },
            'el-button': { template: '<button><slot /></button>' }
          }
        }
      })
      await flushPromises()
      expect(wrapper.text()).toContain('通知公告')
      expect(wrapper.text()).toContain('放假通知')
      expect(wrapper.findAll('.badge-hot')).toHaveLength(0)
    })

    it('日期显示统一取 MM-DD', () => {
      expect(formatMonthDay('2026-10-13 09:30:00')).toBe('10-13')
    })
  })
})
