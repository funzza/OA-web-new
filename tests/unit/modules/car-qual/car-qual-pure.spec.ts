/**
 * 车辆管理与企业资质管理模块纯函数单元测试 · 车辆域（任务卡 T-0025 / T-0066）
 * 覆盖：日期助手（复刻旧 util.format/formatTime/formatTimeStamp）、车辆使用查询/导出/详情回填、
 * 车辆类型参数、车辆信息校验与载荷（LI-100② 日期时间戳）、维护费用校验与记录分页、
 * 列表公共序号助手
 * 油费报销与企业资质域纯函数见 car-qual-pure-more.spec.ts
 */

import { describe, it, expect } from 'vitest'
import {
  buildCarInfoExportParams,
  buildCarInfoListParams,
  buildCarInfoSubmitPayload,
  buildCarMaintainListParams,
  buildCarMaintainParams,
  buildCarMaintainRecordQuery,
  buildCarRemoveParams,
  buildCarStateParams,
  buildCarTypeRemoveParams,
  buildCarTypeSaveParams,
  buildCarUseDetailPath,
  buildCarUseExportParams,
  buildCarUseQuery,
  buildCarUseSavePayload,
  checkDateRangeOrder,
  formatDateSafe,
  formatMaintainType,
  isCarInfoEdit,
  isCarStateDisabled,
  isCarStateEnabled,
  normalizeDateParam,
  pickCarUseDetailForm,
  toDateInputValue,
  toTimestampMs,
  validateCarInfoForm,
  validateCarTypeName,
  validateMaintainFee,
  withSerialNumbers,
  type FieldCheckResult
} from '@/modules/car-qual/composables/carQualPure'
import { CAR_INFO_FORM_DEFAULTS, createCarUseDetailForm } from '@/modules/car-qual/types'

describe('T-0025 纯函数单测：日期助手（复刻旧 util.js:117-175）', () => {
  it('formatDateSafe 兼容多形态输入', () => {
    expect(formatDateSafe('')).toBe('')
    expect(formatDateSafe(null)).toBe('')
    expect(formatDateSafe(undefined)).toBe('')
    expect(formatDateSafe('2026-01-05')).toBe('2026-01-05')
    expect(formatDateSafe('2026-01-05 13:45:30')).toBe('2026-01-05')
    expect(formatDateSafe('2026-01-05T13:45:30')).toBe('2026-01-05')
    expect(formatDateSafe('1767571200000')).toBe('2026-01-05')
    expect(formatDateSafe(new Date(2026, 0, 5))).toBe('2026-01-05')
    expect(formatDateSafe('not-a-date')).toBe('')
  })

  it('toDateInputValue 输出 el-date-picker（YYYY-MM-DD）可识别值', () => {
    expect(toDateInputValue('')).toBe('')
    expect(toDateInputValue(null)).toBe('')
    expect(toDateInputValue('2026-01-05')).toBe('2026-01-05')
    expect(toDateInputValue('2026-01-05 00:00:00')).toBe('2026-01-05')
    expect(toDateInputValue('1767571200000')).toBe('2026-01-05')
  })

  it('toTimestampMs 复刻旧 formatTimeStamp：空值空串、日期串取毫秒', () => {
    expect(toTimestampMs('')).toBe('')
    expect(toTimestampMs(null)).toBe('')
    expect(toTimestampMs('2026-01-05')).toBe(new Date('2026-01-05').getTime())
    expect(toTimestampMs(new Date(2026, 0, 5))).toBe(new Date(2026, 0, 5).getTime())
    expect(toTimestampMs('invalid')).toBe('')
  })

  it('normalizeDateParam 透传 yyyy-MM-dd 并归一其他形态', () => {
    expect(normalizeDateParam('')).toBe('')
    expect(normalizeDateParam(null)).toBe('')
    expect(normalizeDateParam('2026-01-05')).toBe('2026-01-05')
    expect(normalizeDateParam('2026-01-05 09:30:00')).toBe('2026-01-05')
    expect(normalizeDateParam(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('checkDateRangeOrder 起止互校验（旧 watch 文案）', () => {
    expect(checkDateRangeOrder('begin', '', '2026-01-05')).toEqual({ valid: true, message: '' })
    expect(checkDateRangeOrder('begin', '2026-01-05', '')).toEqual({ valid: true, message: '' })
    expect(checkDateRangeOrder('begin', '2026-01-05', '2026-01-05')).toEqual({
      valid: true,
      message: ''
    })
    const beginLate = checkDateRangeOrder('begin', '2026-01-06', '2026-01-05')
    expect(beginLate.valid).toBe(false)
    expect(beginLate.message).toBe('开始时间不能晚于结束时间')
    const endEarly = checkDateRangeOrder('end', '2026-01-06', '2026-01-05')
    expect(endEarly.valid).toBe(false)
    expect(endEarly.message).toBe('结束时间不能早于开始时间')
  })
})

describe('T-0025 纯函数单测：车辆使用情况汇总与用车详情', () => {
  it('buildCarUseQuery 组装查询参数（日期归一、分页原样）', () => {
    const params = buildCarUseQuery(
      { applyName: '张三', useType: 1, carNo: '闽A12345', begin: '2026-01-01', end: '2026-01-31' },
      { pageNum: 2, pageSize: 10 }
    )
    expect(params).toEqual({
      applyName: '张三',
      useType: 1,
      carNo: '闽A12345',
      begin: '2026-01-01',
      end: '2026-01-31',
      pageNum: 2,
      pageSize: 10
    })
  })

  it('buildCarUseQuery 缺省筛选为空串、空日期归一为空串', () => {
    const params = buildCarUseQuery({}, { pageNum: 1, pageSize: 10 })
    expect(params.applyName).toBe('')
    expect(params.useType).toBe('')
    expect(params.begin).toBe('')
    expect(params.end).toBe('')
  })

  it('buildCarUseExportParams 参数名与旧 URL 一致', () => {
    expect(
      buildCarUseExportParams({
        applyName: '张三',
        useType: 4,
        carNo: '闽A12345',
        begin: '2026-01-01',
        end: '2026-01-31'
      })
    ).toEqual({
      applyName: '张三',
      useType: 4,
      carNo: '闽A12345',
      begin: '2026-01-01',
      end: '2026-01-31'
    })
  })

  it('buildCarUseDetailPath 保留旧查询参数名 wfInstId', () => {
    expect(buildCarUseDetailPath(1001)).toBe('/car/carusedetail?wfInstId=1001')
  })

  it('pickCarUseDetailForm 合并 wfBaseMsg 与 carUse 并格式化日期', () => {
    // wfBaseMsg 额外带入一个表单外杂键（旧后端可能多返回字段），验证白名单过滤
    const wfBaseMsg = Object.assign(
      { unknownKey: 'x' },
      { wfInstId: '1001', wfTitle: '用车申请', importance: '1' }
    )
    const form = pickCarUseDetailForm({
      wfBaseMsg,
      carUse: {
        applyManName: '张三',
        applyDate: '2026-01-05 08:00:00',
        useTypeName: '正常使用',
        carNo: '闽A12345',
        destination: '福州',
        beginTime: '2026-01-06 09:00:00',
        expectBackTime: '2026-01-07 18:00:00',
        endTime: '2026-01-07 20:00:00',
        beginMiles: '1000',
        endMiles: '1200',
        miles: '200',
        useReason: '出差'
      }
    })
    expect(form.wfInstId).toBe('1001')
    expect(form.applyDate).toBe('2026-01-05')
    expect(form.beginTime).toBe('2026-01-06')
    expect(form.expectBackTime).toBe('2026-01-07')
    expect(form.endTime).toBe('2026-01-07')
    expect(form.miles).toBe('200')
    expect(form.useReason).toBe('出差')
    expect('unknownKey' in form).toBe(false)
  })

  it('pickCarUseDetailForm 空详情返回空表单', () => {
    expect(pickCarUseDetailForm(null)).toEqual({})
    expect(pickCarUseDetailForm(undefined)).toEqual({})
  })

  it('buildCarUseSavePayload 剥离展示字段并组装 wfBaseMsg（对齐旧 :373-388）', () => {
    const payload = buildCarUseSavePayload({
      wfInstId: '1001',
      wfId: '2',
      wfTitle: '用车申请',
      importance: '1',
      applyManName: '张三',
      applyDate: '2026-01-05',
      carNo: '闽A12345'
    })
    // 展示专用字段 applyManName / applyDate 一律不下发（旧 delete formInfo 语义）
    expect('applyManName' in payload.carUse).toBe(false)
    expect('applyDate' in payload.carUse).toBe(false)
    expect(payload.carUse.carNo).toBe('闽A12345')
    expect(Object.keys(payload.carUse)).not.toContain('applyManName')
    expect(Object.keys(payload.carUse)).not.toContain('applyDate')
    expect(payload.wfBaseMsg).toEqual({
      wfInstId: '1001',
      wfId: '2',
      wfTitle: '用车申请',
      importance: '1'
    })
  })
})

describe('T-0025 纯函数单测：车辆类型配置', () => {
  it('validateCarTypeName 空值拦截（旧文案）', () => {
    expect(validateCarTypeName('')).toEqual({ valid: false, message: '车辆类型名称不能为空！' })
    expect(validateCarTypeName(null)).toEqual({ valid: false, message: '车辆类型名称不能为空！' })
    expect(validateCarTypeName('轿车')).toEqual({ valid: true, message: '' })
  })

  it('保存/删除参数名与旧一致（carTypeNames/carTypeIds）', () => {
    expect(buildCarTypeSaveParams('轿车')).toEqual({ carTypeNames: '轿车' })
    expect(buildCarTypeRemoveParams(88)).toEqual({ carTypeIds: 88 })
  })
})

describe('T-0025 纯函数单测：车辆基础信息录入（LI-100② 日期时间戳）', () => {
  const validForm = {
    ...CAR_INFO_FORM_DEFAULTS,
    carNo: '闽A12345',
    vin: 'LVSHFFAC9SF123456',
    carTypeId: 88,
    annualTime: '2026-01-05',
    maintenanceTime: '2026-02-06',
    insuranceTime: '2026-03-07'
  }

  it('validateCarInfoForm 按旧规则顺序返回首条错误', () => {
    expect(validateCarInfoForm({ ...CAR_INFO_FORM_DEFAULTS }).message).toBe('车牌号不能为空')
    expect(validateCarInfoForm({ ...CAR_INFO_FORM_DEFAULTS, carNo: '闽A' }).message).toBe(
      '车架号不能为空'
    )
    expect(
      validateCarInfoForm({ ...CAR_INFO_FORM_DEFAULTS, carNo: '闽A', vin: 'VIN' }).message
    ).toBe('车辆类型不能为空')
    expect(validateCarInfoForm(validForm)).toEqual({ valid: true, message: '' })
  })

  it('isCarInfoEdit 凭 carId>0 判编辑态（对齐旧 :374）', () => {
    expect(isCarInfoEdit({ ...validForm, carId: '' })).toBe(false)
    expect(isCarInfoEdit({ ...validForm, carId: 0 })).toBe(false)
    expect(isCarInfoEdit({ ...validForm, carId: 66 })).toBe(true)
    expect(isCarInfoEdit({ ...validForm, carId: '66' })).toBe(true)
  })

  it('buildCarInfoSubmitPayload 三个日期转毫秒时间戳', () => {
    const payload = buildCarInfoSubmitPayload(validForm)
    expect(payload.annualTime).toBe(new Date('2026-01-05').getTime())
    expect(payload.maintenanceTime).toBe(new Date('2026-02-06').getTime())
    expect(payload.insuranceTime).toBe(new Date('2026-03-07').getTime())
    expect(payload.carNo).toBe('闽A12345')
    expect(payload.carTypeId).toBe(88)
  })

  it('buildCarInfoSubmitPayload 空日期为空串（旧 formatTimeStamp 空值语义）', () => {
    const payload = buildCarInfoSubmitPayload({
      ...CAR_INFO_FORM_DEFAULTS,
      carNo: '闽A',
      vin: 'VIN',
      carTypeId: 1
    })
    expect(payload.annualTime).toBe('')
    expect(payload.maintenanceTime).toBe('')
    expect(payload.insuranceTime).toBe('')
  })

  it('列表/删除/启停参数与旧一致', () => {
    expect(buildCarInfoListParams({ pageNum: 1, pageSize: 10 })).toEqual({
      carNo: '',
      vin: '',
      engineNum: '',
      certNo: '',
      pageNum: 1,
      pageSize: 10
    })
    expect(buildCarRemoveParams(66)).toEqual({ carIds: 66 })
    expect(buildCarStateParams(66)).toEqual({ carId: 66 })
    expect(
      buildCarMaintainListParams(
        { carNo: '闽A', vin: 'VIN', engineNum: 'E1', certNo: 'C1' },
        { pageNum: 2, pageSize: 10 }
      )
    ).toEqual({ carNo: '闽A', vin: 'VIN', engineNum: 'E1', certNo: 'C1', pageNum: 2, pageSize: 10 })
    expect(buildCarInfoExportParams({ carNo: '闽A', vin: 'VIN' })).toEqual({
      carNo: '闽A',
      vin: 'VIN',
      engineNum: '',
      certNo: ''
    })
  })
})

describe('T-0025 纯函数单测：车辆基础信息维护', () => {
  it('validateMaintainFee 空值与负数拦截（旧 :273-283 文案）', () => {
    expect(validateMaintainFee('')).toEqual({ valid: false, message: '维护费用不能为空！' })
    expect(validateMaintainFee(null)).toEqual({ valid: false, message: '维护费用不能为空！' })
    expect(validateMaintainFee('-1')).toEqual({ valid: false, message: '维护费用不能小于0！' })
    expect(validateMaintainFee('0')).toEqual({ valid: true, message: '' })
    expect(validateMaintainFee('128.5')).toEqual({ valid: true, message: '' })
  })

  it('buildCarMaintainParams 费用 parseFloat（对齐旧 :278,284-287）', () => {
    expect(buildCarMaintainParams(66, 2, '128.50')).toEqual({
      carId: 66,
      maintainType: 2,
      maintainFee: 128.5
    })
  })

  it('buildCarMaintainRecordQuery 分页参数为 pageNo（后端 :550-551）', () => {
    expect(buildCarMaintainRecordQuery(66, { pageNo: 2, pageSize: 5 })).toEqual({
      carId: 66,
      pageSize: 5,
      pageNo: 2
    })
  })

  it('formatMaintainType 中文映射（旧 :89-93）', () => {
    expect(formatMaintainType(1)).toBe('维修')
    expect(formatMaintainType(2)).toBe('保养')
    expect(formatMaintainType(3)).toBe('年检')
    expect(formatMaintainType(9)).toBe('')
  })
})

describe('T-0025 纯函数单测：列表公共', () => {
  it('withSerialNumbers 生成序号且不修改入参', () => {
    const source = [{ carNo: '闽A' }, { carNo: '闽B' }]
    const result = withSerialNumbers(source)
    expect(result.map((item) => item.serialNum)).toEqual([1, 2])
    expect('serialNum' in source[0]).toBe(false)
    expect(withSerialNumbers(null)).toEqual([])
  })
})

describe('T-0025 纯函数单测：校验结果类型契约', () => {
  it('FieldCheckResult 结构稳定', () => {
    const result: FieldCheckResult = { valid: true, message: '' }
    expect(result.valid).toBe(true)
  })
})

describe("T-0066 返工项 1 纯函数：车辆状态显式判空（Jackson null -> '' 防御）", () => {
  it('isCarStateEnabled 仅 state=1 为真，空串/null/缺省一律 false', () => {
    expect(isCarStateEnabled(1)).toBe(true)
    expect(isCarStateEnabled('1')).toBe(true)
    expect(isCarStateEnabled(0)).toBe(false)
    expect(isCarStateEnabled('')).toBe(false)
    expect(isCarStateEnabled(null)).toBe(false)
    expect(isCarStateEnabled(undefined)).toBe(false)
  })

  it('isCarStateDisabled 仅 state=0 为真，空串不得误判为停用', () => {
    // 修复前 Number('') === 0 === CAR_STATE_DISABLED 恒真，空状态错显「启用」按钮
    expect(isCarStateDisabled(0)).toBe(true)
    expect(isCarStateDisabled('0')).toBe(true)
    expect(isCarStateDisabled(1)).toBe(false)
    expect(isCarStateDisabled('')).toBe(false)
    expect(isCarStateDisabled(null)).toBe(false)
    expect(isCarStateDisabled(undefined)).toBe(false)
  })
})

describe('T-0066 返工项 2 纯函数：用车详情表单全量初始值工厂', () => {
  it('createCarUseDetailForm 覆盖旧 carUseDetail.vue:123-225 全部 19 个表单字段', () => {
    // importance 为数值语义字段，旧 :138-140 初值为 '1'；其余一律 ''
    expect(createCarUseDetailForm()).toEqual({
      wfInstId: '',
      wfId: '',
      wfTitle: '',
      importance: '1',
      applyMan: '',
      applyManName: '',
      applyDate: '',
      useType: '',
      useTypeName: '',
      carId: '',
      carNo: '',
      destination: '',
      beginTime: '',
      expectBackTime: '',
      endTime: '',
      beginMiles: '',
      endMiles: '',
      miles: '',
      useReason: ''
    })
    expect(Object.keys(createCarUseDetailForm())).toHaveLength(19)
  })

  it('createCarUseDetailForm 每次返回全新对象（就地改写不污染后续重置）', () => {
    const first = createCarUseDetailForm()
    first.useReason = '出差'
    first.importance = '3'
    expect(createCarUseDetailForm().useReason).toBe('')
    expect(createCarUseDetailForm().importance).toBe('1')
  })
})
