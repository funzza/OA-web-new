import { describe, it, expect, vi, beforeEach } from 'vitest'
import { reactive } from 'vue'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import HolidayApplyView from '@/modules/flow/holiday/views/HolidayApplyView.vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import type { StaffDetailInfo } from '@/api/staff'
import type { HolidaySaveSubmitPayload } from '@/api/flow/holiday'
import {
  HOLIDAY_IMPORTANCE_OPTIONS,
  buildHolidaySaveSubmitPayload,
  createDefaultHolidayForm,
  normalizeHolidayImportance,
  type HolidayFormData
} from '@/modules/flow/holiday/types'
import {
  formatDisplayHolidayWfTitle,
  resolveHolidayProgress
} from '@/modules/flow/holiday/composables/holidayProgress'
import { normalizeHourValue } from '@/modules/flow/holiday/composables/useHolidayCalc'
import * as holidayApi from '@/api/flow/holiday'
import * as dictApi from '@/api/sys/dict'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as instApi from '@/api/flow/inst'

interface HolidayApplyVm {
  form: HolidayFormData
  attachs: Array<{ fileId: number; fileName: string }>
}

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() })
}))

const applicantUser: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

const leaderUser: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

function setupCommonMocks(detailImportance: number | string = 1) {
  vi.spyOn(dictApi, 'getDictValuesApi').mockResolvedValue([
    { keyValue: '2', valueName: '事假' },
    { keyValue: '3', valueName: '病假' },
    { keyValue: '5', valueName: '年假' }
  ])
  vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
  vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
  vi.spyOn(holidayApi, 'getAnnualVacationResidueApi').mockResolvedValue(5)
  vi.spyOn(holidayApi, 'getAwardVacationResidueApi').mockResolvedValue(2)
  vi.spyOn(holidayApi, 'getWorkVacationResidueApi').mockResolvedValue(3)
  vi.spyOn(holidayApi, 'getExpatriateVacationResidueApi').mockResolvedValue(0)
  vi.spyOn(holidayApi, 'getMonthlyVacationResidueApi').mockResolvedValue(0)
  vi.spyOn(orgApi, 'getOrgInfoApi').mockResolvedValue({ orgId: 10, shortName: '技术部', type: 1 })
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNo: 1,
    pageSize: 10,
    pages: 0
  })
  vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
  const staffDetail: StaffDetailInfo = { staffId: 1001, haveAnnualVacation: 1 }
  vi.spyOn(staffApi, 'getStaffInfoDetailApi').mockResolvedValue(staffDetail)
  vi.spyOn(holidayApi, 'getHolidayInfoApi').mockResolvedValue({
    holiday: {
      wfInstId: 10,
      holidayType: '2',
      holidayTypeName: '事假',
      beginDate: 1746921600000,
      beginHour: '08:30',
      endDate: 1746921600000,
      endHour: '17:00',
      applyDate: 1746921600000,
      applyMan: 101,
      applyManName: '张三',
      orgName: '技术部',
      totalDays: 1,
      tripReason: '处理私事'
    },
    wfBaseMsg: {
      wfInstId: 10,
      wfId: 1,
      wfTitle: '张三_处理私事_事假_1天_请假申请',
      importance: detailImportance
    },
    attachs: []
  })
  vi.spyOn(holidayApi, 'saveHolidayApi').mockResolvedValue(10)
  vi.spyOn(holidayApi, 'submitHolidayApi').mockResolvedValue({ success: true })
  vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
}

describe('W3-03 分片 A：请假申请 P0-1 枚举契约与 P1-2/P1-3 体验升级', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]
    setupCommonMocks(1)
  })

  describe('P0-1：importance 权威契约纯函数校验', () => {
    it('默认选项严格对齐 1=正常 / 2=重要 / 3=紧急，新建默认值为 "1"', () => {
      expect(HOLIDAY_IMPORTANCE_OPTIONS).toEqual([
        { label: '正常', value: '1' },
        { label: '重要', value: '2' },
        { label: '紧急', value: '3' }
      ])
      const form = createDefaultHolidayForm()
      expect(form.importance).toBe('1')
    })

    it('normalizeHolidayImportance 兼容数值型 1/2/3 与空串，非法值 "0" 归一为 "1"', () => {
      expect(normalizeHolidayImportance(1)).toBe('1')
      expect(normalizeHolidayImportance(2)).toBe('2')
      expect(normalizeHolidayImportance(3)).toBe('3')
      expect(normalizeHolidayImportance('2')).toBe('2')
      expect(normalizeHolidayImportance('3')).toBe('3')
      expect(normalizeHolidayImportance('')).toBe('1')
      expect(normalizeHolidayImportance(null)).toBe('1')
      expect(normalizeHolidayImportance(undefined)).toBe('1')
      expect(normalizeHolidayImportance('0')).toBe('1')
      expect(normalizeHolidayImportance(0)).toBe('1')
    })

    it('buildHolidaySaveSubmitPayload 绝不提交非法值 "0"，且保持旧前端 wfTitle 拼接协议', () => {
      const form = createDefaultHolidayForm()
      form.importance = ''
      const payload = buildHolidaySaveSubmitPayload({
        form,
        defaultWfTitle: '张三___天_请假申请',
        attachs: [],
        normalizeHourValue
      })
      expect(payload.wfBaseMsg.importance).toBe('1')
      expect(payload.wfBaseMsg.wfTitle).toBe('张三___天_请假申请')

      form.importance = '3'
      const urgentPayload = buildHolidaySaveSubmitPayload({
        form,
        defaultWfTitle: '张三_家事_事假_1.00天_请假申请',
        attachs: [],
        normalizeHourValue
      })
      expect(urgentPayload.wfBaseMsg.importance).toBe('3')
    })
  })

  describe('P1-2 & P2-3：填写进度、分态提示与展示标题收敛纯函数', () => {
    it('展示标题收敛空段 __，完整填写时与提交标题一致', () => {
      expect(formatDisplayHolidayWfTitle({ applyManName: '张三' })).toBe('张三_请假申请')
      expect(
        formatDisplayHolidayWfTitle({
          applyManName: '张三',
          tripReason: '家事',
          holidayTypeName: '事假',
          totalDays: '1.00'
        })
      ).toBe('张三_家事_事假_1.00天_请假申请')
    })

    it('编辑态支持外派人员 isExpatriate=0 与必传附件类型动态切换 sectionStatus / saveHint', () => {
      const form = createDefaultHolidayForm()
      const initSnap = resolveHolidayProgress({
        form,
        attachCount: 0,
        state: { isFormEdit: true, isOprate: false, isH: false }
      })
      expect(initSnap.sectionStatus).toEqual({
        'section-base': 'done',
        'section-holiday': 'todo',
        'section-attach': 'optional'
      })
      expect(initSnap.holidayPendingCount).toBe(5)
      expect(initSnap.saveHint).toContain('还差 5 项必填')

      form.holidayType = '3' // 病假（必传附件）
      form.beginDate = '2026-05-11'
      form.beginHour = '08:30时'
      form.endDate = '2026-05-11'
      form.endHour = '17:00时'
      form.isExpatriate = 0 // 外派人员数值 0 必须判定为已填
      form.totalDays = '1.00'
      form.tripReason = '感冒就医'

      const missingAttachSnap = resolveHolidayProgress({
        form,
        attachCount: 0,
        state: { isFormEdit: true, isOprate: false, isH: false }
      })
      expect(missingAttachSnap.sectionStatus['section-holiday']).toBe('done')
      expect(missingAttachSnap.sectionStatus['section-attach']).toBe('todo')
      expect(missingAttachSnap.attachSectionStatusText).toBe('待传附件')
      expect(missingAttachSnap.saveHint).toBe('还差 1 项必填：证明附件')

      const doneSnap = resolveHolidayProgress({
        form,
        attachCount: 1,
        state: { isFormEdit: true, isOprate: false, isH: false }
      })
      expect(doneSnap.sectionStatus['section-attach']).toBe('done')
      expect(doneSnap.attachSectionStatusText).toBe('已完成')
      expect(doneSnap.saveHint).toBe('必填信息已完整，可保存或提交申请。')
    })

    it('审批办理态、已归档态与只读查阅态分别输出准确分态 saveHint', () => {
      const form: HolidayFormData = {
        ...createDefaultHolidayForm(),
        holidayType: '2',
        beginDate: '2026-05-11',
        beginHour: '08:30时',
        endDate: '2026-05-11',
        endHour: '17:00时',
        totalDays: '1.00',
        tripReason: '私事'
      }
      const operateSnap = resolveHolidayProgress({
        form,
        attachCount: 0,
        state: { isFormEdit: false, isOprate: true, isH: false }
      })
      expect(operateSnap.sectionStatus['section-holiday']).toBe('done')
      expect(operateSnap.saveHint).toBe('当前为审批办理态，可填写处理意见后办理或回退。')

      const archivedSnap = resolveHolidayProgress({
        form,
        attachCount: 0,
        state: { isFormEdit: false, isOprate: false, isH: true }
      })
      expect(archivedSnap.saveHint).toBe('当前为已归档只读查阅态，仅支持流转查阅与打印。')

      const readonlySnap = resolveHolidayProgress({
        form,
        attachCount: 0,
        state: { isFormEdit: false, isOprate: false, isH: false }
      })
      expect(readonlySnap.saveHint).toBe('当前为只读查阅态，仅支持流转查阅与打印。')
    })
  })

  describe('HolidayApplyView 组件全链路验证', () => {
    it('新建态默认显示「正常」、提交值严格为 "1"（绝不提交 "0"），并接入 sectionStatus 与动态 saveHint', async () => {
      useAuthStore().userInfo = applicantUser
      const wrapper = mount(HolidayApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as HolidayApplyVm
      expect(vm.form.importance).toBe('1')
      expect(wrapper.text()).toContain('正常')
      expect(wrapper.text()).not.toContain('普通')

      // 展示层 placeholder 已收敛连续下划线
      const titleInput = wrapper.findAll('.field-wide')[0].find('input.el-input__inner')
      expect(titleInput.attributes('placeholder')).toBe('张三_请假申请')

      // FlowShell 接入 sectionStatus 与动态 saveHint
      const shell = wrapper.findComponent(FlowShell)
      expect(shell.props('sectionStatus')).toEqual({
        'section-base': 'done',
        'section-holiday': 'todo',
        'section-attach': 'optional'
      })
      expect(shell.props('saveHint')).toContain('还差 5 项必填')

      // 补全必填项后，saveHint 切为完整可提交文案，保存载荷中 importance 严格为 '1' 且 wfTitle 保持旧协议
      vm.form.holidayType = '2'
      vm.form.holidayTypeName = '事假'
      vm.form.beginDate = '2026-05-11'
      vm.form.beginHour = '08:30时'
      vm.form.endDate = '2026-05-11'
      vm.form.endHour = '17:00时'
      vm.form.isExpatriate = 1
      vm.form.totalDays = '1.00'
      vm.form.tripReason = '处理私事'
      await flushPromises()

      expect(shell.props('saveHint')).toBe('必填信息已完整，可保存或提交申请。')

      const saveBtn = wrapper.findAll('button').find((b) => b.text().includes('保存'))
      await saveBtn!.trigger('click')
      await flushPromises()

      const payload = vi.mocked(holidayApi.saveHolidayApi).mock
        .calls[0][0] as HolidaySaveSubmitPayload
      expect(payload.wfBaseMsg.importance).toBe('1')
      expect(['1', '2', '3']).toContain(payload.wfBaseMsg.importance)
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_处理私事_事假_1.00天_请假申请')
    })

    it('审批办理态兼容数值型 importance=2 回显「重要」，且底部展示办理态文案', async () => {
      setupCommonMocks(2)
      useAuthStore().userInfo = leaderUser
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mount(HolidayApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as HolidayApplyVm
      expect(vm.form.importance).toBe('2')
      expect(wrapper.text()).toContain('重要')
      expect(wrapper.findComponent(FlowShell).props('saveHint')).toBe(
        '当前为审批办理态，可填写处理意见后办理或回退。'
      )
    })

    it('已归档态兼容数值型 importance=3 回显「紧急」，且底部展示归档只读文案', async () => {
      setupCommonMocks(3)
      useAuthStore().userInfo = applicantUser
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'

      const wrapper = mount(HolidayApplyView, { global: { plugins: [ElementPlus] } })
      await flushPromises()

      const vm = wrapper.vm as unknown as HolidayApplyVm
      expect(vm.form.importance).toBe('3')
      expect(wrapper.text()).toContain('紧急')
      expect(wrapper.findComponent(FlowShell).props('saveHint')).toBe(
        '当前为已归档只读查阅态，仅支持流转查阅与打印。'
      )
    })
  })
})
