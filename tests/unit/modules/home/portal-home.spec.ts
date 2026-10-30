import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  buildSchedulePayload,
  getTimeOrderError,
  isPositiveValue
} from '@/modules/home/composables/schedule'
import { buildFlowDetailUrl } from '@/modules/home/composables/usePortalHome'
import HomeFileCard from '@/modules/home/components/HomeFileCard.vue'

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
      } as never)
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
      } as never)
      expect(url).toBe(
        '/flow/form?type=annual&wfInstId=999&procInstId=888&tacheCode=START&taskId=777&isH=1&userId=12'
      )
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
          files: [{ datumId: 12345, datumName: '施工方案', modifyTime: '2026-10-01' }] as never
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
  })
})
