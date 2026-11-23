import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import {
  normalizeTimeValue,
  buildSysLogQuery,
  buildFileOperationRecordQuery,
  buildFileAccessReqQuery,
  buildBidOpenManQuery,
  buildBidOpenStaffQuery,
  formatLogTypeName,
  formatFileOperationType,
  formatFileAccessStatus,
  canHandleFileAccess,
  formatFileAccessType,
  formatIsHeadOrg,
  collectBidOpenSeqIds,
  checkBidOpenBatchOption,
  validateBidOpenStaffForm
} from '@/modules/system/audit-bid/composables/auditBidPure'
import type { LogTypeDictItem } from '@/api/system/auditBid'
import type { BidOpenStaffFormModel } from '@/modules/system/audit-bid/types'

describe('时间值归一化 normalizeTimeValue（T-0017）', () => {
  it('Date 格式化为 YYYY-MM-DD HH:mm:ss 并补零', () => {
    expect(normalizeTimeValue(new Date(2024, 0, 5, 9, 8, 7))).toBe('2024-01-05 09:08:07')
    expect(normalizeTimeValue(new Date(2024, 10, 23, 13, 45, 59))).toBe('2024-11-23 13:45:59')
  })

  it('非空字符串 trim 后原样返回', () => {
    expect(normalizeTimeValue('  2024-01-05 09:08:07  ')).toBe('2024-01-05 09:08:07')
    expect(normalizeTimeValue('2024-01-05')).toBe('2024-01-05')
  })

  it('null / undefined / 空串返回空串', () => {
    expect(normalizeTimeValue(null)).toBe('')
    expect(normalizeTimeValue(undefined)).toBe('')
    expect(normalizeTimeValue('')).toBe('')
  })

  it('其他类型（含 number）无旧版依据，按空值处理', () => {
    expect(normalizeTimeValue(1704403200000)).toBe('')
  })
})

describe('查询参数构造 build*Query（T-0017）', () => {
  it('buildSysLogQuery 归一化起止时间并透传其余字段', () => {
    const query = buildSysLogQuery({
      pageNo: 2,
      pageSize: 20,
      entId: '',
      userName: '张三',
      logType: '3',
      operation: '登录',
      startTime: ' 2024-01-05 00:00:00 ',
      endTime: '',
      state: ''
    })
    expect(query).toEqual({
      pageNo: 2,
      pageSize: 20,
      entId: '',
      userName: '张三',
      logType: '3',
      operation: '登录',
      startTime: '2024-01-05 00:00:00',
      endTime: '',
      state: ''
    })
  })

  it('buildFileOperationRecordQuery 的 clientType 缺失时兜底为空串（LI-078）', () => {
    const query = buildFileOperationRecordQuery({
      pageNo: 1,
      staffName: '李四',
      startTime: '2024-01-05 00:00:00',
      endTime: '2024-01-06 00:00:00'
    })
    expect(query.clientType).toBe('')
    expect(query.startTime).toBe('2024-01-05 00:00:00')
    expect(query.endTime).toBe('2024-01-06 00:00:00')
    expect(query.staffName).toBe('李四')
  })

  it('buildFileOperationRecordQuery 保留已选 clientType（web / applet）', () => {
    expect(buildFileOperationRecordQuery({ clientType: 'web' }).clientType).toBe('web')
    expect(buildFileOperationRecordQuery({ clientType: 'applet' }).clientType).toBe('applet')
    expect(buildFileOperationRecordQuery({ clientType: '' }).clientType).toBe('')
  })

  it('buildFileAccessReqQuery 归一化起止时间并透传筛选项', () => {
    const query = buildFileAccessReqQuery({
      pageNo: 1,
      requesterName: '王五',
      fileName: '合同.pdf',
      authorized: '0',
      accessType: '1',
      startTime: ' 2024-02-01 08:00:00 ',
      endTime: asDirtyBackendPayload<string>(null)
    })
    expect(query).toEqual({
      pageNo: 1,
      requesterName: '王五',
      fileName: '合同.pdf',
      authorized: '0',
      accessType: '1',
      startTime: '2024-02-01 08:00:00',
      endTime: ''
    })
  })

  it('buildBidOpenManQuery 的 deleteMark 兜底 0、isHeadOrg 兜底 null', () => {
    expect(buildBidOpenManQuery({ pageNo: 1, staffName: '赵六' })).toEqual({
      pageNo: 1,
      staffName: '赵六',
      deleteMark: 0,
      isHeadOrg: null
    })
    expect(buildBidOpenManQuery({ isHeadOrg: '1', deleteMark: 0 })).toEqual({
      isHeadOrg: '1',
      deleteMark: 0
    })
    expect(buildBidOpenManQuery({ isHeadOrg: '0' }).isHeadOrg).toBe('0')
    expect(buildBidOpenManQuery({ isHeadOrg: null }).isHeadOrg).toBeNull()
  })

  it('buildBidOpenStaffQuery 的 pageSize 缺失兜底 5', () => {
    expect(buildBidOpenStaffQuery({ pageNo: 2, staffName: '孙七' })).toEqual({
      pageNo: 2,
      staffName: '孙七',
      pageSize: 5
    })
    expect(buildBidOpenStaffQuery({ pageSize: 10 }).pageSize).toBe(10)
    expect(buildBidOpenStaffQuery({}).pageSize).toBe(5)
  })
})

describe('日志类型字典映射 formatLogTypeName（T-0017）', () => {
  const dict: LogTypeDictItem[] = [
    { keyValue: '1', valueName: '登录' },
    { keyValue: '2', valueName: '退出' },
    { keyValue: '3', valueName: '新增' }
  ]

  it('命中时返回 valueName', () => {
    expect(formatLogTypeName(dict, '2')).toBe('退出')
    expect(formatLogTypeName(dict, 2)).toBe('退出')
  })

  it('未命中或字典为空时返回空串', () => {
    expect(formatLogTypeName(dict, '99')).toBe('')
    expect(formatLogTypeName(dict, undefined)).toBe('')
    expect(formatLogTypeName([], '1')).toBe('')
    expect(formatLogTypeName(undefined, '1')).toBe('')
    expect(formatLogTypeName(null, '1')).toBe('')
  })
})

describe('文件操作类型文案 formatFileOperationType（T-0017）', () => {
  it('0 上传 / 1 下载 / 2 预览 / 3 删除', () => {
    expect(formatFileOperationType(0)).toBe('上传')
    expect(formatFileOperationType(1)).toBe('下载')
    expect(formatFileOperationType(2)).toBe('预览')
    expect(formatFileOperationType(3)).toBe('删除')
    expect(formatFileOperationType('0')).toBe('上传')
    expect(formatFileOperationType('3')).toBe('删除')
  })

  it('其他值返回 -', () => {
    expect(formatFileOperationType(4)).toBe('-')
    expect(formatFileOperationType('x')).toBe('-')
    expect(formatFileOperationType(undefined)).toBe('-')
    expect(formatFileOperationType(null)).toBe('-')
    expect(formatFileOperationType('')).toBe('-')
  })
})

describe('文件权限申请状态与可用性（T-0017）', () => {
  it('formatFileAccessStatus 全部分支', () => {
    expect(formatFileAccessStatus(0)).toBe('未处理')
    expect(formatFileAccessStatus(1)).toBe('允许')
    expect(formatFileAccessStatus(2)).toBe('拒绝')
    expect(formatFileAccessStatus(3)).toBe('取消')
    expect(formatFileAccessStatus(4)).toBe('超时')
    expect(formatFileAccessStatus('0')).toBe('未处理')
    expect(formatFileAccessStatus(5)).toBe('-')
    expect(formatFileAccessStatus(undefined)).toBe('-')
  })

  it('canHandleFileAccess 仅 0 可处理，1/2/3/4 不可处理', () => {
    expect(canHandleFileAccess(0)).toBe(true)
    expect(canHandleFileAccess('0')).toBe(true)
    expect(canHandleFileAccess(1)).toBe(false)
    expect(canHandleFileAccess(2)).toBe(false)
    expect(canHandleFileAccess(3)).toBe(false)
    expect(canHandleFileAccess(4)).toBe(false)
    expect(canHandleFileAccess(undefined)).toBe(false)
  })

  it('P1-2c：canHandleFileAccess Jackson 空串防御——""/null 回落 false，不得 Number("")===0 误判', () => {
    expect(canHandleFileAccess('')).toBe(false)
    expect(canHandleFileAccess(null)).toBe(false)
    expect(canHandleFileAccess(0)).toBe(true)
    expect(canHandleFileAccess(1)).toBe(false)
  })

  it('formatFileAccessType 0 阅览 / 1 下载，其他 -', () => {
    expect(formatFileAccessType(0)).toBe('阅览')
    expect(formatFileAccessType(1)).toBe('下载')
    expect(formatFileAccessType('0')).toBe('阅览')
    expect(formatFileAccessType(2)).toBe('-')
    expect(formatFileAccessType(undefined)).toBe('-')
  })
})

describe('是否总公司文案 formatIsHeadOrg（T-0017）', () => {
  it('Number(value) === 1 为是，其他为否', () => {
    expect(formatIsHeadOrg(1)).toBe('是')
    expect(formatIsHeadOrg('1')).toBe('是')
    expect(formatIsHeadOrg(0)).toBe('否')
    expect(formatIsHeadOrg('0')).toBe('否')
    expect(formatIsHeadOrg(undefined)).toBe('否')
    expect(formatIsHeadOrg(null)).toBe('否')
  })
})

describe('开标人员 seqId 收集与批量校验（T-0017）', () => {
  it('collectBidOpenSeqIds 保持顺序并过滤空 seqId', () => {
    expect(
      collectBidOpenSeqIds([
        { seqId: 101 },
        { seqId: undefined },
        { seqId: 102 },
        { seqId: asDirtyBackendPayload<number>(null) },
        { seqId: '' },
        { seqId: '103' }
      ])
    ).toEqual([101, 102, '103'])
    expect(collectBidOpenSeqIds([])).toEqual([])
    expect(collectBidOpenSeqIds(undefined)).toEqual([])
    expect(collectBidOpenSeqIds(null)).toEqual([])
  })

  it('checkBidOpenBatchOption 空选中拦截并提示', () => {
    expect(checkBidOpenBatchOption([])).toEqual({
      isOk: false,
      ids: [],
      error: '请选择需要操作的信息！'
    })
    expect(checkBidOpenBatchOption(undefined)).toEqual({
      isOk: false,
      ids: [],
      error: '请选择需要操作的信息！'
    })
  })

  it('checkBidOpenBatchOption 非空选中通过并返回 seqId', () => {
    expect(checkBidOpenBatchOption([{ seqId: 101 }, { seqId: 102 }])).toEqual({
      isOk: true,
      ids: [101, 102],
      error: ''
    })
  })
})

describe('开标人员表单校验 validateBidOpenStaffForm（T-0017）', () => {
  const baseForm: BidOpenStaffFormModel = {
    staffId: 55,
    staffName: '周八',
    isHeadOrg: '1'
  }

  it('合法表单通过', () => {
    expect(validateBidOpenStaffForm(baseForm)).toEqual({ isOk: true, error: '' })
    expect(validateBidOpenStaffForm({ ...baseForm, isHeadOrg: '0' })).toEqual({
      isOk: true,
      error: ''
    })
  })

  it('staffName 为空或纯空白时拦截', () => {
    expect(validateBidOpenStaffForm({ ...baseForm, staffName: '' })).toEqual({
      isOk: false,
      error: '开标人员不能为空'
    })
    expect(validateBidOpenStaffForm({ ...baseForm, staffName: '   ' })).toEqual({
      isOk: false,
      error: '开标人员不能为空'
    })
  })

  it('isHeadOrg 为空时拦截', () => {
    expect(validateBidOpenStaffForm({ ...baseForm, isHeadOrg: '' })).toEqual({
      isOk: false,
      error: '是否总公司不能为空'
    })
    expect(
      validateBidOpenStaffForm({ ...baseForm, isHeadOrg: asDirtyBackendPayload<string>(undefined) })
    ).toEqual({ isOk: false, error: '是否总公司不能为空' })
  })
})
