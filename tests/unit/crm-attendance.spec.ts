/**
 * T-0023 单元测试：考勤与假期管理（/crm/* 考勤假期 6 条 + /vacation/* 4 条 + /attendance/* 2 条）
 * 对照任务卡 §5；旧源码位置标注于各用例名（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * 覆盖：
 * 1. 纯函数：时长校验、录入载荷组装、截止日期展示、月份归属、考勤日历动态列空数组保护、
 *    统计卡键过滤、页码越界回退、假期类型字典映射；
 * 2. API 契约：假期查询 5 Tab/启停年假/导出、三类假期录入 CRUD 与导出、未打卡记录分页
 *    （pageInfo 嵌套）与导出、月度考勤汇总/明细/导出、个人假期与休假记录接口路径与参数；
 * 3. LI-095 回归：重置清空姓名与部门、启用年假确认文案、已休假期操作列渲染且保存后刷新当前页、
 *    0.5 倍数时长校验；
 * 4. LI-096 回归：/vacation 重定向至 /vacation/MyVacation、月度考勤空数组安全渲染、
 *    销假记录假期类型名称映射、我的休假记录筛选参数单套对齐。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import * as attendanceApi from '@/api/crm/attendance'
import type { AttendanceSummaryItem } from '@/api/crm/attendance'
import CrmVacationQueryView from '@/modules/crm-attendance/views/CrmVacationQueryView.vue'
import CrmVacationEditView from '@/modules/crm-attendance/views/CrmVacationEditView.vue'
import CrmAttenRecordView from '@/modules/crm-attendance/views/CrmAttenRecordView.vue'
import CrmUsedVacationEditView from '@/modules/crm-attendance/views/CrmUsedVacationEditView.vue'
import CrmAttendanceManageView from '@/modules/crm-attendance/views/CrmAttendanceManageView.vue'
import MyVacationView from '@/modules/crm-attendance/views/MyVacationView.vue'
import LeaveRecordView from '@/modules/crm-attendance/views/LeaveRecordView.vue'
import MyAttendanceView from '@/modules/crm-attendance/views/MyAttendanceView.vue'
import AttendanceIndexView from '@/modules/crm-attendance/views/AttendanceIndexView.vue'
import { crmAttendanceRoutes } from '@/modules/crm-attendance/routes'
import { useMyAttendance } from '@/modules/crm-attendance/composables/useMyAttendance'
import {
  assemblyCalendarRows,
  buildCalendarDayColumns,
  buildHolidayRecordPayload,
  buildManuallyUsedVacationPayload,
  buildVacationTypeNameMap,
  clampPageNo,
  createHolidayCountInfo,
  createHolidayRecordFormModel,
  createLeaveCountInfo,
  createManuallyUsedVacationFormModel,
  formatCutOffDateDisplay,
  formatDateYmd,
  formatEditDate,
  getCurrentYearMonth,
  isPageJumpOk,
  mergeCountInfoByKeys,
  mergeHolidayCountInfo,
  mergeLeaveCountInfo,
  normalizeReplenishCardCount,
  resolveMonthAttribution,
  toSafeNumber,
  validateCutOffDate,
  validateDateRangePair,
  validateHolidayDuration,
  validateManuallyUsedVacationForm,
  validateOvertimeQueryRange,
  validateOvertimeRecordForm,
  validateStaffSelected,
  withPageIndexes
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import { HOLIDAY_COUNT_KEYS } from '@/modules/crm-attendance/types'
import { useAuthStore } from '@/stores/auth'

/* ------------------------------------------------------------------ 共享工具 */

/**
 * 创建覆盖本卡 12 条路由的最小内存路由
 * 模块 routes.ts 使用相对路径（挂载于 AppShell 子级），此处按真实层级包一层 '/' 父路由
 */
function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: crmAttendanceRoutes },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

/** 构造 PageInfo 形态分页响应（PageHelper：list/total/pageNum/pageSize/pages） */
function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

/** 读取被拦截请求的 JSON 请求体（POST 场景 axios 将 data 序列化为字符串） */
function readJsonBody(config?: InternalAxiosRequestConfig): Record<string, unknown> {
  const raw = config?.data
  if (typeof raw === 'string') return JSON.parse(raw) as Record<string, unknown>
  return (raw ?? {}) as Record<string, unknown>
}

/** 以 axios adapter 拦截请求，记录配置并返回给定响应体 */
function mockAdapter(data: unknown, capture?: { config?: InternalAxiosRequestConfig }) {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    if (capture) capture.config = config
    return {
      data,
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

/** 清理 Teleport 残留，避免跨用例串扰 */
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

beforeEach(() => {
  vi.clearAllMocks()
  httpClient.defaults.adapter = undefined
})

/* ================================================================== 一、纯函数 */

describe('T-0023 纯函数（crmAttendancePure）', () => {
  describe('时长校验（LI-095：统一 0.5 倍数规则）', () => {
    it('0.5 / 1.5 / 2 等 0.5 的整数倍且大于 0 时通过', () => {
      expect(validateHolidayDuration(0.5).isOk).toBe(true)
      expect(validateHolidayDuration(1.5).isOk).toBe(true)
      expect(validateHolidayDuration('2').isOk).toBe(true)
    })

    it('0.3 / 0 / -1 / 空值被拒绝', () => {
      expect(validateHolidayDuration(0.3).isOk).toBe(false)
      expect(validateHolidayDuration(0).isOk).toBe(false)
      expect(validateHolidayDuration(-1).isOk).toBe(false)
      expect(validateHolidayDuration('').isOk).toBe(false)
      expect(validateHolidayDuration(null).isOk).toBe(false)
    })

    it('0.3 的错误文案为 0.5 倍数提示，0/-1 为必须大于 0 提示', () => {
      expect(validateHolidayDuration(0.3).error).toBe('休假天数必须为0.5的整数倍')
      expect(validateHolidayDuration(0).error).toBe('休假天数必须大于0')
      expect(validateHolidayDuration(-1).error).toBe('休假天数必须大于0')
    })

    it('传入上限 30 时 >=30 被拒绝（保留旧 VacationEdit.vue:467-470 校验）', () => {
      expect(validateHolidayDuration(30, 30).isOk).toBe(false)
      expect(validateHolidayDuration(29.5, 30).isOk).toBe(true)
      expect(validateHolidayDuration(30).isOk).toBe(true)
    })
  })

  describe('员工与日期校验', () => {
    it('员工未选择时返回「员工必选」', () => {
      expect(validateStaffSelected('').error).toBe('员工必选')
      expect(validateStaffSelected(1001).isOk).toBe(true)
    })

    it('有效截止日期为空或非法时被拒绝', () => {
      expect(validateCutOffDate('').isOk).toBe(false)
      expect(validateCutOffDate('not-a-date').isOk).toBe(false)
      expect(validateCutOffDate('2026-12-31').isOk).toBe(true)
    })

    it('起止日期必须同时为空或同时非空（旧 VacationEdit.vue:523-533 preCheck）', () => {
      expect(validateDateRangePair('', '').isOk).toBe(true)
      expect(validateDateRangePair('2026-01-01', '2026-01-31').isOk).toBe(true)
      expect(validateDateRangePair('2026-01-01', '').isOk).toBe(false)
      expect(validateDateRangePair('', '2026-01-31').error).toBe('请完整选择查询时间范围！')
    })
  })

  describe('录入载荷组装', () => {
    it('假期录入载荷：cutOffDate 转毫秒时间戳，新增时不带 seqId', () => {
      const form = createHolidayRecordFormModel({
        staffId: 1001,
        staffName: '张三',
        holType: 1,
        holDay: 1.5,
        cutOffDate: '2026-12-31',
        remark: '备注'
      })
      const payload = buildHolidayRecordPayload(form)
      expect(payload.staffId).toBe(1001)
      expect(payload.holDay).toBe(1.5)
      expect(payload.holType).toBe(1)
      expect(payload.remark).toBe('备注')
      expect(payload.seqId).toBeUndefined()
      expect(payload.cutOffDate).toBe(new Date('2026-12-31').getTime())
    })

    it('编辑态载荷保留 seqId', () => {
      const form = createHolidayRecordFormModel({ seqId: 55, staffId: 1, holDay: 1, holType: 2 })
      expect(buildHolidayRecordPayload(form).seqId).toBe(55)
    })

    it('已休假期载荷保留旧冗余字段 staffName', () => {
      const form = createManuallyUsedVacationFormModel()
      form.staffId = 7
      form.staffName = '李四'
      form.holidayType = 2
      form.holidayDays = 3
      form.note = '说明'
      const payload = buildManuallyUsedVacationPayload(form)
      expect(payload).toEqual({
        staffId: 7,
        staffName: '李四',
        holidayDays: 3,
        holidayType: 2,
        note: '说明'
      })
    })
  })

  describe('截止日期展示规则（旧 VacationEdit.vue:499-503）', () => {
    it('cutOffDate 非空时格式化为 yyyy-MM-dd', () => {
      expect(formatCutOffDateDisplay(new Date('2026-06-30').getTime())).toBe('2026-06-30')
    })

    it('cutOffDate 为空时取编辑时间当年 12-31', () => {
      expect(formatCutOffDateDisplay('', new Date('2025-03-08').getTime())).toBe('2025-12-31')
    })

    it('两者皆空时返回空串', () => {
      expect(formatCutOffDateDisplay('', '')).toBe('')
    })
  })

  describe('编辑时间格式化', () => {
    it('毫秒时间戳与日期串均可格式化，无法识别时原样返回', () => {
      expect(formatEditDate(new Date('2026-01-02T03:04:05').getTime())).toMatch(/^2026-01-02 /)
      expect(formatEditDate('')).toBe('')
      expect(formatEditDate(null)).toBe('')
      expect(formatEditDate('原样文本')).toBe('原样文本')
    })

    it('日期格式化为 yyyy-MM-dd（旧 AttenRecord.vue:43-48 dateFormat）', () => {
      expect(formatDateYmd('2026-01-02 08:00:00')).toBe('2026-01-02')
      expect(formatDateYmd('2026-01-02')).toBe('2026-01-02')
      expect(formatDateYmd(new Date('2026-03-05T00:00:00').getTime())).toMatch(/^2026-03-0[45]$/)
      expect(formatDateYmd('')).toBe('')
      expect(formatDateYmd(undefined)).toBe('')
    })

    it('加班评优假录入校验（旧 VacationEdit.vue:447-472 checkData）', () => {
      const base = { staffId: 1001, holType: 1, holDay: 1, cutOffDate: '2026-12-31' }
      expect(validateOvertimeRecordForm(createHolidayRecordFormModel(base))).toBe('')
      expect(
        validateOvertimeRecordForm(createHolidayRecordFormModel({ ...base, holType: '' }))
      ).toBe('请选择假期类型！')
      expect(
        validateOvertimeRecordForm(createHolidayRecordFormModel({ ...base, staffId: '' }))
      ).toBe('员工必选')
      expect(
        validateOvertimeRecordForm(createHolidayRecordFormModel({ ...base, cutOffDate: '' }))
      ).toBe('请填写有效截止日期！')
    })

    it('已休假期录入校验与加班评优假查询前置校验', () => {
      // 已休假期：员工 → 天数 → 假期类型（旧 usedVacationEdit.vue formData rules）
      expect(validateManuallyUsedVacationForm(createManuallyUsedVacationFormModel() as never)).toBe(
        '员工必选'
      )
      const usedForm = createManuallyUsedVacationFormModel()
      usedForm.staffId = 1
      usedForm.holidayType = 2
      expect(validateManuallyUsedVacationForm(usedForm)).toBe('休假天数必须大于0')
      usedForm.holidayDays = 3
      expect(validateManuallyUsedVacationForm(usedForm)).toBe('')
      usedForm.holidayType = ''
      expect(validateManuallyUsedVacationForm(usedForm)).toBe('请选择假期类型')
      // 加班评优假导出前置校验（旧 VacationEdit.vue:510-514/523-533）
      expect(validateOvertimeQueryRange({ beginDate: '', endDate: '' })).toBe('')
      expect(validateOvertimeQueryRange({ beginDate: '2026-01-01', endDate: '2026-01-31' })).toBe(
        ''
      )
      expect(validateOvertimeQueryRange({ beginDate: '2026-01-01', endDate: '' })).toBe(
        '请完整选择查询时间范围！'
      )
    })
  })

  describe('月份检索归属（LI-096 月份规则）', () => {
    const now = new Date('2026-11-09T10:00:00')

    it('当前年月与历史合法月份通过', () => {
      expect(resolveMonthAttribution('2026-11', now).isOk).toBe(true)
      expect(resolveMonthAttribution('2024-09', now).isOk).toBe(true)
    })

    it('早于 2024-09 被拒绝并给出旧提示文案', () => {
      const result = resolveMonthAttribution('2024-08', now)
      expect(result.isOk).toBe(false)
      expect(result.error).toBe('当前只允许检索24年9月份后数据')
    })

    it('未来月份被拒绝并给出旧提示文案', () => {
      const result = resolveMonthAttribution('2026-12', now)
      expect(result.isOk).toBe(false)
      expect(result.error).toBe('未产生考勤数据的时间段不可检索')
    })

    it('Date 值归一为 yyyy-MM 后同样校验（修复旧覆写为字符串后不再校验的缺陷）', () => {
      const result = resolveMonthAttribution(new Date('2027-01-01'), now)
      expect(result.isOk).toBe(false)
      expect(result.month).toBe('2027-01')
    })
  })

  describe('考勤日历动态列与行数据（LI-096 空数组保护）', () => {
    it('正常数据生成日列：label 为当月日号，key 为完整日期串', () => {
      const columns = buildCalendarDayColumns([
        {
          staffName: '张三',
          checkinDayDataVoList: [
            { date: '2026-11-01', description: '09:00--18:00' },
            { date: '2026-11-02', description: '缺上班卡--18:00' }
          ]
        }
      ])
      expect(columns).toHaveLength(2)
      expect(columns[0]).toEqual({ key: '2026-11-01', label: 1 })
      expect(columns[1]).toEqual({ key: '2026-11-02', label: 2 })
    })

    it('空列表 / 空 checkinDayDataVoList / undefined 一律返回空数组不抛错', () => {
      expect(buildCalendarDayColumns([])).toEqual([])
      expect(buildCalendarDayColumns([{ staffName: '张三' }])).toEqual([])
      expect(buildCalendarDayColumns([{ staffName: '张三', checkinDayDataVoList: [] }])).toEqual([])
      expect(buildCalendarDayColumns(undefined)).toEqual([])
      expect(buildCalendarDayColumns(null)).toEqual([])
    })

    it('行数据按日期串写入 description', () => {
      const rows = assemblyCalendarRows([
        {
          staffName: '张三',
          orgName: '工程部',
          stationName: '工程师',
          checkinDayDataVoList: [{ date: '2026-11-01', description: '09:00--18:00' }]
        }
      ])
      expect(rows).toHaveLength(1)
      expect(rows[0]).toEqual({
        staffName: '张三',
        orgName: '工程部',
        stationName: '工程师',
        '2026-11-01': '09:00--18:00'
      })
    })

    it('空列表行数据同样安全', () => {
      expect(assemblyCalendarRows(undefined)).toEqual([])
      expect(assemblyCalendarRows([])).toEqual([])
    })
  })

  describe('统计卡键过滤与分页工具', () => {
    it('仅拷贝初始声明键，忽略后端附加字段', () => {
      const defaults = createHolidayCountInfo()
      const merged = mergeHolidayCountInfo(defaults, {
        count: 5,
        days: 8.5,
        usedHolidayType1: 2,
        extraField: '忽略'
      } as never)
      expect(merged.count).toBe(5)
      expect(merged.days).toBe(8.5)
      expect(merged.usedHolidayType1).toBe(2)
      expect((merged as Record<string, unknown>).extraField).toBeUndefined()
    })

    it('我的休假记录统计卡按旧前端自有键 holidayType1..9 建模（后端不下发，恒空展示）', () => {
      const info = createLeaveCountInfo()
      expect(Object.keys(info)).toEqual([
        'count',
        'days',
        'holidayType1',
        'holidayType2',
        'holidayType3',
        'holidayType4',
        'holidayType5',
        'holidayType6',
        'holidayType7',
        'holidayType8',
        'holidayType9'
      ])
      // 后端 HolidayCountDto 只下发 usedHolidayType1..13：holidayType* 键不会被填充
      const merged = mergeLeaveCountInfo(info, { count: 3, days: 5, usedHolidayType1: 1 })
      expect(merged.count).toBe(3)
      expect(merged.days).toBe(5)
      expect(merged.holidayType1).toBe('')
    })

    it('按键过滤拷贝支持响应缺省（保留初始值）', () => {
      const defaults = createHolidayCountInfo()
      expect(mergeHolidayCountInfo(defaults, null)).toEqual(defaults)
      expect(mergeCountInfoByKeys(defaults, undefined, HOLIDAY_COUNT_KEYS)).toEqual(defaults)
    })

    it('数值归一对空串/ null 显式守卫（Jackson2Object null→"" 陷阱，铁律 4）', () => {
      expect(toSafeNumber('')).toBe(0)
      expect(toSafeNumber(null)).toBe(0)
      expect(toSafeNumber(undefined)).toBe(0)
      expect(toSafeNumber('', 10)).toBe(10)
      expect(toSafeNumber('12')).toBe(12)
      expect(toSafeNumber(3.5)).toBe(3.5)
      expect(toSafeNumber('abc', 7)).toBe(7)
    })

    it('页码越界回退与跳转可用性判定', () => {
      expect(clampPageNo(3, 2)).toBe(2)
      expect(clampPageNo(0, 5)).toBe(1)
      expect(clampPageNo(2, 5)).toBe(2)
      expect(isPageJumpOk(3, 5)).toBe(true)
      expect(isPageJumpOk(6, 5)).toBe(false)
      expect(isPageJumpOk('', 5)).toBe(false)
    })

    it('假期类型字典映射表按 keyValue→valueName 构建', () => {
      const map = buildVacationTypeNameMap([
        { keyValue: 1, valueName: '评优奖励假' },
        { keyValue: 5, valueName: '年假' }
      ])
      expect(map.get('1')).toBe('评优奖励假')
      expect(map.get('5')).toBe('年假')
      expect(map.get('9')).toBeUndefined()
    })

    it('页内序号回填不改原数组', () => {
      const source = [{ staffName: 'A' }, { staffName: 'B' }]
      const rows = withPageIndexes(source)
      expect(rows.map((row) => row.index)).toEqual([1, 2])
      expect((source[0] as Record<string, unknown>).index).toBeUndefined()
    })

    it('补卡次数兼容归一：后端真名缺失时回退旧键名 allegeCount（LI-099 审查建议项）', () => {
      // 行对象经变量传入并标注考勤汇总行类型（泛型约束 ReplenishCardCountRow 仅约束补卡相关字段）
      const withRealName: AttendanceSummaryItem = { staffId: 1, replenishCardCount: 2 }
      expect(normalizeReplenishCardCount(withRealName)).toEqual({
        staffId: 1,
        replenishCardCount: 2
      })
      const withLegacyName: AttendanceSummaryItem & { allegeCount: number } = {
        staffId: 1,
        allegeCount: 3
      }
      expect(normalizeReplenishCardCount(withLegacyName)).toEqual({
        staffId: 1,
        allegeCount: 3,
        replenishCardCount: 3
      })
      const withoutCount: AttendanceSummaryItem = { staffId: 1 }
      expect(normalizeReplenishCardCount(withoutCount)).toEqual({ staffId: 1 })
      // 空串防御：allegeCount 为 ""（后端 Jackson2Object null→""）时不回填
      const withEmptyLegacyName: AttendanceSummaryItem & { allegeCount: string } = {
        staffId: 1,
        allegeCount: ''
      }
      expect(normalizeReplenishCardCount(withEmptyLegacyName)).toEqual({
        staffId: 1,
        allegeCount: ''
      })
    })
  })
})

/* ================================================================== 二、API 契约 */

describe('T-0023 接口契约（src/api/crm/attendance.ts）', () => {
  describe('假期查询（旧 Vacation.vue:639-743）', () => {
    it('5 个 Tab 分别请求 /staff/hol/*Vacation，参数 pageNo/pageSize/staffName/orgName', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)

      await attendanceApi.pageVacationBalanceApi('annual', { pageNo: 1, staffName: '张三' })
      expect(capture.config?.url).toBe('/staff/hol/annualVacation')
      expect(capture.config?.params).toMatchObject({ pageNo: 1, staffName: '张三' })

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageVacationBalanceApi('expatriate')
      expect(capture.config?.url).toBe('/staff/hol/expatriateVacation')

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageVacationBalanceApi('work')
      expect(capture.config?.url).toBe('/staff/hol/workVacation')

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageVacationBalanceApi('award')
      expect(capture.config?.url).toBe('/staff/hol/awardVacation')

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageVacationBalanceApi('monthly')
      expect(capture.config?.url).toBe('/staff/hol/monthlyVacation')
    })

    it('启用年假请求 /staff/hol/enableAnnualVacation', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.enableAnnualVacationApi(1001)
      expect(capture.config?.url).toBe('/staff/hol/enableAnnualVacation')
      expect(capture.config?.params).toEqual({ staffId: 1001 })
    })

    it('停用年假保持后端拼写 disableAnnualVaction（漏字母 n，严禁纠正）', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.disableAnnualVacationApi(1001)
      expect(capture.config?.url).toBe('/staff/hol/disableAnnualVaction')
      expect(capture.config?.params).toEqual({ staffId: 1001 })
    })

    it('5 个 Tab 导出走 Blob 下载（responseType=blob）并解析文件名', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capture.config = config
        return {
          data: new Blob(['x']),
          status: 200,
          statusText: 'OK',
          headers: {
            'content-type': 'application/vnd.ms-excel',
            'content-disposition': "attachment;filename*=utf-8''%E5%B9%B4%E5%81%87.xls"
          },
          config
        } as AxiosResponse
      }
      const result = await attendanceApi.downloadVacationBalanceApi('annual')
      expect(capture.config?.url).toBe('/staff/hol/annualVacationDown')
      expect(capture.config?.responseType).toBe('blob')
      expect(result.filename).toBe('年假.xls')
    })
  })

  describe('三类假期录入（旧 VacationEdit.vue:491-518 / ExpatriateVacationEdit.vue:409 / usedVacationEdit.vue:355-402）', () => {
    it('加班评优假分页请求 /staff/hol/listRecordWorkAward，GET 且原样携带死参数 startTime/endTime', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageOvertimeVacationRecordApi({
        pageNo: 1,
        staffName: '张三',
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        startTime: '',
        endTime: ''
      })
      expect(capture.config?.method).toBe('get')
      expect(capture.config?.url).toBe('/staff/hol/listRecordWorkAward')
      expect(capture.config?.params).toMatchObject({
        pageNo: 1,
        staffName: '张三',
        beginDate: '2026-01-01',
        endTime: '',
        startTime: ''
      })
    })

    it('外派调休假分页请求 /staff/hol/listRecordExpatriate', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageExpatriateVacationRecordApi({ pageNo: 1, holDay: 3 })
      expect(capture.config?.url).toBe('/staff/hol/listRecordExpatriate')
      expect(capture.config?.params).toMatchObject({ holDay: 3 })
    })

    it('保存与删除均 POST /staff/hol/saveRecord 与 /staff/hol/removeRecord', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.saveHolidayRecordApi({
        staffId: 1,
        holDay: 1.5,
        holType: 1,
        cutOffDate: 123
      })
      expect(capture.config?.method).toBe('post')
      expect(capture.config?.url).toBe('/staff/hol/saveRecord')
      expect(readJsonBody(capture.config)).toMatchObject({ staffId: 1, holDay: 1.5, holType: 1 })

      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.removeHolidayRecordApi({ seqId: 9, staffId: 1 })
      expect(capture.config?.url).toBe('/staff/hol/removeRecord')
    })

    it('加班评优假导出走 Blob 下载', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capture.config = config
        return {
          data: new Blob(['x']),
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/vnd.ms-excel' },
          config
        } as AxiosResponse
      }
      await attendanceApi.downloadOvertimeVacationRecordApi({ pageNo: 1 })
      expect(capture.config?.url).toBe('/staff/hol/workAwardRecordDown')
      expect(capture.config?.responseType).toBe('blob')
    })

    it('已休假期三件套请求 /mUsedVacation/getInfo|save|remove', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageManuallyUsedVacationApi({ pageNo: 1, holidayType: 2 })
      expect(capture.config?.method).toBe('post')
      expect(capture.config?.url).toBe('/mUsedVacation/getInfo')
      expect(readJsonBody(capture.config)).toMatchObject({ pageNo: 1, holidayType: 2 })

      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.saveManuallyUsedVacationApi({
        staffId: 1,
        staffName: '张三',
        holidayDays: 3,
        holidayType: 2
      })
      expect(capture.config?.url).toBe('/mUsedVacation/save')

      mockAdapter({ code: 0, data: null }, capture)
      await attendanceApi.removeManuallyUsedVacationApi({ seqId: 3 })
      expect(capture.config?.url).toBe('/mUsedVacation/remove')
    })
  })

  describe('未打卡记录（旧 AttenRecord.vue:227-273）', () => {
    it('分页 POST /staff/atten/info 并正确解包 { pageInfo } 嵌套响应', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter(
        {
          code: 0,
          data: {
            pageInfo: page([{ seqId: 1, staffName: '张三', attenType: '上班未打卡' }])
          }
        },
        capture
      )
      const res = await attendanceApi.pageAttenRecordApi({ pageNo: 1, staffName: '张三' })
      expect(capture.config?.url).toBe('/staff/atten/info')
      expect(readJsonBody(capture.config)).toMatchObject({ pageNo: 1, staffName: '张三' })
      expect(res.pageInfo.list).toHaveLength(1)
      expect(res.pageInfo.list[0].staffName).toBe('张三')
    })

    it('导出 GET /staff/atten/export 走 Blob 下载且参数含 pageNo/pageSize（旧冗余保留）', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capture.config = config
        return {
          data: new Blob(['x']),
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/vnd.ms-excel' },
          config
        } as AxiosResponse
      }
      await attendanceApi.downloadAttenRecordApi({ pageNo: 1, pageSize: 10, staffName: '张三' })
      expect(capture.config?.url).toBe('/staff/atten/export')
      expect(capture.config?.method).toBe('get')
      expect(capture.config?.params).toMatchObject({ pageNo: 1, pageSize: 10, staffName: '张三' })
    })
  })

  describe('月度考勤（旧 attendanceManage/index.vue:262-285 / MyAttendance.vue:175-190）', () => {
    it('汇总与明细分别 POST /attendance/handle/getSummaryInfo 与 getDetailInfo', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageMonthAttendanceSummaryApi({
        pageNo: 1,
        month: '2026-11',
        staffName: '张三',
        orgName: '工程部'
      })
      expect(capture.config?.url).toBe('/attendance/handle/getSummaryInfo')
      expect(readJsonBody(capture.config)).toMatchObject({
        pageNo: 1,
        month: '2026-11',
        staffName: '张三',
        orgName: '工程部'
      })

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageMonthAttendanceDetailApi({ pageNo: 1, month: '2026-11' })
      expect(capture.config?.url).toBe('/attendance/handle/getDetailInfo')
    })

    it('导出 GET /attendance/handle/exportAttendance 仅携带 month（与旧页一致）', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
        capture.config = config
        return {
          data: new Blob(['x']),
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/vnd.ms-excel' },
          config
        } as AxiosResponse
      }
      await attendanceApi.downloadMonthAttendanceApi('2026-11')
      expect(capture.config?.url).toBe('/attendance/handle/exportAttendance')
      expect(capture.config?.params).toEqual({ month: '2026-11' })
    })
  })

  describe('个人假期与休假记录（旧 MyVacation.vue:424-506 / LeaveRecord.vue:294-308）', () => {
    it('5 类假期余额请求 /staff/hol/get*VacationResidue 并透传 wfInstId', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: 3.5 }, capture)
      const annual = await attendanceApi.getAnnualVacationResidueApi({ wfInstId: '' })
      expect(capture.config?.url).toBe('/staff/hol/getAnnualVacationResidue')
      expect(capture.config?.params).toEqual({ wfInstId: '' })
      expect(Number(annual)).toBe(3.5)

      mockAdapter({ code: 0, data: 1 }, capture)
      await attendanceApi.getMonthlyVacationResidueApi({ wfInstId: '' })
      expect(capture.config?.url).toBe('/staff/hol/getMonthlyVacationResidue')
    })

    it('个人假期统计 GET /busi/holiday/count', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: { count: 3, days: 5 } }, capture)
      const count = await attendanceApi.getHolidayCountApi()
      expect(capture.config?.url).toBe('/busi/holiday/count')
      expect(count.count).toBe(3)
    })

    it('休假记录 GET /busi/holiday/record、我的假期 GET /staff/hol/listRecord、销假 GET /busi/resumptionFromLeave/record', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageHolidayRecordApi({ pageNo: 1 })
      expect(capture.config?.url).toBe('/busi/holiday/record')

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageMyVacationRecordApi({ pageNo: 1 })
      expect(capture.config?.url).toBe('/staff/hol/listRecord')

      mockAdapter({ code: 0, data: page([]) }, capture)
      await attendanceApi.pageResumptionFromLeaveApi({ pageNo: 1 })
      expect(capture.config?.url).toBe('/busi/resumptionFromLeave/record')
    })

    it('假期类型字典走 /custom/dict 前缀（keyCode=holidayType），时间段字典走 /sm/dict（keyCode=dateMod）', async () => {
      const capture: { config?: InternalAxiosRequestConfig } = {}
      mockAdapter({ code: 0, data: [{ keyValue: 1, valueName: '评优奖励假' }] }, capture)
      const dict = await attendanceApi.getVacationTypeDictApi()
      expect(capture.config?.url).toBe('/custom/dict/getDictValByKeyCode')
      expect(capture.config?.params).toEqual({ keyCode: 'holidayType' })
      expect(dict[0].valueName).toBe('评优奖励假')

      mockAdapter({ code: 0, data: [] }, capture)
      await attendanceApi.getDateModDictApi()
      expect(capture.config?.url).toBe('/sm/dict/getDictValByKeyCode')
      expect(capture.config?.params).toEqual({ keyCode: 'dateMod' })
    })
  })
})

/* ================================================================== 三、路由（LI-096） */

describe('T-0023 路由（LI-096 重定向修复）', () => {
  it('/vacation 重定向至 /vacation/MyVacation（旧 router/vacation/index.js:8 死路径已修正）', () => {
    const vacationRoot = crmAttendanceRoutes.find((route) => route.name === 'VacationRoot')
    expect(vacationRoot?.redirect).toBe('/vacation/MyVacation')
  })

  it('/attendance 重定向至 /attendance/index', () => {
    const attendanceRoot = crmAttendanceRoutes.find((route) => route.name === 'AttendanceRoot')
    expect(attendanceRoot?.redirect).toBe('/attendance/index')
  })

  it('/crm/AttendanceMange 注册别名 /crm/attendanceManage', () => {
    const manage = crmAttendanceRoutes.find((route) => route.name === 'CrmAttendanceManage')
    expect(manage?.path).toBe('crm/AttendanceMange')
    expect(manage?.alias).toEqual(['/crm/attendanceManage'])
  })

  it('内存路由解析 /vacation 时跳到 /vacation/MyVacation', async () => {
    const router = createTestRouter()
    await router.push('/vacation')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/vacation/MyVacation')
    expect(router.currentRoute.value.name).toBe('VacationMyVacation')
  })

  it('12 条路由全部注册且名称唯一', () => {
    const names = crmAttendanceRoutes.map((route) => route.name)
    expect(names).toHaveLength(12)
    expect(new Set(names).size).toBe(12)
  })
})

/* ================================================================== 四、视图（LI-095 / LI-096 回归） */

describe('T-0023 视图单测', () => {
  describe('假期查询（CrmVacationQueryView，LI-095 重置与启用文案）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'pageVacationBalanceApi').mockResolvedValue(
        page([
          {
            staffId: 1001,
            staffName: '张三',
            orgName: '工程部',
            total: 10,
            used: 2,
            residue: 8,
            haveAnnualVacation: 0
          }
        ]) as never
      )
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
    })

    it('初始加载工龄年假 Tab（/staff/hol/annualVacation）', async () => {
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(vi.mocked(attendanceApi.pageVacationBalanceApi)).toHaveBeenCalledWith(
        'annual',
        expect.objectContaining({ pageNo: 1 })
      )
      expect(wrapper.text()).toContain('张三')
      wrapper.unmount()
    })

    it('LI-095：重置完整清空姓名与部门，请求不再携带筛选', async () => {
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const inputs = wrapper.findAll('input')
      await inputs[0].setValue('张三')
      await inputs[1].setValue('工程部')
      await flushPromises()

      const resetBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('重置'))
      await resetBtn?.trigger('click')
      await flushPromises()

      expect((wrapper.findAll('input')[0].element as HTMLInputElement).value).toBe('')
      expect((wrapper.findAll('input')[1].element as HTMLInputElement).value).toBe('')
      const lastCall = vi.mocked(attendanceApi.pageVacationBalanceApi).mock.calls.at(-1)
      expect(lastCall?.[1]).toMatchObject({ staffName: '', orgName: '' })
      wrapper.unmount()
    })

    it('LI-095：启用年假确认文案为「您确认启用该条休假信息嘛？」', async () => {
      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
      vi.spyOn(attendanceApi, 'enableAnnualVacationApi').mockResolvedValue(undefined as never)
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const enableBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('启用'))
      await enableBtn?.trigger('click')
      await flushPromises()

      expect(vi.mocked(ElMessageBox.confirm)).toHaveBeenCalledWith(
        '您确认启用该条休假信息嘛？',
        '提示',
        expect.objectContaining({ type: 'warning' })
      )
      expect(vi.mocked(attendanceApi.enableAnnualVacationApi)).toHaveBeenCalledWith(1001)
      wrapper.unmount()
    })

    it('停用年假确认文案保持旧文案「您确认停用该条休假信息嘛？」', async () => {
      vi.spyOn(attendanceApi, 'pageVacationBalanceApi').mockResolvedValue(
        page([{ staffId: 1002, staffName: '李四', haveAnnualVacation: 1 }]) as never
      )
      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
      vi.spyOn(attendanceApi, 'disableAnnualVacationApi').mockResolvedValue(undefined as never)
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const disableBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('停用'))
      await disableBtn?.trigger('click')
      await flushPromises()

      expect(vi.mocked(ElMessageBox.confirm)).toHaveBeenCalledWith(
        '您确认停用该条休假信息嘛？',
        '提示',
        expect.objectContaining({ type: 'warning' })
      )
      wrapper.unmount()
    })

    it('铁律 4：haveAnnualVacation 为空串（后端 null→""）时启用与停用均不渲染', async () => {
      vi.spyOn(attendanceApi, 'pageVacationBalanceApi').mockResolvedValue(
        page([{ staffId: 1003, staffName: '王五', haveAnnualVacation: '' }]) as never
      )
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      // 后端 HolidayCollectDto.java:52 为可空 Integer、Jackson2Object.java:20-26 将 null 序列化为 ""：
      // 旧 Vacation.vue:44-45 两个独立 v-if 均不命中，不得渲染任何操作按钮
      // （曾因 v-else 错显可点击的「停用」，本次按旧口径修复）
      expect(wrapper.findAll('button').some((btn) => btn.text()?.trim() === '启用')).toBe(false)
      expect(wrapper.findAll('button').some((btn) => btn.text()?.trim() === '停用')).toBe(false)
      wrapper.unmount()
    })

    it('工龄年假操作列：haveAnnualVacation=0 仅渲染启用、=1 仅渲染停用', async () => {
      // 0 → 仅启用（旧 :44）
      vi.spyOn(attendanceApi, 'pageVacationBalanceApi').mockResolvedValue(
        page([{ staffId: 1004, staffName: '赵六', haveAnnualVacation: 0 }]) as never
      )
      const enableWrapper = mount(CrmVacationQueryView, {
        global: { plugins: [ElementPlus, router] }
      })
      await flushPromises()
      expect(enableWrapper.findAll('button').some((btn) => btn.text()?.trim() === '启用')).toBe(
        true
      )
      expect(enableWrapper.findAll('button').some((btn) => btn.text()?.trim() === '停用')).toBe(
        false
      )
      enableWrapper.unmount()

      // 1 → 仅停用（旧 :45）
      vi.mocked(attendanceApi.pageVacationBalanceApi).mockResolvedValue(
        page([{ staffId: 1005, staffName: '孙七', haveAnnualVacation: 1 }]) as never
      )
      const disableWrapper = mount(CrmVacationQueryView, {
        global: { plugins: [ElementPlus, router] }
      })
      await flushPromises()
      expect(disableWrapper.findAll('button').some((btn) => btn.text()?.trim() === '停用')).toBe(
        true
      )
      expect(disableWrapper.findAll('button').some((btn) => btn.text()?.trim() === '启用')).toBe(
        false
      )
      disableWrapper.unmount()
    })

    it('切换 Tab 请求对应假期类型接口', async () => {
      const wrapper = mount(CrmVacationQueryView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      // el-radio-group 经 change 事件切换 Tab（jsdom 下原生 radio 点击不触发 change，按组件事件断言）
      wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('change', 'award')
      await flushPromises()
      expect(vi.mocked(attendanceApi.pageVacationBalanceApi)).toHaveBeenCalledWith(
        'award',
        expect.anything()
      )
      wrapper.unmount()
    })
  })

  describe('已休假期录入（CrmUsedVacationEditView，LI-095 操作列与保存刷新）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'pageManuallyUsedVacationApi').mockResolvedValue(
        page([
          {
            seqId: 9,
            staffId: 1001,
            staffName: '张三',
            orgName: '工程部',
            holidayType: 2,
            holidayTypeName: '年假',
            holidayDays: 3,
            note: '备注'
          }
        ]) as never
      )
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    })

    it('LI-095：操作列正常渲染编辑/删除按钮（旧 <tempolate> 拼错致按钮消失）', async () => {
      const wrapper = mount(CrmUsedVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      const deleteBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '删除')
      expect(editBtn).toBeTruthy()
      expect(deleteBtn).toBeTruthy()
      wrapper.unmount()
    })

    it('铁律 5：编辑弹窗关闭后重新打开新增弹窗，表单全字段重置为空', async () => {
      const wrapper = mount(CrmUsedVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      // 打开既有行编辑弹窗（回填主键与各字段）
      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      await editBtn?.trigger('click')
      await flushPromises()
      const editHeading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
        node.textContent?.includes('修改已修假期记录')
      )
      expect(editHeading).toBeTruthy()
      const cancelBtn = Array.from(
        (
          editHeading?.closest('.el-dialog, .el-overlay') as HTMLElement
        ).querySelectorAll<HTMLButtonElement>('button')
      ).find((node) => node.textContent?.trim() === '取消')
      await new DOMWrapper(cancelBtn as HTMLButtonElement).trigger('click')
      await flushPromises()

      // 再打开新增弹窗：员工/类型/天数/备注必须全部为空，不残留上一条记录
      const addBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '添加')
      await addBtn?.trigger('click')
      await flushPromises()
      const addHeading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
        node.textContent?.includes('新增已修假期记录')
      )
      expect(addHeading).toBeTruthy()
      const dialog = addHeading?.closest('.el-dialog, .el-overlay') as HTMLElement
      const staffInput = dialog.querySelector<HTMLInputElement>('input')
      expect(staffInput?.value).toBe('')
      const textarea = dialog.querySelector<HTMLTextAreaElement>('textarea')
      expect(textarea?.value).toBe('')
      wrapper.unmount()
    })

    it('LI-095：保存成功后刷新当前页列表（不再调用未定义方法）', async () => {
      vi.spyOn(attendanceApi, 'saveManuallyUsedVacationApi').mockResolvedValue(undefined as never)
      const wrapper = mount(CrmUsedVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const callsBefore = vi.mocked(attendanceApi.pageManuallyUsedVacationApi).mock.calls.length

      // 打开既有行的编辑弹窗（行数据回填表单，校验可通过）
      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      await editBtn?.trigger('click')
      await flushPromises()

      const heading = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((node) =>
        node.textContent?.includes('修改已修假期记录')
      )
      expect(heading).toBeTruthy()
      const dialog = heading?.closest('.el-dialog, .el-overlay') as HTMLElement
      const confirmBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
        (node) => node.textContent?.trim() === '确定'
      )
      await new DOMWrapper(confirmBtn as HTMLButtonElement).trigger('click')
      await flushPromises()

      expect(vi.mocked(attendanceApi.saveManuallyUsedVacationApi)).toHaveBeenCalledTimes(1)
      expect(vi.mocked(attendanceApi.saveManuallyUsedVacationApi)).toHaveBeenCalledWith(
        expect.objectContaining({ seqId: 9, staffId: 1001, holidayType: 2, holidayDays: 3 })
      )
      expect(
        vi.mocked(attendanceApi.pageManuallyUsedVacationApi).mock.calls.length
      ).toBeGreaterThan(callsBefore)
      wrapper.unmount()
    })

    it('删除确认后调用 /mUsedVacation/remove 并刷新列表', async () => {
      vi.spyOn(attendanceApi, 'removeManuallyUsedVacationApi').mockResolvedValue(undefined as never)
      const wrapper = mount(CrmUsedVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const callsBefore = vi.mocked(attendanceApi.pageManuallyUsedVacationApi).mock.calls.length

      const deleteBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '删除')
      await deleteBtn?.trigger('click')
      await flushPromises()

      expect(vi.mocked(ElMessageBox.confirm)).toHaveBeenCalledWith(
        '您确认删除该条信息吗？',
        '提示',
        expect.objectContaining({ type: 'warning' })
      )
      expect(vi.mocked(attendanceApi.removeManuallyUsedVacationApi)).toHaveBeenCalledTimes(1)
      expect(
        vi.mocked(attendanceApi.pageManuallyUsedVacationApi).mock.calls.length
      ).toBeGreaterThan(callsBefore)
      wrapper.unmount()
    })
  })

  describe('未打卡记录（CrmAttenRecordView，行点击跳转与日期格式化）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'pageAttenRecordApi').mockResolvedValue({
        pageInfo: page([
          {
            seqId: 1,
            staffName: '张三',
            orgName: '工程部',
            attenType: '上班未打卡',
            startTime: '2026-01-02 08:00:00',
            endTime: '2026-01-02 18:00:00',
            recordType: 4,
            wfInstId: 9001
          }
        ])
      } as never)
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
    })

    it('开始/截至日期格式化为 yyyy-MM-dd（旧 AttenRecord.vue:43-48 dateFormat）', async () => {
      const wrapper = mount(CrmAttenRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(wrapper.text()).toContain('2026-01-02')
      expect(wrapper.text()).not.toContain('2026-01-02 08:00:00')
      wrapper.unmount()
    })

    it('行点击按 recordType 跳转流程详情（recordType=4 → /flow/holiday?wfInstId=）', async () => {
      const wrapper = mount(CrmAttenRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const row = wrapper.findAll('.el-table__row')[0]
      await row.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/flow/holiday')
      expect(router.currentRoute.value.query.wfInstId).toBe('9001')
      wrapper.unmount()
    })

    it('recordType 映射：1 外出 / 2 考勤异常 / 3 出差（旧 :239-251 switch）', async () => {
      const cases: Array<{ recordType: number; path: string }> = [
        { recordType: 1, path: '/flow/outapply' },
        { recordType: 2, path: '/flow/unusual' },
        { recordType: 3, path: '/flow/worktravel' }
      ]
      for (const item of cases) {
        vi.mocked(attendanceApi.pageAttenRecordApi).mockResolvedValue({
          pageInfo: page([{ seqId: 1, recordType: item.recordType, wfInstId: 42 }])
        } as never)
        const wrapper = mount(CrmAttenRecordView, { global: { plugins: [ElementPlus, router] } })
        await flushPromises()
        await wrapper.findAll('.el-table__row')[0].trigger('click')
        await flushPromises()
        expect(router.currentRoute.value.path).toBe(item.path)
        expect(router.currentRoute.value.query.wfInstId).toBe('42')
        wrapper.unmount()
      }
    })
  })

  describe('考勤记录管理（CrmAttendanceManageView，LI-096 空数组安全渲染）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
    })

    it('汇总视图渲染 28 列并加载当月数据', async () => {
      vi.spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi').mockResolvedValue(
        page([
          {
            staffId: 1,
            staffName: '张三',
            orgName: '工程部',
            stationName: '工程师',
            lateCount: 1,
            replenishCardCount: 2
          }
        ]) as never
      )
      const wrapper = mount(CrmAttendanceManageView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(vi.mocked(attendanceApi.pageMonthAttendanceSummaryApi)).toHaveBeenCalledWith(
        expect.objectContaining({ month: getCurrentYearMonth(), pageNo: 1 })
      )
      // LI-095 顺带修复：补卡次数列按后端真名 replenishCardCount 渲染
      expect(wrapper.text()).toContain('补卡次数')
      expect(wrapper.text()).toContain('张三')
      wrapper.unmount()
    })

    it('契约零改动：staffName/orgName 键始终携带（空串也保留，否则后端姓名模糊查询不触发）', async () => {
      const summarySpy = vi
        .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
        .mockResolvedValue(page([]) as never)
      const wrapper = mount(CrmAttendanceManageView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      // 初始即携带两个空串键（后端 AttendanceHandle.getStaffIds 依赖 orgName != "" 才进入模糊查询）
      expect(summarySpy).toHaveBeenCalledWith(
        expect.objectContaining({ staffName: '', orgName: '' })
      )
      summarySpy.mockClear()
      // 仅填姓名不填部门时，orgName 仍为空串键存在
      const input = wrapper.find('input')
      await input.setValue('张三')
      const searchBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('查询'))
      await searchBtn?.trigger('click')
      await flushPromises()
      expect(summarySpy).toHaveBeenCalledWith(
        expect.objectContaining({ staffName: '张三', orgName: '' })
      )
      wrapper.unmount()
    })

    it('LI-096：明细视图返回空数组时安全渲染固定列且不抛错', async () => {
      vi.spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi').mockResolvedValue(page([]) as never)
      vi.spyOn(attendanceApi, 'pageMonthAttendanceDetailApi').mockResolvedValue(page([]) as never)
      const wrapper = mount(CrmAttendanceManageView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      // 切换至打卡明细视图（el-radio-group change 事件）
      wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('change', 'detail')
      await flushPromises()

      expect(vi.mocked(attendanceApi.pageMonthAttendanceDetailApi)).toHaveBeenCalled()
      expect(wrapper.text()).toContain('暂无数据')
      expect(wrapper.text()).toContain('姓名')
      expect(wrapper.text()).toContain('部门')
      expect(wrapper.text()).toContain('岗位')
      wrapper.unmount()
    })

    it('LI-096：明细视图有数据时按首行生成日列表头', async () => {
      vi.spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi').mockResolvedValue(page([]) as never)
      vi.spyOn(attendanceApi, 'pageMonthAttendanceDetailApi').mockResolvedValue(
        page([
          {
            staffId: 1,
            staffName: '张三',
            orgName: '工程部',
            stationName: '工程师',
            checkinDayDataVoList: [
              { date: '2026-11-01', description: '09:00--18:00' },
              { date: '2026-11-02', description: '旷工' }
            ]
          }
        ]) as never
      )
      const wrapper = mount(CrmAttendanceManageView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      // 切换至打卡明细视图（el-radio-group change 事件）
      wrapper.findComponent({ name: 'ElRadioGroup' }).vm.$emit('change', 'detail')
      await flushPromises()

      expect(wrapper.text()).toContain('09:00--18:00')
      // 动态日列表头为当月日号（1、2）
      const headerLabels = wrapper
        .findAll('.el-table__header .el-table__cell')
        .map((node) => node.text())
      expect(headerLabels).toContain('1')
      expect(headerLabels).toContain('2')
      wrapper.unmount()
    })
  })

  describe('我的假期（MyVacationView，LI-096 字典时序与 typeName 映射）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'getVacationTypeDictApi').mockResolvedValue([
        { keyValue: 1, valueName: '评优奖励假' },
        { keyValue: 5, valueName: '年假' }
      ] as never)
      vi.spyOn(attendanceApi, 'getHolidayCountApi').mockResolvedValue({
        count: 3,
        days: 5,
        usedHolidayType1: 1
      } as never)
      vi.spyOn(attendanceApi, 'getAnnualVacationResidueApi').mockResolvedValue(5 as never)
      vi.spyOn(attendanceApi, 'getAwardVacationResidueApi').mockResolvedValue(2 as never)
      vi.spyOn(attendanceApi, 'getWorkVacationResidueApi').mockResolvedValue(1 as never)
      vi.spyOn(attendanceApi, 'getExpatriateVacationResidueApi').mockResolvedValue(0 as never)
      vi.spyOn(attendanceApi, 'getMonthlyVacationResidueApi').mockResolvedValue(3 as never)
      vi.spyOn(attendanceApi, 'pageHolidayRecordApi').mockResolvedValue(
        page([{ index: 1, type: '年假', days: 1, wfInstId: 100 }]) as never
      )
      vi.spyOn(attendanceApi, 'pageResumptionFromLeaveApi').mockResolvedValue(
        page([{ type: 5, totalDays: 1, wfInstId: 200 }]) as never
      )
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    })

    it('LI-096：销假记录假期类别按字典映射（type=5 → 年假）', async () => {
      const wrapper = mount(MyVacationView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const resumptionTab = wrapper
        .findAll('label')
        .find((node) => node.text()?.includes('销假记录'))
      await resumptionTab?.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('年假')
      wrapper.unmount()
    })

    it('LI-096：字典先于销假记录加载（初始化即请求字典）', async () => {
      const wrapper = mount(MyVacationView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(vi.mocked(attendanceApi.getVacationTypeDictApi)).toHaveBeenCalledTimes(1)
      wrapper.unmount()
    })

    it('统计卡与可休余额渲染', async () => {
      const wrapper = mount(MyVacationView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(wrapper.text()).toContain('休假次数:3次')
      expect(wrapper.text()).toContain('已休假期:5天')
      expect(wrapper.text()).toContain('年假:5天')
      wrapper.unmount()
    })
  })

  describe('我的休假记录（LeaveRecordView，LI-096 参数对齐）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'getDateModDictApi').mockResolvedValue([
        { keyValue: 1, valueName: '近一个月' }
      ] as never)
      vi.spyOn(attendanceApi, 'getVacationTypeDictApi').mockResolvedValue([
        { keyValue: 1, valueName: '评优奖励假' },
        { keyValue: 13, valueName: '路程假' }
      ] as never)
      vi.spyOn(attendanceApi, 'getHolidayCountApi').mockResolvedValue({
        count: 1,
        days: 1,
        holidayType1: 1
      } as never)
      vi.spyOn(attendanceApi, 'pageHolidayRecordApi').mockResolvedValue(
        page([{ index: 1, type: '事假', days: 1, wfInstId: 300 }]) as never
      )
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
    })

    it('LI-096：请求体仅含单套对齐键（keyWord 取 paramData 正名；dateMod 与后端 Mapper 参数名及字典 keyCode 一致，旧 paramData 的 dateMode 为拼写冗余）', async () => {
      const wrapper = mount(LeaveRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const call = vi.mocked(attendanceApi.pageHolidayRecordApi).mock.calls.at(-1)?.[0] as Record<
        string,
        unknown
      >
      expect(call).toHaveProperty('keyWord')
      expect(call).toHaveProperty('dateMod')
      // 旧模板笔误键 keyword 与旧 paramData 拼写冗余 dateMode 均不复现
      expect(call).not.toHaveProperty('keyword')
      expect(call).not.toHaveProperty('dateMode')
      // 旧 paramData 的 entId 硬编码按契约零改动保留
      expect(call.entId).toBe('1')
      wrapper.unmount()
    })

    it('假期类型下拉按字典全量渲染（含 13 路程假，旧硬编码缺 10-13）', async () => {
      const wrapper = mount(LeaveRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      // el-select 选项渲染于弹出层，需先展开下拉
      const selectTrigger = wrapper.findAll('.el-select').at(1)?.find('.el-select__wrapper')
      await selectTrigger?.trigger('click')
      await flushPromises()
      const optionsText = document.body.textContent ?? ''
      expect(optionsText).toContain('路程假')
      wrapper.unmount()
    })

    it('统计卡渲染 9 类假期标签（旧 LeaveRecord.vue:81-105 硬编码顺序）', async () => {
      const wrapper = mount(LeaveRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const statCard = wrapper.find('.stat-card')
      expect(statCard.text()).toContain('休假次数:1次')
      expect(statCard.text()).toContain('休假天数:1天')
      for (const label of [
        '评优奖励假',
        '事假',
        '病假',
        '产假',
        '年假',
        '婚假',
        '冬休假',
        '调休假',
        '丧假'
      ]) {
        expect(statCard.text()).toContain(label)
      }
      wrapper.unmount()
    })

    it('查询关键字后回第 1 页重查', async () => {
      const wrapper = mount(LeaveRecordView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const callsBefore = vi.mocked(attendanceApi.pageHolidayRecordApi).mock.calls.length
      const input = wrapper.find('input')
      await input.setValue('出差')
      const searchBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('查询'))
      await searchBtn?.trigger('click')
      await flushPromises()
      const call = vi.mocked(attendanceApi.pageHolidayRecordApi).mock.calls.at(-1)?.[0] as Record<
        string,
        unknown
      >
      expect(call.keyWord).toBe('出差')
      expect(call.pageNo).toBe(1)
      expect(vi.mocked(attendanceApi.pageHolidayRecordApi).mock.calls.length).toBeGreaterThan(
        callsBefore
      )
      wrapper.unmount()
    })
  })

  describe('我的考勤打卡记录（MyAttendanceView，双表同屏与精简请求体）', () => {
    it('初始化同时请求汇总与明细，请求体严格为 { type, month, staffId }（不带 pageNo/pageSize）', async () => {
      const router = createTestRouter()
      const pinia = createPinia()
      setActivePinia(pinia)
      const authStore = useAuthStore()
      authStore.userInfo = {
        userId: 1,
        userName: '张三',
        loginCode: 'zhangsan',
        staffId: 1001
      } as never
      const summarySpy = vi
        .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
        .mockResolvedValue(page([{ staffId: 1001, staffName: '张三' }]) as never)
      const detailSpy = vi
        .spyOn(attendanceApi, 'pageMonthAttendanceDetailApi')
        .mockResolvedValue(page([]) as never)
      const wrapper = mount(MyAttendanceView, {
        global: { plugins: [ElementPlus, pinia, router] }
      })
      await flushPromises()

      expect(summarySpy).toHaveBeenCalledWith({
        type: '0',
        month: getCurrentYearMonth(),
        staffId: 1001
      })
      expect(detailSpy).toHaveBeenCalledWith({
        type: '1',
        month: getCurrentYearMonth(),
        staffId: 1001
      })
      const summaryCall = summarySpy.mock.calls.at(-1)?.[0] as Record<string, unknown>
      expect(summaryCall).not.toHaveProperty('pageNo')
      expect(summaryCall).not.toHaveProperty('pageSize')
      // 双表同屏：汇总表与打卡明细矩阵同时渲染，无视图切换与分页
      expect(wrapper.text()).toContain('张三')
      expect(wrapper.text()).toContain('姓名')
      expect(wrapper.find('.el-pagination').exists()).toBe(false)
      wrapper.unmount()
    })

    it('月份切换后重新同时请求两个接口（旧 changeFields 行为，经组合层验证）', async () => {
      const summarySpy = vi
        .spyOn(attendanceApi, 'pageMonthAttendanceSummaryApi')
        .mockResolvedValue(page([]) as never)
      const detailSpy = vi
        .spyOn(attendanceApi, 'pageMonthAttendanceDetailApi')
        .mockResolvedValue(page([]) as never)
      // staffId 经解析函数在请求时动态读取（修复 setup 一次性取值缺陷）
      let currentStaffId: number | string | undefined = 1001
      const { loadAll } = useMyAttendance({ getStaffId: () => currentStaffId })

      await loadAll()
      expect(summarySpy).toHaveBeenCalledWith({
        type: '0',
        month: getCurrentYearMonth(),
        staffId: 1001
      })
      expect(detailSpy).toHaveBeenCalledWith({
        type: '1',
        month: getCurrentYearMonth(),
        staffId: 1001
      })

      // 月份切换（旧 changeFields：重置列缓存后重新请求两个接口）
      currentStaffId = 2002
      await loadAll()
      expect(detailSpy).toHaveBeenLastCalledWith({
        type: '1',
        month: getCurrentYearMonth(),
        staffId: 2002
      })
      const lastDetailCall = detailSpy.mock.calls.at(-1)?.[0] as Record<string, unknown>
      expect(lastDetailCall).not.toHaveProperty('pageNo')
      expect(lastDetailCall).not.toHaveProperty('pageSize')
    })
  })

  describe('加班评优假录入（CrmVacationEditView，holType 必选与导出 preCheck）', () => {
    let router: Router

    beforeEach(() => {
      router = createTestRouter()
      vi.spyOn(attendanceApi, 'pageOvertimeVacationRecordApi').mockResolvedValue(page([]) as never)
      vi.spyOn(attendanceApi, 'saveHolidayRecordApi').mockResolvedValue(undefined as never)
      vi.spyOn(attendanceApi, 'removeHolidayRecordApi').mockResolvedValue(undefined as never)
      vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
      vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    })

    it('旧 checkData 回归：未选休假类型时校验返回「请选择假期类型！」', () => {
      const form = createHolidayRecordFormModel({
        staffId: 1001,
        holType: '',
        holDay: 1,
        cutOffDate: '2026-12-31'
      })
      expect(validateOvertimeRecordForm(form)).toBe('请选择假期类型！')
      // 补齐假期类型后通过
      form.holType = 1
      expect(validateOvertimeRecordForm(form)).toBe('')
    })

    it('编辑回填把 cutOffDate 归一化为 YYYY-MM-DD（旧 VacationEdit.vue:496-505）', async () => {
      // 行数据 cutOffDate 为后端毫秒时间戳（java.util.Date 序列化形态）
      vi.mocked(attendanceApi.pageOvertimeVacationRecordApi).mockResolvedValue(
        page([
          {
            seqId: 9,
            staffId: 1001,
            staffName: '张三',
            orgName: '工程部',
            holType: 1,
            holDay: 1.5,
            remark: '备注',
            cutOffDate: new Date('2026-12-31T12:00:00').getTime(),
            editDate: new Date('2026-01-02T12:00:00').getTime()
          }
        ]) as never
      )
      const wrapper = mount(CrmVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      await editBtn?.trigger('click')
      await flushPromises()

      // 弹窗日期输入框必须显示归一化后的 yyyy-MM-dd（el-date-picker value-format='YYYY-MM-DD'
      // 经 dayjs(val,'YYYY-MM-DD') 解析，毫秒时间戳会解析失败渲染空白）
      const dialog = Array.from(document.querySelectorAll<HTMLElement>('.el-dialog')).find((node) =>
        node.textContent?.includes('修改假期录入')
      ) as HTMLElement
      expect(dialog).toBeTruthy()
      const dateInput = dialog.querySelector<HTMLInputElement>('.el-date-editor input')
      expect(dateInput?.value).toBe('2026-12-31')
      wrapper.unmount()
    })

    it('编辑回填：cutOffDate 为空串时按旧口径兜底为编辑当年 12-31', async () => {
      vi.mocked(attendanceApi.pageOvertimeVacationRecordApi).mockResolvedValue(
        page([
          {
            seqId: 10,
            staffId: 1002,
            staffName: '李四',
            holType: 0,
            holDay: 1,
            cutOffDate: '',
            editDate: new Date('2025-03-08T12:00:00').getTime()
          }
        ]) as never
      )
      const wrapper = mount(CrmVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      await editBtn?.trigger('click')
      await flushPromises()

      const dialog = Array.from(document.querySelectorAll<HTMLElement>('.el-dialog')).find((node) =>
        node.textContent?.includes('修改假期录入')
      ) as HTMLElement
      const dateInput = dialog.querySelector<HTMLInputElement>('.el-date-editor input')
      expect(dateInput?.value).toBe('2025-12-31')
      wrapper.unmount()
    })

    it('编辑保存载荷 cutOffDate 仍为毫秒时间戳（旧 VacationEdit.vue:431 口径不变）', async () => {
      vi.mocked(attendanceApi.pageOvertimeVacationRecordApi).mockResolvedValue(
        page([
          {
            seqId: 11,
            staffId: 1003,
            staffName: '王五',
            holType: 1,
            holDay: 1.5,
            cutOffDate: new Date('2026-12-31T12:00:00').getTime(),
            editDate: new Date('2026-01-02T12:00:00').getTime()
          }
        ]) as never
      )
      const wrapper = mount(CrmVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()

      const editBtn = wrapper.findAll('button').find((btn) => btn.text()?.trim() === '编辑')
      await editBtn?.trigger('click')
      await flushPromises()
      const dialog = Array.from(document.querySelectorAll<HTMLElement>('.el-dialog')).find((node) =>
        node.textContent?.includes('修改假期录入')
      ) as HTMLElement
      const confirmBtn = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
        (node) => node.textContent?.trim() === '确定'
      )
      await new DOMWrapper(confirmBtn as HTMLButtonElement).trigger('click')
      await flushPromises()

      // 归一化后的 'yyyy-MM-dd' 保存时再转毫秒（buildHolidayRecordPayload），与旧页一致
      expect(vi.mocked(attendanceApi.saveHolidayRecordApi)).toHaveBeenCalledWith(
        expect.objectContaining({
          seqId: 11,
          staffId: 1003,
          holType: 1,
          cutOffDate: new Date('2026-12-31').getTime()
        })
      )
      wrapper.unmount()
    })

    it('旧 checkData 回归：员工/天数/截止日期逐项拦截', () => {
      expect(validateOvertimeRecordForm(createHolidayRecordFormModel())).toBe('员工必选')
      expect(
        validateOvertimeRecordForm(
          createHolidayRecordFormModel({ staffId: 1, holType: 1, holDay: '', cutOffDate: '' })
        )
      ).toBe('休假天数必须大于0')
      expect(
        validateOvertimeRecordForm(
          createHolidayRecordFormModel({ staffId: 1, holType: 1, holDay: 1, cutOffDate: '' })
        )
      ).toBe('请填写有效截止日期！')
    })

    it('导出前执行 preCheck：起止日期未成对选择时中止下载并提示', async () => {
      const downloadSpy = vi
        .spyOn(attendanceApi, 'downloadOvertimeVacationRecordApi')
        .mockResolvedValue({ blob: new Blob(), filename: 'x.xls' })
      const wrapper = mount(CrmVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      // 仅填起始日期（旧 VacationEdit.vue:523-533 preCheck 场景）
      const datePickers = wrapper.findAll('.el-date-editor')
      await datePickers[0].find('input').setValue('2026-01-01')
      await flushPromises()
      const exportBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('导出'))
      await exportBtn?.trigger('click')
      await flushPromises()
      expect(vi.mocked(ElMessage.warning)).toHaveBeenCalledWith('请完整选择查询时间范围！')
      expect(downloadSpy).not.toHaveBeenCalled()
      wrapper.unmount()
    })

    it('起止日期成对时导出放行', async () => {
      const downloadSpy = vi
        .spyOn(attendanceApi, 'downloadOvertimeVacationRecordApi')
        .mockResolvedValue({ blob: new Blob(), filename: 'x.xls' })
      const wrapper = mount(CrmVacationEditView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      const datePickers = wrapper.findAll('.el-date-editor')
      await datePickers[0].find('input').setValue('2026-01-01')
      await datePickers[1].find('input').setValue('2026-01-31')
      await flushPromises()
      const exportBtn = wrapper.findAll('button').find((btn) => btn.text()?.includes('导出'))
      await exportBtn?.trigger('click')
      await flushPromises()
      expect(downloadSpy).toHaveBeenCalledTimes(1)
      wrapper.unmount()
    })
  })

  describe('考勤入口（AttendanceIndexView）', () => {
    it('渲染三个个人考勤/假期快捷入口', async () => {
      const router = createTestRouter()
      await router.push('/attendance/index')
      const wrapper = mount(AttendanceIndexView, { global: { plugins: [ElementPlus, router] } })
      await flushPromises()
      expect(wrapper.text()).toContain('我的考勤打卡记录')
      expect(wrapper.text()).toContain('我的假期')
      expect(wrapper.text()).toContain('我的休假记录')

      const card = wrapper.find('.entry-card')
      await card.trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/vacation/MyAttendance')
      wrapper.unmount()
    })
  })
})
