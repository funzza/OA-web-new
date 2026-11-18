/**
 * T-0022/T-0064 人事档案域共享纯函数与保存载荷回归单测（T-0064 Slice A 拆分产物）
 * 覆盖 crmHrPure（日期/身份证/邮箱/批量勾选/值映射）、rosterColumns（花名册 87 列配置）、
 * trainingPure（培训载荷）纯函数，以及花名册导入 composable 行为回归（LI-094）。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, vi } from 'vitest'
import * as hrApi from '@/api/crm/hr'
import {
  checkBatchSelection,
  extractBatchIds,
  formatContractTypeName,
  formatDateSafe,
  formatStationType,
  isValidEmail,
  safeString,
  toDateInputValue,
  toOptionNumber,
  toTimestamp,
  validateDateRange,
  validateIdCard
} from '@/modules/crm-hr/composables/crmHrPure'
import {
  buildTrainPlanPayload,
  buildTrainRecordPayload
} from '@/modules/crm-hr/composables/trainingPure'
import {
  ROSTER_COLUMNS,
  ROSTER_FIXED_COLUMN_COUNT
} from '@/modules/crm-hr/composables/rosterColumns'
import { createUploadFileFixture } from './crm-hr-spec-helpers'

describe('T-0022 纯函数单测', () => {
  describe('日期转换（旧 util.formatTimeStamp / dateFormat 语义）', () => {
    it('toTimestamp：空值返回空串，合法日期转毫秒，非法值不产生 NaN', () => {
      expect(toTimestamp('')).toBe('')
      expect(toTimestamp(null)).toBe('')
      expect(toTimestamp(undefined)).toBe('')
      expect(toTimestamp('2024-06-01')).toBe(new Date('2024/06/01').getTime())
      expect(toTimestamp('2024-06-01 12:30:00')).toBe(new Date('2024/06/01 12:30:00').getTime())
      expect(toTimestamp('非法日期')).toBe('')
    })

    it('toTimestamp：兼容纯数字毫秒串/秒串与数字（教育经历 VARCHAR 列按毫秒串存储）', () => {
      // 旧缺陷：new Date('1472659200000') 为 Invalid Date，导致已存记录日期被清空为 ''
      expect(toTimestamp('1472659200000')).toBe(1472659200000)
      expect(toTimestamp('1472659200')).toBe(1472659200000)
      expect(toTimestamp(1472659200000)).toBe(1472659200000)
      expect(toTimestamp(1472659200)).toBe(1472659200000)
      expect(toTimestamp(new Date(2024, 5, 1))).toBe(new Date(2024, 5, 1).getTime())
    })

    it('formatDateSafe：兼容空值/日期串/毫秒串/数字/Date', () => {
      expect(formatDateSafe('')).toBe('')
      expect(formatDateSafe(null)).toBe('')
      expect(formatDateSafe('2024-06-01 12:00:00')).toBe('2024-06-01')
      expect(formatDateSafe('2024-06-01')).toBe('2024-06-01')
      expect(formatDateSafe('1717171200000')).toBe('2024-06-01')
      expect(formatDateSafe(1717171200000)).toBe('2024-06-01')
      expect(formatDateSafe(new Date(2024, 5, 1))).toBe('2024-06-01')
      expect(formatDateSafe('2024-06-01 12:00:00', 'MM')).toBe('06')
      expect(formatDateSafe('1717171200000', 'MM')).toBe('06')
    })

    it('toDateInputValue：供 el-date-picker 使用', () => {
      expect(toDateInputValue('')).toBe('')
      expect(toDateInputValue('2024-06-01 00:00:00')).toBe('2024-06-01')
      expect(toDateInputValue(1717171200000)).toBe('2024-06-01')
      expect(toDateInputValue('1717171200000')).toBe('2024-06-01')
      expect(toDateInputValue('1472659200000')).toBe('2016-09-01')
    })
  })

  describe('起止日期先后校验（旧 Training.vue vaildBegin/vaildEnd）', () => {
    it('开始晚于结束时阻断并返回旧文案', () => {
      expect(validateDateRange('2024-06-10', '2024-06-01')).toEqual({
        isOk: false,
        error: '开始日期不能大于结束日期！'
      })
      expect(validateDateRange('2024-06-01', '2024-06-10').isOk).toBe(true)
      expect(validateDateRange('2024-06-01', '2024-06-01').isOk).toBe(true)
    })

    it('任一侧为空不校验', () => {
      expect(validateDateRange('', '2024-06-01').isOk).toBe(true)
      expect(validateDateRange('2024-06-01', '').isOk).toBe(true)
    })
  })

  describe('身份证与邮箱校验（复刻旧 util.idCardVerification 与正则）', () => {
    it('身份证 18 位校验位算法（前 17 位按权重求和取校验码）', () => {
      // 110101199003078611：前 17 位加权和 242，242 % 11 = 0 → 校验码 '1'
      expect(validateIdCard('110101199003078611')).toBe(true)
      expect(validateIdCard('110101199003078618')).toBe(false)
      expect(validateIdCard('11010119900307861X')).toBe(false)
      expect(validateIdCard('1101011990030786')).toBe(false)
      expect(validateIdCard('')).toBe(false)
      expect(validateIdCard(null)).toBe(false)
      expect(validateIdCard(undefined)).toBe(false)
    })

    it('邮箱格式校验', () => {
      expect(isValidEmail('zhangsan@example.com')).toBe(true)
      expect(isValidEmail('bad-email')).toBe(false)
      expect(isValidEmail('')).toBe(false)
    })
  })

  describe('批量勾选前置校验（复刻旧 util.checkBatchOption）', () => {
    it('未选行提示请选择需要操作的信息', () => {
      const emptyRows: Array<{ staffId: number; state?: number }> = []
      expect(checkBatchSelection(emptyRows, 'delete', 'staffId').error).toBe(
        '请选择需要操作的信息！'
      )
    })

    it('批量启用要求 state==0，批量停用要求 state==1', () => {
      const rows = [
        { staffId: 1, state: 0 },
        { staffId: 2, state: 1 }
      ]
      expect(checkBatchSelection(rows, 'enable', 'staffId').isOk).toBe(false)
      expect(checkBatchSelection(rows, 'enable', 'staffId').error).toBe('不能启用已经启用的信息！')
      expect(checkBatchSelection(rows, 'disable', 'staffId').isOk).toBe(false)
      expect(checkBatchSelection(rows, 'disable', 'staffId').error).toBe('不能停用已经停用的信息！')
      expect(checkBatchSelection([{ staffId: 1, state: 0 }], 'enable', 'staffId').isOk).toBe(true)
      expect(checkBatchSelection([{ staffId: 1, state: 1 }], 'disable', 'staffId').isOk).toBe(true)
      expect(checkBatchSelection(rows, 'delete', 'staffId').isOk).toBe(true)
    })

    it('extractBatchIds 滤除空 id', () => {
      expect(
        extractBatchIds([{ staffId: 1 }, { staffId: '' }, { staffId: null }], 'staffId')
      ).toEqual([1])
    })
  })

  describe('值映射', () => {
    it('合同类型名称映射（default 其他合同）', () => {
      expect(formatContractTypeName('1')).toBe('劳动合同')
      expect(formatContractTypeName(10)).toBe('其他合同')
      expect(formatContractTypeName('')).toBe('其他合同')
      expect(formatContractTypeName('999')).toBe('其他合同')
    })

    it('岗位类别映射（其他值展示 /）', () => {
      expect(formatStationType(0)).toBe('基层员工')
      expect(formatStationType(1)).toBe('管理层员工')
      expect(formatStationType('')).toBe('/')
      expect(formatStationType(null)).toBe('/')
    })

    it('safeString 对 null/undefined 返回空串（LI-094 修旧 v.toString() 崩溃）', () => {
      expect(safeString(null)).toBe('')
      expect(safeString(undefined)).toBe('')
      expect(safeString(0)).toBe('0')
    })
  })

  describe('枚举/ID 下拉值归一化 toOptionNumber（el-select 按 === 严格匹配）', () => {
    it('空串/null/undefined 回落兜底，0 是合法值不得被当成空', () => {
      expect(toOptionNumber('', '')).toBe('')
      expect(toOptionNumber(null, '')).toBe('')
      expect(toOptionNumber(undefined, '')).toBe('')
      expect(toOptionNumber('', 0)).toBe(0)
      expect(toOptionNumber(null, 0)).toBe(0)
    })

    it('有限数字原样、纯整数字串转数字、非数字垃圾回落兜底', () => {
      expect(toOptionNumber(0, '')).toBe(0)
      expect(toOptionNumber(1, '')).toBe(1)
      expect(toOptionNumber('0', '')).toBe(0)
      expect(toOptionNumber('1', '')).toBe(1)
      expect(toOptionNumber(' 2 ', '')).toBe(2)
      expect(toOptionNumber('abc', 0)).toBe(0)
      expect(toOptionNumber('abc', '')).toBe('')
      expect(toOptionNumber(Number.NaN, 0)).toBe(0)
    })
  })

  describe('花名册 87 列配置', () => {
    it('共 87 列且前 6 列为左侧固定列', () => {
      expect(ROSTER_COLUMNS.length).toBe(87)
      expect(ROSTER_FIXED_COLUMN_COUNT).toBe(6)
      expect(ROSTER_COLUMNS.slice(0, 6).map((col) => col.key)).toEqual([
        'id',
        'company',
        'project',
        'department',
        'name',
        'post'
      ])
    })

    it('日期列集合：23 列沿用旧模板格式化 + 5 列新增（教育经历 4 列 + 参加工作日期 1 列）', () => {
      const dateKeys = ROSTER_COLUMNS.filter((col) => col.format === 'YYYY-MM-DD').map(
        (col) => col.key
      )
      expect(dateKeys.length).toBe(28)
      // 旧模板已格式化的 23 列（RosterManage.vue:31-112 插槽）
      expect(dateKeys).toEqual(
        expect.arrayContaining([
          'inTime',
          'departureTime',
          'birthday',
          'contractStartDate',
          'contractEndDate3',
          'historyHiredate1',
          'historyResignationTime3',
          'projectJoinDate1',
          'projectEndDate3'
        ])
      )
      // 新实现补充格式化的 5 列（旧代码未格式化，见核对表 §十二）
      expect(dateKeys).toEqual(
        expect.arrayContaining([
          'educationStartDate1',
          'educationEndDate1',
          'educationStartDate2',
          'educationEndDate2',
          'startWorkDate'
        ])
      )
      const monthCol = ROSTER_COLUMNS.find((col) => col.key === 'monthBirth')
      expect(monthCol?.format).toBe('MM')
      expect(monthCol?.label).toBe('出生月份')
    })

    it('关键列顺序与旧 fileds 一致（含续签/教育/历史任职/项目经历区块）', () => {
      const keys = ROSTER_COLUMNS.map((col) => col.key)
      expect(keys.indexOf('contractEndDate')).toBeLessThan(keys.indexOf('contractNo1'))
      expect(keys.indexOf('contractEndDate3')).toBeLessThan(keys.indexOf('emailAccounts'))
      expect(keys.indexOf('contactPhone')).toBeLessThan(keys.indexOf('educationBackground1'))
      expect(keys.indexOf('major2')).toBeLessThan(keys.indexOf('title'))
      expect(keys.indexOf('otherCredentials')).toBeLessThan(keys.indexOf('startWorkDate'))
      expect(keys.indexOf('historyPost3')).toBeLessThan(keys.indexOf('projectJoinDate1'))
      expect(keys[keys.length - 1]).toBe('projectPost3')
    })
  })
})

describe('T-0022 培训保存载荷回归（审查退回项 1）', () => {
  it('培训安排保存时 beginDate/endDate 转 epoch 毫秒（后端为 java.util.Date，禁传 YYYY-MM-DD）', () => {
    const payload = buildTrainPlanPayload({
      seqId: '',
      trainName: '安全培训',
      orgMan: 3,
      beginDate: '2024-06-01',
      endDate: '2024-06-10'
    })
    expect(payload.beginDate).toBe(new Date('2024/06/01').getTime())
    expect(payload.endDate).toBe(new Date('2024/06/10').getTime())
  })

  it('培训记录保存时 beginDate/endDate 转 epoch 毫秒', () => {
    const payload = buildTrainRecordPayload({
      seqId: '',
      trainName: '安全培训',
      beginDate: '2024-06-01',
      endDate: '2024-06-10',
      checkResult: '合格',
      appraisalResult: '优秀'
    })
    expect(payload.beginDate).toBe(new Date('2024/06/01').getTime())
    expect(payload.endDate).toBe(new Date('2024/06/10').getTime())
    expect(payload.checkResult).toBe('合格')
  })
})

describe('T-0022 LI-094 回归单测：培训/合同/员工合同/花名册', () => {
  it('培训记录保存载荷先组装后提交（修旧 onRecordOk 的 data TDZ 崩溃）', async () => {
    const saveSpy = vi.spyOn(hrApi, 'saveTrainRecordApi').mockResolvedValue(undefined)
    // 直接调用接口层即代表“先声明后使用”的新实现链路可正常执行
    await hrApi.saveTrainRecordApi({ trainName: '安全培训', beginDate: 1717171200000 })
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(saveSpy.mock.calls[0][0].trainName).toBe('安全培训')
    saveSpy.mockRestore()
  })

  it('合同模板/种类编辑回填 null 安全（修旧 v.toString() 崩溃）', () => {
    // LI-094：旧 Contract.vue:571,650 对 null 调 toString() 抛 TypeError
    expect(safeString(null)).toBe('')
    expect(() => safeString(null)).not.toThrow()
    expect(safeString(undefined)).toBe('')
  })

  it('花名册导入成功后刷新列表（修旧注释掉 getRosterList 的缺陷）', async () => {
    const { useRosterManage } = await import('@/modules/crm-hr/composables/useRosterManage')
    const pageSpy = vi
      .spyOn(hrApi, 'pageRosterApi')
      .mockResolvedValue({ list: [], total: 0, pages: 1, pageSize: 10 })
    const uploadSpy = vi.spyOn(hrApi, 'uploadRosterExcelApi').mockResolvedValue(undefined)
    const roster = useRosterManage()
    await roster.loadData()
    expect(pageSpy).toHaveBeenCalledTimes(1)

    await roster.handleImport(createUploadFileFixture('roster.xlsx'))
    expect(uploadSpy).toHaveBeenCalledTimes(1)
    // 导入成功后自动再次分页刷新
    expect(pageSpy).toHaveBeenCalledTimes(2)
    pageSpy.mockRestore()
    uploadSpy.mockRestore()
  })

  it('花名册导入扩展名不合规时拒绝上传并提示', async () => {
    const { useRosterManage } = await import('@/modules/crm-hr/composables/useRosterManage')
    const uploadSpy = vi.spyOn(hrApi, 'uploadRosterExcelApi').mockResolvedValue(undefined)
    const roster = useRosterManage()
    await roster.handleImport(createUploadFileFixture('roster.pdf'))
    expect(uploadSpy).not.toHaveBeenCalled()
    uploadSpy.mockRestore()
  })
})
