import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox, type MessageBoxData } from 'element-plus'
import AttendanceUnusualView from '@/modules/flow/hr-attendance/views/AttendanceUnusualView.vue'
import WorkOvertimeView from '@/modules/flow/hr-attendance/views/WorkOvertimeView.vue'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import * as hrAttendanceApi from '@/api/flow/hr-attendance'
import * as holidayApi from '@/api/flow/holiday'
import * as instApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'
import * as modApi from '@/api/flow/mod'
import {
  buildUnusualDefaultWfTitle,
  checkUnusualApplyDeadline,
  validateUnusualFormFields,
  buildAttenSaveSubmitPayload,
  formatClockDateDisplay,
  deriveClockTypeName,
  type AttendanceUnusualFormData
} from '@/modules/flow/hr-attendance/composables/useAttendanceUnusualForm'
import {
  buildOvertimeDefaultWfTitle,
  deriveIsHolidayName,
  calcOvertimeWorkHours,
  resolveOvertimeTimeChange,
  validateOvertimeFormFields,
  buildOvertimeSaveSubmitPayload,
  formatOvertimeTimeDisplay,
  type WorkOvertimeFormData
} from '@/modules/flow/hr-attendance/composables/useWorkOvertimeForm'

/** 固定日期口径（与 shared.spec.ts 一致）：2026-11-16 为周一，11-14/15 为周末 */
function msOf(y: number, m: number, d: number, h = 0, mi = 0): number {
  return new Date(y, m - 1, d, h, mi, 0, 0).getTime()
}

interface UnusualVm {
  form: AttendanceUnusualFormData
  attachs: Array<{ fileId: number | string; fileName: string }>
  actionController: { selDealManVisible: { value: boolean } }
  switchType: number
}

interface OvertimeVm {
  form: WorkOvertimeFormData
  actionController: { selDealManVisible: { value: boolean } }
  switchType: number
}

const routeQuery: Record<string, string> = {}
const routerBackMock = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: routeQuery }),
  useRouter: () => ({ back: routerBackMock, push: vi.fn(), replace: vi.fn() })
}))

const APPLICANT: UserInfo = {
  userId: 101,
  userName: '张三',
  loginCode: 'zhangsan',
  orgId: 10,
  orgName: '技术部',
  staffId: 1001,
  userType: 3
}

const LEADER: UserInfo = {
  userId: 202,
  userName: '李领导',
  loginCode: 'lilingdao',
  orgId: 10,
  orgName: '技术部',
  staffId: 2002,
  userType: 3
}

/** 构造考勤异常申诉表单数据（字段顺序对齐旧 data :168-229） */
function makeUnusualForm(overrides: Partial<AttendanceUnusualFormData> = {}) {
  return {
    wfTitle: '',
    importance: '1',
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2026-11-16',
    orgName: '技术部',
    clockDate: '',
    clockType: '',
    clockTypeName: '',
    clockReason: '',
    wfInstId: null,
    wfId: null,
    nextStaffId: null,
    ...overrides
  } as AttendanceUnusualFormData
}

/** 构造加班申请表单数据（字段顺序对齐旧 data :161-229） */
function makeOvertimeForm(overrides: Partial<WorkOvertimeFormData> = {}) {
  return {
    wfTitle: '',
    importance: '1',
    applyMan: 101,
    applyManName: '张三',
    applyDate: '2026-11-16',
    orgName: '技术部',
    isHoliday: '0',
    isHolidayName: '否',
    beginTime: '',
    endTime: '',
    workHours: '',
    workReason: '',
    wfInstId: null,
    wfId: null,
    nextStaffId: null,
    ...overrides
  } as WorkOvertimeFormData
}

/** 以指定登录用户挂载考勤异常申诉视图 */
function mountUnusual(user: UserInfo = APPLICANT): VueWrapper {
  const authStore = useAuthStore()
  authStore.userInfo = user
  return mount(AttendanceUnusualView, { global: { plugins: [ElementPlus] } })
}

/** 以指定登录用户挂载加班申请视图 */
function mountOvertime(user: UserInfo = APPLICANT): VueWrapper {
  const authStore = useAuthStore()
  authStore.userInfo = user
  return mount(WorkOvertimeView, { global: { plugins: [ElementPlus] } })
}

/** 按按钮文案查找底部动作栏按钮 */
function findBtn(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((b) => b.text().includes(text))
}

describe('考勤异常申诉 + 加班申请迁移（T-0047 Subagent A）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    for (const k of Object.keys(routeQuery)) delete routeQuery[k]

    // 节假日 / 补班日（共享层只读复用 @/api/flow/holiday）
    vi.spyOn(holidayApi, 'getThisYearFestivalsApi').mockResolvedValue([])
    vi.spyOn(holidayApi, 'getThisYearWeekendWorkDaysApi').mockResolvedValue([])
    // 流程框架公共弹窗与日志依赖
    vi.spyOn(instApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(instApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(instApi, 'listProjectProcApi').mockResolvedValue([])
    vi.spyOn(instApi, 'getProcInstDetailApi').mockResolvedValue({
      wfInstId: 10,
      procInstId: 50
    } as never)
    vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(false)
    vi.spyOn(instApi, 'finishTaskApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'cancelProcessApi').mockResolvedValue({ success: true })
    vi.spyOn(instApi, 'recallProcessApi').mockResolvedValue({ success: true })
    // 选人弹窗机构树与员工分页
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    // 流程图模板弹窗
    vi.spyOn(modApi, 'getProcModDetailApi').mockResolvedValue({} as never)
    vi.spyOn(modApi, 'getProcModDetailByWfIdApi').mockResolvedValue({} as never)
    // 本分片接口（/busi/atten 与 /busi/overtime），字段对齐后端 StmAttenAllegeExtend / Overtime
    vi.spyOn(hrAttendanceApi, 'getAttenInfoApi').mockResolvedValue({
      attenAllege: {
        wfInstId: 10,
        clockDate: msOf(2026, 11, 10),
        clockType: '1',
        clockTypeName: '上班卡',
        clockReason: '忘记打卡',
        applyDate: msOf(2026, 11, 16),
        applyMan: 101,
        applyManName: '张三',
        orgName: '技术部'
      },
      wfBaseMsg: {
        wfInstId: 10,
        wfId: 1,
        wfTitle: '张三_忘记打卡_考勤异常情况说明表',
        importance: '1',
        nextStaffId: null
      },
      attachs: [{ fileId: 1, fileName: '监控.png' }]
    } as never)
    vi.spyOn(hrAttendanceApi, 'saveAttenApi').mockResolvedValue(10)
    vi.spyOn(hrAttendanceApi, 'submitAttenApi').mockResolvedValue({ success: true })
    vi.spyOn(hrAttendanceApi, 'getOvertimeInfoApi').mockResolvedValue({
      overtime: {
        wfInstId: 20,
        beginTime: msOf(2026, 11, 16, 18, 0),
        endTime: msOf(2026, 11, 16, 21, 30),
        workHours: '3.50',
        isHoliday: 1,
        workReason: '项目上线',
        applyDate: msOf(2026, 11, 16),
        applyMan: 101
      },
      wfBaseMsg: {
        wfInstId: 20,
        wfId: 2,
        wfTitle: '张三_项目上线_加班申请',
        importance: '1',
        nextStaffId: null
      }
    } as never)
    vi.spyOn(hrAttendanceApi, 'saveOvertimeApi').mockResolvedValue(20)
    vi.spyOn(hrAttendanceApi, 'submitOvertimeApi').mockResolvedValue({ success: true })
  })

  /* ---------------- 纯函数：考勤异常申诉 ---------------- */

  describe('纯函数：考勤异常申诉', () => {
    it('buildUnusualDefaultWfTitle 生成 applyManName_clockReason_考勤异常情况说明表', () => {
      expect(buildUnusualDefaultWfTitle('张三', '忘记打卡')).toBe(
        '张三_忘记打卡_考勤异常情况说明表'
      )
      expect(buildUnusualDefaultWfTitle('张三', '')).toBe('张三__考勤异常情况说明表')
    })

    it('checkUnusualApplyDeadline：clockDate 为空提示“请选择未打卡时间！”', () => {
      const res = checkUnusualApplyDeadline({ applyDate: '2026-11-16', clockDate: '' })
      expect(res.valid).toBe(false)
      expect(res.message).toBe('请选择未打卡时间！')
    })

    it('checkUnusualApplyDeadline：超过上月考勤截止时限且未打卡日期非本月被拦截', () => {
      // 2026-11 第 2 个工作日为 11-03（11-01 周日），applyDate 11-16 已过截止日
      const res = checkUnusualApplyDeadline({
        applyDate: '2026-11-16',
        clockDate: new Date(2026, 9, 20)
      })
      expect(res.valid).toBe(false)
      expect(res.message).toBe('已过考勤异常申请时限！')
    })

    it('checkUnusualApplyDeadline：截止日前补申请但未打卡日期早于上月 1 日被拦截', () => {
      const res = checkUnusualApplyDeadline({
        applyDate: '2026-11-02',
        clockDate: new Date(2026, 8, 20)
      })
      expect(res.valid).toBe(false)
      expect(res.message).toBe('已过考勤异常申请时限！')
    })

    it('checkUnusualApplyDeadline：补上月考勤与本月申诉均放行', () => {
      expect(
        checkUnusualApplyDeadline({
          applyDate: '2026-11-02',
          clockDate: new Date(2026, 9, 15)
        }).valid
      ).toBe(true)
      expect(
        checkUnusualApplyDeadline({
          applyDate: '2026-11-16',
          clockDate: new Date(2026, 10, 10)
        }).valid
      ).toBe(true)
    })

    it('checkUnusualApplyDeadline：法定节假日使第 2 个工作日后移', () => {
      // 11-02 为节假日不计数：11-03 计 1、11-04 计 2 → 截止日 11-04
      const res = checkUnusualApplyDeadline({
        applyDate: '2026-11-05',
        clockDate: new Date(2026, 9, 20),
        holidays: ['2026-11-02']
      })
      expect(res.valid).toBe(false)
      expect(res.message).toBe('已过考勤异常申请时限！')
    })

    it('validateUnusualFormFields 按旧 data 顺序校验 clockDate → clockType', () => {
      expect(validateUnusualFormFields(makeUnusualForm()).message).toBe('未打卡日期不能为空')
      expect(validateUnusualFormFields(makeUnusualForm({ clockDate: '2026-11-10' })).message).toBe(
        '未打卡类别不能为空'
      )
      expect(
        validateUnusualFormFields(makeUnusualForm({ clockDate: '2026-11-10', clockType: '1' }))
          .valid
      ).toBe(true)
    })

    it('buildAttenSaveSubmitPayload 还原旧 getDataAndReg 载荷结构', () => {
      const payload = buildAttenSaveSubmitPayload({
        form: makeUnusualForm({
          wfInstId: 10,
          wfId: 1,
          clockDate: new Date(2026, 10, 10),
          clockType: '1',
          clockReason: '忘记打卡',
          applyDate: '2026-11-16'
        }),
        attachs: [{ fileId: 1, fileName: '监控.png' }],
        defaultWfTitle: '张三_忘记打卡_考勤异常情况说明表',
        nextStaffId: '99'
      })
      expect(payload.attenAllege).toEqual({
        wfInstId: 10,
        clockDate: msOf(2026, 11, 10),
        clockType: '1',
        clockReason: '忘记打卡',
        applyDate: msOf(2026, 11, 16)
      })
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_忘记打卡_考勤异常情况说明表')
      expect(payload.wfBaseMsg.importance).toBe('1')
      expect(payload.wfBaseMsg.nextStaffId).toBe('99')
      expect(payload.attachs).toHaveLength(1)
    })

    it('formatClockDateDisplay 与 deriveClockTypeName 只读展示', () => {
      expect(formatClockDateDisplay(new Date(2026, 10, 10))).toBe('2026-11-10')
      expect(formatClockDateDisplay('2026-11-10')).toBe('2026-11-10')
      expect(formatClockDateDisplay('')).toBe('—')
      expect(deriveClockTypeName('1')).toBe('上班卡')
      expect(deriveClockTypeName('2')).toBe('下班卡')
      expect(deriveClockTypeName('')).toBe('')
    })
  })

  /* ---------------- 纯函数：加班申请 ---------------- */

  describe('纯函数：加班申请', () => {
    it('buildOvertimeDefaultWfTitle 生成 applyManName_workReason_加班申请', () => {
      expect(buildOvertimeDefaultWfTitle('张三', '项目上线')).toBe('张三_项目上线_加班申请')
    })

    it('deriveIsHolidayName 按旧逻辑派生（1→是，否则否）', () => {
      expect(deriveIsHolidayName('1')).toBe('是')
      expect(deriveIsHolidayName(1)).toBe('是')
      expect(deriveIsHolidayName('0')).toBe('否')
      expect(deriveIsHolidayName(0)).toBe('否')
      expect(deriveIsHolidayName('')).toBe('')
    })

    it('calcOvertimeWorkHours 按 (endTime-beginTime)/3600000 保留 2 位小数', () => {
      expect(
        calcOvertimeWorkHours(new Date(2026, 10, 16, 18, 0), new Date(2026, 10, 16, 21, 30))
      ).toBe('3.50')
      expect(calcOvertimeWorkHours(msOf(2026, 11, 16, 18, 0), msOf(2026, 11, 16, 20, 0))).toBe(
        '2.00'
      )
    })

    it('resolveOvertimeTimeChange：开始大于结束提示并清空开始时间与加班时长', () => {
      const res = resolveOvertimeTimeChange({
        changed: 'beginTime',
        beginTime: new Date(2026, 10, 16, 21, 30),
        endTime: new Date(2026, 10, 16, 18, 0),
        hasWfInstId: false
      })
      expect(res.message).toBe('开始时间不能大于结束时间！')
      expect(res.clearFields).toEqual(['beginTime', 'workHours'])
      expect(res.workHours).toBeUndefined()
    })

    it('resolveOvertimeTimeChange：结束小于开始提示并清空结束时间与加班时长', () => {
      const res = resolveOvertimeTimeChange({
        changed: 'endTime',
        beginTime: new Date(2026, 10, 16, 18, 0),
        endTime: new Date(2026, 10, 16, 8, 0),
        hasWfInstId: false
      })
      expect(res.message).toBe('结束时间不能小于开始时间！')
      expect(res.clearFields).toEqual(['endTime', 'workHours'])
    })

    it('resolveOvertimeTimeChange：对端时间未选时不联动，仅新建态自动计算', () => {
      expect(
        resolveOvertimeTimeChange({
          changed: 'beginTime',
          beginTime: new Date(2026, 10, 16, 18, 0),
          endTime: '',
          hasWfInstId: false
        }).clearFields
      ).toEqual([])
      expect(
        resolveOvertimeTimeChange({
          changed: 'endTime',
          beginTime: new Date(2026, 10, 16, 18, 0),
          endTime: new Date(2026, 10, 16, 21, 30),
          hasWfInstId: false
        }).workHours
      ).toBe('3.50')
      // 旧 :308 / :324：有 wfInstId（编辑已有流程）时不自动重算
      expect(
        resolveOvertimeTimeChange({
          changed: 'endTime',
          beginTime: new Date(2026, 10, 16, 18, 0),
          endTime: new Date(2026, 10, 16, 21, 30),
          hasWfInstId: true
        }).workHours
      ).toBeUndefined()
    })

    it('D17.1 防错显：任一端为空或非法日期时返回空串，杜绝 NaN', () => {
      expect(calcOvertimeWorkHours('', new Date(2026, 10, 16, 21, 30))).toBe('')
      expect(calcOvertimeWorkHours(new Date(2026, 10, 16, 18, 0), '')).toBe('')
      expect(calcOvertimeWorkHours('not-a-date', new Date(2026, 10, 16, 21, 30))).toBe('')
      expect(
        resolveOvertimeTimeChange({
          changed: 'endTime',
          beginTime: new Date(2026, 10, 16, 18, 0),
          endTime: '',
          hasWfInstId: false
        }).workHours
      ).toBe('')
      expect(
        resolveOvertimeTimeChange({
          changed: 'beginTime',
          beginTime: 'invalid-date',
          endTime: new Date(2026, 10, 16, 21, 30),
          hasWfInstId: false
        }).workHours
      ).toBe('')
    })

    it('validateOvertimeFormFields 按旧 data 顺序校验 5 个必填项', () => {
      expect(validateOvertimeFormFields(makeOvertimeForm()).message).toBe('请填写加班总小时数')
      expect(validateOvertimeFormFields(makeOvertimeForm({ workHours: '3.50' })).message).toBe(
        '加班事由不能为空'
      )
      expect(
        validateOvertimeFormFields(makeOvertimeForm({ workHours: '3.50', workReason: '项目上线' }))
          .message
      ).toBe('请选择休假开始时间')
      expect(
        validateOvertimeFormFields(
          makeOvertimeForm({
            workHours: '3.50',
            workReason: '项目上线',
            beginTime: msOf(2026, 11, 16, 18, 0)
          })
        ).message
      ).toBe('请选择休假结束时间')
      expect(
        validateOvertimeFormFields(
          makeOvertimeForm({
            workHours: '3.50',
            workReason: '项目上线',
            beginTime: msOf(2026, 11, 16, 18, 0),
            endTime: msOf(2026, 11, 16, 21, 30)
          })
        ).valid
      ).toBe(true)
    })

    it('buildOvertimeSaveSubmitPayload 还原旧 getUploadData 载荷结构（无附件）', () => {
      const payload = buildOvertimeSaveSubmitPayload({
        form: makeOvertimeForm({
          wfInstId: 20,
          wfId: 2,
          isHoliday: '1',
          isHolidayName: '是',
          beginTime: new Date(2026, 10, 16, 18, 0),
          endTime: new Date(2026, 10, 16, 21, 30),
          workHours: '3.50',
          workReason: '项目上线'
        }),
        defaultWfTitle: '张三_项目上线_加班申请',
        nextStaffId: '99'
      })
      expect(payload.overtime).toEqual({
        wfInstId: 20,
        beginTime: msOf(2026, 11, 16, 18, 0),
        endTime: msOf(2026, 11, 16, 21, 30),
        workHours: '3.50',
        isHoliday: '1',
        workReason: '项目上线',
        applyDate: msOf(2026, 11, 16),
        applyMan: 101
      })
      expect(payload.wfBaseMsg.wfTitle).toBe('张三_项目上线_加班申请')
      expect(payload.wfBaseMsg.nextStaffId).toBe('99')
      // 旧载荷无 attachs 键
      expect('attachs' in payload).toBe(false)
    })

    it('formatOvertimeTimeDisplay 输出 yyyy-MM-dd hh:mm', () => {
      expect(formatOvertimeTimeDisplay(new Date(2026, 10, 16, 18, 30))).toBe('2026-11-16 18:30')
      expect(formatOvertimeTimeDisplay(msOf(2026, 11, 16, 18, 30))).toBe('2026-11-16 18:30')
      expect(formatOvertimeTimeDisplay('2026-11-16 18:30:00')).toBe('2026-11-16 18:30')
      expect(formatOvertimeTimeDisplay('')).toBe('—')
    })
  })

  /* ---------------- 视图：考勤异常申诉 ---------------- */

  describe('视图：考勤异常申诉 (AttendanceUnusualView.vue)', () => {
    beforeEach(() => {
      // 固定“现在”为 2026-11-16 10:00（周一），保证新建态默认申请日期（当天）断言确定性，
      // 消除跨零点/跨月日期漂移（对齐 travel-out.spec.ts 标准做法；仅伪造 Date，
      // setTimeout 保持真实，避免 flushPromises 微任务等待死锁）
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 10, 16, 10, 0, 0))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('新建态：填写中徽标、保存/提交按钮、拉取节假日与补班日', async () => {
      const wrapper = mountUnusual()
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')
      expect(actionText).not.toContain('回退')

      const vm = wrapper.vm as unknown as UnusualVm
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.orgName).toBe('技术部')
      expect(vm.form.applyDate).toBe('2026-11-16')
      expect(vm.form.importance).toBe('1')
      expect(holidayApi.getThisYearFestivalsApi).toHaveBeenCalled()
      expect(holidayApi.getThisYearWeekendWorkDaysApi).toHaveBeenCalled()
    })

    it('编辑态回填：逐字段覆盖、clockDate 为 Date 对象、applyDate 格式化', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'wfApply'

      const wrapper = mountUnusual()
      await flushPromises()

      const vm = wrapper.vm as unknown as UnusualVm
      expect(hrAttendanceApi.getAttenInfoApi).toHaveBeenCalledWith('10')
      expect(vm.form.applyManName).toBe('张三')
      expect(vm.form.clockType).toBe('1')
      expect(vm.form.clockReason).toBe('忘记打卡')
      expect(vm.form.applyDate).toBe('2026-11-16')
      expect(vm.form.clockDate).toBeInstanceOf(Date)
      expect(vm.attachs).toHaveLength(1)
      expect(wrapper.find('.status-badge').text()).toBe('填写中')
    })

    it('归档态回填：clockDate 回填为 yyyy-MM-dd 字符串，隐藏编辑按钮', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.isH = '1'

      const wrapper = mountUnusual()
      await flushPromises()

      const vm = wrapper.vm as unknown as UnusualVm
      expect(vm.form.clockDate).toBe('2026-11-10')
      expect(wrapper.find('.status-badge').text()).toBe('已归档')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).not.toContain('保存')
      expect(actionText).not.toContain('回退')
    })

    it('保存仅做字段校验：空表单被拦截，补齐后调用 saveAttenApi', async () => {
      const wrapper = mountUnusual()
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const saveBtn = findBtn(wrapper, '保存')
      expect(saveBtn).toBeDefined()

      await saveBtn!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalled()
      expect(hrAttendanceApi.saveAttenApi).not.toHaveBeenCalled()

      const vm = wrapper.vm as unknown as UnusualVm
      vm.form.clockDate = '2026-11-10'
      vm.form.clockType = '1'
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(hrAttendanceApi.saveAttenApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(hrAttendanceApi.saveAttenApi).mock.calls[0][0]
      expect(payload.attenAllege.clockDate).toBe(msOf(2026, 11, 10))
      expect(payload.wfBaseMsg.wfTitle).toBe('张三__考勤异常情况说明表')
    })

    it('提交序：时限校验 → 字段校验 → 附件必填，最后才 submit', async () => {
      const wrapper = mountUnusual()
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const errorSpy = vi.spyOn(ElMessage, 'error')
      const submitBtn = findBtn(wrapper, '提交申请')
      expect(submitBtn).toBeDefined()

      // ① clockDate 为空 → 时限校验先拦截
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(warningSpy).toHaveBeenCalledWith('请选择未打卡时间！')
      expect(hrAttendanceApi.submitAttenApi).not.toHaveBeenCalled()

      const vm = wrapper.vm as unknown as UnusualVm
      vm.form.clockDate = '2026-11-10'
      vm.form.clockType = '1'

      // ② 字段齐全但无附件 → doSubmit 附件必填拦截（旧 :499-502）
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(errorSpy).toHaveBeenCalledWith('请上传相应工作时间、地点监控图片')
      expect(hrAttendanceApi.submitAttenApi).not.toHaveBeenCalled()

      // ③ 上传附件后提交成功
      vm.attachs.push({ fileId: 1, fileName: '监控.png' })
      await submitBtn!.trigger('click')
      await flushPromises()
      expect(hrAttendanceApi.submitAttenApi).toHaveBeenCalledTimes(1)
    })

    it('提交需人工选人时调起 SelDealManDialog', async () => {
      vi.spyOn(instApi, 'checkManTaskApi').mockResolvedValue(true)

      const wrapper = mountUnusual()
      await flushPromises()

      const vm = wrapper.vm as unknown as UnusualVm
      vm.form.clockDate = '2026-11-10'
      vm.form.clockType = '1'
      vm.attachs.push({ fileId: 1, fileName: '监控.png' })

      const submitBtn = findBtn(wrapper, '提交申请')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(instApi.checkManTaskApi).toHaveBeenCalled()
      expect(vm.actionController.selDealManVisible.value).toBe(true)
      expect(hrAttendanceApi.submitAttenApi).not.toHaveBeenCalled()
    })

    it('审批办理态：待办理徽标、回退与调度提交按钮、意见框展示', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mountUnusual(LEADER)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
      expect(wrapper.find('#section-opinion').exists()).toBe(true)
    })

    it('可撤回态：触发撤回确认并调用 recallProcessApi', async () => {
      routeQuery.wfInstId = '10'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.taskId = '99'

      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as unknown as MessageBoxData)

      const wrapper = mountUnusual()
      await flushPromises()

      const recallBtn = findBtn(wrapper, '撤回')
      expect(recallBtn).toBeDefined()
      await recallBtn!.trigger('click')
      await flushPromises()

      expect(ElMessageBox.confirm).toHaveBeenCalled()
      expect(instApi.recallProcessApi).toHaveBeenCalledWith({ taskId: '99' })
    })

    it('三页签切换同步更新 switchType', async () => {
      const wrapper = mountUnusual()
      await flushPromises()

      const tabButtons = wrapper.findAll('.form-tabbar button')
      expect(tabButtons.length).toBe(3)
      await tabButtons[1].trigger('click')
      expect((wrapper.vm as unknown as UnusualVm).switchType).toBe(2)
      await tabButtons[2].trigger('click')
      expect((wrapper.vm as unknown as UnusualVm).switchType).toBe(3)
    })
  })

  /* ---------------- 视图：加班申请 ---------------- */

  describe('视图：加班申请 (WorkOvertimeView.vue)', () => {
    beforeEach(() => {
      // 固定“现在”为 2026-11-16 10:00（周一），保证新建态默认申请日期（当天）断言确定性，
      // 消除跨零点/跨月日期漂移（对齐 travel-out.spec.ts 标准做法；仅伪造 Date，
      // setTimeout 保持真实，避免 flushPromises 微任务等待死锁）
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 10, 16, 10, 0, 0))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('新建态：填写中徽标、保存/提交按钮、无附件区域', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('填写中')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('保存')
      expect(actionText).toContain('提交申请')
      // 旧 WorkOvertime.vue 无附件区域
      expect(wrapper.text()).not.toContain('附件区域')

      const vm = wrapper.vm as unknown as OvertimeVm
      expect(vm.form.isHoliday).toBe('0')
      expect(vm.form.importance).toBe('1')
      expect(vm.form.applyDate).toBe('2026-11-16')
    })

    it('workHours 自动计算：仅新建态按起止时间差重算', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const vm = wrapper.vm as unknown as OvertimeVm
      vm.form.beginTime = new Date(2026, 10, 16, 18, 0)
      vm.form.endTime = new Date(2026, 10, 16, 21, 30)
      await flushPromises()

      expect(vm.form.workHours).toBe('3.50')
    })

    it('workHours 联动：结束小于开始提示并清空结束时间与加班时长，不产生 NaN', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const vm = wrapper.vm as unknown as OvertimeVm
      // 旧 watch 为异步触发：先选开始时间（对端未选，不联动），再选早于开始的结束时间
      vm.form.beginTime = new Date(2026, 10, 16, 18, 0)
      await flushPromises()
      vm.form.endTime = new Date(2026, 10, 16, 8, 0)
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('结束时间不能小于开始时间！')
      expect(vm.form.endTime).toBe('')
      // D17.1 防错显：清空结束时间触发 watch 重入时，workHours 保持空串而非 'NaN'
      expect(vm.form.workHours).toBe('')
    })

    it('workHours 联动：开始大于结束提示并清空开始时间与加班时长，不产生 NaN', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const vm = wrapper.vm as unknown as OvertimeVm
      // 先选结束时间，再选晚于结束的开始时间
      vm.form.endTime = new Date(2026, 10, 16, 18, 0)
      await flushPromises()
      vm.form.beginTime = new Date(2026, 10, 16, 21, 30)
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('开始时间不能大于结束时间！')
      expect(vm.form.beginTime).toBe('')
      // D17.1 防错显：清空开始时间触发 watch 重入时，workHours 保持空串而非 'NaN'
      expect(vm.form.workHours).toBe('')
    })

    it('workHours 联动：计算成功后手动清空结束时间，workHours 安全归空不产生 NaN', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const vm = wrapper.vm as unknown as OvertimeVm
      vm.form.beginTime = new Date(2026, 10, 16, 18, 0)
      vm.form.endTime = new Date(2026, 10, 16, 21, 30)
      await flushPromises()
      expect(vm.form.workHours).toBe('3.50')

      vm.form.endTime = ''
      await flushPromises()
      expect(vm.form.workHours).toBe('')
    })

    it('编辑态回填：beginTime/endTime 为 Date 对象、isHolidayName 派生、applyDate 格式化', async () => {
      routeQuery.wfInstId = '20'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'wfApply'

      const wrapper = mountOvertime()
      await flushPromises()

      const vm = wrapper.vm as unknown as OvertimeVm
      expect(hrAttendanceApi.getOvertimeInfoApi).toHaveBeenCalledWith('20')
      expect(vm.form.isHolidayName).toBe('是')
      expect(vm.form.beginTime).toBeInstanceOf(Date)
      expect(vm.form.endTime).toBeInstanceOf(Date)
      expect(vm.form.applyDate).toBe('2026-11-16')
      expect(vm.form.workHours).toBe('3.50')
    })

    it('只读态回填：beginTime/endTime 回填为 yyyy-MM-dd hh:mm 字符串', async () => {
      routeQuery.wfInstId = '20'
      routeQuery.isH = '1'

      const wrapper = mountOvertime()
      await flushPromises()

      const vm = wrapper.vm as unknown as OvertimeVm
      expect(vm.form.beginTime).toBe('2026-11-16 18:00')
      expect(vm.form.endTime).toBe('2026-11-16 21:30')
      expect(wrapper.find('.status-badge').text()).toBe('已归档')
    })

    it('保存不执行字段校验（旧 :455-464 校验被注释），空表单也可保存', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const saveBtn = findBtn(wrapper, '保存')
      await saveBtn!.trigger('click')
      await flushPromises()

      expect(hrAttendanceApi.saveOvertimeApi).toHaveBeenCalledTimes(1)
    })

    it('提交才做字段校验：空表单被拦截，补齐后调用 submitOvertimeApi', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const warningSpy = vi.spyOn(ElMessage, 'warning')
      const submitBtn = findBtn(wrapper, '提交申请')
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(warningSpy).toHaveBeenCalledWith('请填写加班总小时数')
      expect(hrAttendanceApi.submitOvertimeApi).not.toHaveBeenCalled()

      const vm = wrapper.vm as unknown as OvertimeVm
      vm.form.workHours = '3.50'
      vm.form.workReason = '项目上线'
      vm.form.beginTime = new Date(2026, 10, 16, 18, 0)
      vm.form.endTime = new Date(2026, 10, 16, 21, 30)
      await submitBtn!.trigger('click')
      await flushPromises()

      expect(hrAttendanceApi.submitOvertimeApi).toHaveBeenCalledTimes(1)
      const payload = vi.mocked(hrAttendanceApi.submitOvertimeApi).mock.calls[0][0]
      expect(payload.overtime.beginTime).toBe(msOf(2026, 11, 16, 18, 0))
      expect(payload.overtime.workHours).toBe('3.50')
    })

    it('审批办理态：待办理徽标、回退与调度提交按钮、意见框展示', async () => {
      routeQuery.wfInstId = '20'
      routeQuery.procInstId = '50'
      routeQuery.tacheCode = 'leaderCheck'
      routeQuery.userId = '202'
      routeQuery.taskId = '99'

      const wrapper = mountOvertime(LEADER)
      await flushPromises()

      expect(wrapper.find('.status-badge').text()).toBe('待办理')
      const actionText = wrapper.find('.form-actions').text()
      expect(actionText).toContain('回退')
      expect(actionText).toContain('提交')
      expect(actionText).not.toContain('保存')
      expect(wrapper.find('#section-opinion').exists()).toBe(true)
    })

    it('三页签切换同步更新 switchType', async () => {
      const wrapper = mountOvertime()
      await flushPromises()

      const tabButtons = wrapper.findAll('.form-tabbar button')
      expect(tabButtons.length).toBe(3)
      await tabButtons[1].trigger('click')
      expect((wrapper.vm as unknown as OvertimeVm).switchType).toBe(2)
    })
  })
})
