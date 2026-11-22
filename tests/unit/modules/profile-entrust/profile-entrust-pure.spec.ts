import { describe, it, expect } from 'vitest'
import {
  buildDatumDetailQuery,
  buildDatumFolderQuery,
  buildDatumListQuery,
  buildEntrustDeleteConfirmTip,
  buildEntrustPageQuery,
  buildEntrustStaffQuery,
  buildEntrustWfQuery,
  buildDatumDeleteConfirmTip,
  buildFiledownQuery,
  collectDatumIds,
  collectEntrustIds,
  collectWfIds,
  countSelectedWfInList,
  filterEntrustWfList,
  filterSelectableTargetFolders,
  formatDatumDetailTitle,
  formatDatumModifyTime,
  formatEntrustDate,
  hasFolderSelected,
  isAllWfSelected,
  isDateRangeValid,
  isDatumFile,
  isDatumFolder,
  normalizeDatumDate,
  resolveUploadTargetDatumId,
  toEntrustTimestamp,
  toggleAllWfIds,
  validateDatumRenameForm,
  validateEntrustForm
} from '@/modules/profile-entrust/composables/profileEntrustPure'
import { DEFAULT_ENTRUST_FORM, DEFAULT_FILEDOWN_QUERY } from '@/modules/profile-entrust/types'

describe('T-0021 纯函数单测：资料查询参数组装', () => {
  it('我的资料列表：datumName 为空时固定 upperDatumId: 0 且不发送日期字段', () => {
    const query = buildDatumListQuery({ pageNo: 1, pageSize: 10 })

    expect(query).toEqual({
      datumName: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0
    })
    // 空日期不得进入请求体：后端 DATE_FORMAT('') 得 NULL 会过滤掉全部数据
    expect('dateFrom' in query).toBe(false)
    expect('dateTo' in query).toBe(false)
    // 我的资料列表不得携带 createman（旧 paramData 无该字段）
    expect('createman' in query).toBe(false)
  })

  it('我的资料列表：datumName 非空时移除 upperDatumId 以支持全局搜索', () => {
    const query = buildDatumListQuery({
      datumName: '  招标文件  ',
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31',
      pageNo: 2,
      pageSize: 20
    })

    expect(query).toEqual({
      datumName: '  招标文件  ',
      pageNo: 2,
      pageSize: 20,
      deleteMark: 0,
      dateFrom: '2026-01-01',
      dateTo: '2026-01-31'
    })
    expect('upperDatumId' in query).toBe(false)
  })

  it('资料详细：默认与重置均携带 createman 空串（LI-089）', () => {
    expect(buildFiledownQuery({})).toEqual({
      datumName: '',
      pageNo: 1,
      pageSize: 10,
      deleteMark: 0,
      upperDatumId: 0,
      createman: ''
    })

    const filled = buildFiledownQuery({
      ...DEFAULT_FILEDOWN_QUERY,
      datumName: '合同',
      createman: '张三',
      dateFrom: '2026-02-01'
    })
    expect(filled.createman).toBe('张三')
    expect(filled.dateFrom).toBe('2026-02-01')
    expect('upperDatumId' in filled).toBe(false)
  })

  it('我的资料详情：固定 upperDatumId 为当前 datumId 且不带日期与 createman', () => {
    const query = buildDatumDetailQuery({ datumName: '图纸', pageNo: 3, pageSize: 10 }, 9527)

    expect(query).toEqual({
      datumName: '图纸',
      upperDatumId: 9527,
      pageNo: 3,
      pageSize: 10,
      deleteMark: 0
    })
    expect('dateFrom' in query).toBe(false)
    expect('createman' in query).toBe(false)
  })

  it('详情页 datumId 缺省时按 0 处理（顶层）', () => {
    expect(buildDatumDetailQuery({}).upperDatumId).toBe(0)
  })

  it('目标文件夹查询：固定 upperDatumId: 0、bidFlag: 1、deleteMark: 0，pageSize 兜底 5', () => {
    expect(buildDatumFolderQuery({})).toEqual({
      datumName: '',
      upperDatumId: 0,
      deleteMark: 0,
      bidFlag: 1,
      pageNo: 1,
      pageSize: 5
    })
    expect(buildDatumFolderQuery({ datumName: '项目', pageNo: 2 }).pageNo).toBe(2)
  })

  it('日期归一化：空值统一为空串', () => {
    expect(normalizeDatumDate(undefined)).toBe('')
    expect(normalizeDatumDate(null)).toBe('')
    expect(normalizeDatumDate('   ')).toBe('')
    expect(normalizeDatumDate(' 2026-03-05 ')).toBe('2026-03-05')
  })
})

describe('T-0021 纯函数单测：文件夹与文件判定（LI-089）', () => {
  it('统一按 bidFlag 判定：1 文件夹 / 0 文件', () => {
    expect(isDatumFolder({ bidFlag: 1 })).toBe(true)
    expect(isDatumFolder({ bidFlag: '1' })).toBe(true)
    expect(isDatumFolder({ bidFlag: 0 })).toBe(false)

    expect(isDatumFile({ bidFlag: 0 })).toBe(true)
    expect(isDatumFile({ bidFlag: '0' })).toBe(true)
    expect(isDatumFile({ bidFlag: 1 })).toBe(false)
  })

  it('不得依赖旧代码中不存在的 isFile 字段', () => {
    // 旧 myProfile/Detail.vue:56-58,186 误用 item.isFile；新实现只认 bidFlag
    // isFile 是旧前端遗留字段（后端 StmBidDatum 与 BidDatumVo 均无此列），
    // 以独立声明的旧行结构变量传入（非对象字面量，不走多余属性检查），
    // 证明运行时即便对象上挂着该残留属性，也一律按 bidFlag 判定
    const legacyRow: { datumId?: number; isFile?: boolean; bidFlag?: number | string } = {
      datumId: 1,
      isFile: true,
      bidFlag: 0
    }
    expect(isDatumFolder(legacyRow)).toBe(false)
    expect(isDatumFile(legacyRow)).toBe(true)
  })

  it('空行与异常值安全降级为文件', () => {
    expect(isDatumFolder(undefined)).toBe(false)
    expect(isDatumFolder(null)).toBe(false)
    expect(isDatumFile(undefined)).toBe(false)
    expect(isDatumFile({ bidFlag: undefined })).toBe(false)
  })

  it('铁律④：bidFlag 空串 / null / undefined 一律既非文件夹也非文件（返工核心断言）', () => {
    // 后端 Jackson2Object 全局把 JSON null 序列化为 ""（BidDatumVo.java:36 为包装类 Integer bidFlag），
    // 且 queryDatumflag（StmBidDatumMapper.xml:84-90 select * 查原表、无 bid_flag 列）运行时恒为 null -> ""；
    // 旧实现裸写 Number(row?.bidFlag) === 0 会把 Number('') === 0 的未知记录误判为普通文件
    expect(isDatumFolder({ bidFlag: '' })).toBe(false)
    expect(isDatumFile({ bidFlag: '' })).toBe(false)
    expect(isDatumFolder({ bidFlag: null })).toBe(false)
    expect(isDatumFile({ bidFlag: null })).toBe(false)
    expect(isDatumFolder({ bidFlag: undefined })).toBe(false)
    expect(isDatumFile({ bidFlag: undefined })).toBe(false)
    // 正常数值语义不得回归
    expect(isDatumFolder({ bidFlag: '1' })).toBe(true)
    expect(isDatumFolder({ bidFlag: 1 })).toBe(true)
    expect(isDatumFile({ bidFlag: '0' })).toBe(true)
    expect(isDatumFile({ bidFlag: 0 })).toBe(true)
    expect(isDatumFile({ bidFlag: 1 })).toBe(false)
  })

  it('选中行中 bidFlag 为空串的行不算文件夹（铁律④）', () => {
    expect(hasFolderSelected([{ datumId: 1, bidFlag: '' }])).toBe(false)
    // 混合场景：空串行不误判，真文件夹行仍能命中
    expect(
      hasFolderSelected([
        { datumId: 1, bidFlag: '' },
        { datumId: 2, bidFlag: 1 }
      ])
    ).toBe(true)
  })

  it('选中行含文件夹时禁用批量复制/移动到', () => {
    const rows = [
      { datumId: 1, bidFlag: 1 },
      { datumId: 2, bidFlag: 0 }
    ]
    expect(hasFolderSelected(rows)).toBe(true)
    expect(hasFolderSelected([{ datumId: 2, bidFlag: 0 }])).toBe(false)
    expect(hasFolderSelected([])).toBe(false)
    expect(hasFolderSelected(undefined)).toBe(false)
  })

  it('收集 datumId 时过滤空值并保持顺序', () => {
    expect(collectDatumIds([{ datumId: 5 }, { datumId: '' }, { datumId: 7 }, {}])).toEqual([5, 7])
    expect(collectDatumIds(undefined)).toEqual([])
  })

  it('上传目标 datumId：仅当选且仅当唯一选中项是文件夹时取其 ID，否则为 0', () => {
    expect(resolveUploadTargetDatumId([{ datumId: 11, bidFlag: 1 }])).toBe(11)
    expect(resolveUploadTargetDatumId([{ datumId: 11, bidFlag: 0 }])).toBe(0)
    expect(
      resolveUploadTargetDatumId([
        { datumId: 11, bidFlag: 1 },
        { datumId: 12, bidFlag: 1 }
      ])
    ).toBe(0)
    expect(resolveUploadTargetDatumId([])).toBe(0)
    expect(resolveUploadTargetDatumId(undefined)).toBe(0)
  })
})

describe('T-0021 纯函数单测：目标文件夹不可变过滤（LI-089）', () => {
  const folders = [
    { datumId: 1, datumName: '项目A', bidFlag: 1 },
    { datumId: 2, datumName: '项目B', bidFlag: 1 },
    { datumId: 3, datumName: '项目C', bidFlag: 1 },
    { datumId: 4, datumName: '项目D', bidFlag: 1 }
  ]

  it('剔除全部已选源文件夹，且不修改入参数组', () => {
    const source = [...folders]
    const result = filterSelectableTargetFolders(source, [1, 3])

    expect(result.map((item) => item.datumId)).toEqual([2, 4])
    // 不可变：入参未被 splice 污染（旧 DatumModal.vue:160-166 的 bug）
    expect(source.map((item) => item.datumId)).toEqual([1, 2, 3, 4])
    expect(source).toHaveLength(4)
  })

  it('连续多选源文件夹不过滤漏项', () => {
    // 旧实现 forEach 内 splice(index, index + 1) 在连续命中时会跳过后续元素
    const result = filterSelectableTargetFolders(folders, [1, 2, 3])
    expect(result.map((item) => item.datumId)).toEqual([4])
  })

  it('源文件夹为空时原样返回全部', () => {
    expect(filterSelectableTargetFolders(folders, []).map((item) => item.datumId)).toEqual([
      1, 2, 3, 4
    ])
    expect(filterSelectableTargetFolders(folders, undefined)).toHaveLength(4)
    expect(filterSelectableTargetFolders(undefined, [1])).toEqual([])
  })
})

describe('T-0021 纯函数单测：时间格式化与时间戳转换', () => {
  it('资料修改时间按 yyyy-MM-dd hh:mm:ss 展示', () => {
    expect(formatDatumModifyTime('2026-01-02 03:04:05')).toBe('2026-01-02 03:04:05')
    expect(formatDatumModifyTime('2026-01-02T03:04:05')).toBe('2026-01-02 03:04:05')
    expect(formatDatumModifyTime('2026-01-02')).toBe('2026-01-02 00:00:00')
    expect(formatDatumModifyTime('')).toBe('')
    expect(formatDatumModifyTime(undefined)).toBe('')
    expect(formatDatumModifyTime('not-a-date')).toBe('')
  })

  it('流程委托起止日期按 yyyy-MM-dd 展示', () => {
    expect(formatEntrustDate('2026-01-02 03:04:05')).toBe('2026-01-02')
    expect(formatEntrustDate('2026-01-02')).toBe('2026-01-02')
    expect(formatEntrustDate('')).toBe('')
    expect(formatEntrustDate(undefined)).toBe('')
  })

  it('新增委托提交时日期转毫秒时间戳，空值返回空串（LI-090）', () => {
    const time = toEntrustTimestamp('2026-01-02')
    expect(typeof time).toBe('number')
    expect(time).toBe(new Date('2026-01-02').getTime())
    expect(toEntrustTimestamp('')).toBe('')
    expect(toEntrustTimestamp(undefined)).toBe('')
    expect(toEntrustTimestamp('   ')).toBe('')
  })

  it('日期区间有效性：起止均非空且结束不早于开始', () => {
    expect(isDateRangeValid('2026-01-01', '2026-01-02')).toBe(true)
    expect(isDateRangeValid('2026-01-01', '2026-01-01')).toBe(true)
    expect(isDateRangeValid('2026-01-02', '2026-01-01')).toBe(false)
    // 单边为空时不判定（由必填校验负责）
    expect(isDateRangeValid('', '2026-01-01')).toBe(true)
    expect(isDateRangeValid('2026-01-01', '')).toBe(true)
  })
})

describe('T-0021 纯函数单测：流程委托查询参数组装', () => {
  it('委托分页查询：trusteeUserName 与 wfId 始终发送，空日期不发送', () => {
    expect(buildEntrustPageQuery({})).toEqual({
      trusteeUserName: '',
      wfId: '',
      pageNo: 1,
      pageSize: 10
    })
    expect('beginDate' in buildEntrustPageQuery({})).toBe(false)
    expect('endDate' in buildEntrustPageQuery({})).toBe(false)
  })

  it('委托分页查询：日期归一化后参与查询', () => {
    const query = buildEntrustPageQuery({
      beginDate: '2026-01-01',
      endDate: '2026-01-31',
      trusteeUserName: '李四',
      wfId: 88,
      pageNo: 2,
      pageSize: 20
    })
    expect(query).toEqual({
      trusteeUserName: '李四',
      wfId: 88,
      pageNo: 2,
      pageSize: 20,
      beginDate: '2026-01-01',
      endDate: '2026-01-31'
    })
  })

  it('可委托流程列表：固定 wfName 空串、state 1、deleteMark 0、pageSize 10000', () => {
    expect(buildEntrustWfQuery()).toEqual({
      wfName: '',
      state: 1,
      deleteMark: 0,
      pageNo: 1,
      pageSize: 10000
    })
  })

  it('受托人选人分页：固定 state/hasUser/deleteMark，pageSize 兜底 5', () => {
    expect(buildEntrustStaffQuery()).toEqual({
      staffName: '',
      state: 1,
      hasUser: 1,
      deleteMark: 0,
      pageNo: 1,
      pageSize: 5
    })
    expect(buildEntrustStaffQuery({ pageNo: 3 }).pageNo).toBe(3)
  })
})

describe('T-0021 纯函数单测：流程委托全选（LI-090）', () => {
  const wfList = [
    { wfId: 1, wfName: '请假流程' },
    { wfId: 2, wfName: '报销流程' },
    { wfId: 3, wfName: '用章流程' }
  ]

  it('收集 wfId 与 entrustId 时过滤空值并保持顺序', () => {
    expect(collectWfIds(wfList)).toEqual([1, 2, 3])
    expect(collectWfIds([{ wfId: '' }, {}, { wfId: 9 }])).toEqual([9])
    expect(collectWfIds(undefined)).toEqual([])
    // null 亦按空值过滤（后端可能返回 null 主键）
    expect(
      collectEntrustIds([
        { entrustId: 4 },
        { entrustId: null as unknown as number },
        { entrustId: 6 }
      ])
    ).toEqual([4, 6])
    expect(collectEntrustIds(undefined)).toEqual([])
  })

  it('全选态判定：列表为空或未全选时为假', () => {
    expect(isAllWfSelected(wfList, [1, 2, 3])).toBe(true)
    expect(isAllWfSelected(wfList, [1, 2])).toBe(false)
    expect(isAllWfSelected(wfList, [])).toBe(false)
    expect(isAllWfSelected([], [])).toBe(false)
    expect(isAllWfSelected(undefined, [1])).toBe(false)
  })

  it('全选时合并已选且不乱序、不重复', () => {
    const result = toggleAllWfIds(wfList, [3], true)
    expect(result).toEqual([3, 1, 2])
  })

  it('取消全选时仅移除本次列表内的流程，保留列表外已选', () => {
    const result = toggleAllWfIds(wfList, [1, 2, 99], false)
    expect(result).toEqual([99])
  })

  it('取消全选不修改入参数组', () => {
    const selected = [1, 2, 3]
    toggleAllWfIds(wfList, selected, false)
    expect(selected).toEqual([1, 2, 3])
  })

  it('全选/取消全选不依赖旧代码中对无 setter 计算属性的赋值', () => {
    // 旧 processEntrust/Index.vue:425 直接 this.allChecked = e 会抛错；
    // 新实现由纯函数返回新数组，调用方重新赋值给 ref
    const next = toggleAllWfIds(wfList, [], true)
    expect(next).toEqual([1, 2, 3])
  })
})

describe('T-0021 纯函数单测：流程委托表单校验（LI-090）', () => {
  const wfIds = [1, 2]

  it('全部字段合法时通过', () => {
    const result = validateEntrustForm(
      {
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        trusteeUserName: '王五',
        trusteeUserId: 66
      },
      wfIds
    )
    expect(result).toEqual({ isOk: true, error: '' })
  })

  it('委托开始时间为空被拦截', () => {
    expect(validateEntrustForm({ ...DEFAULT_ENTRUST_FORM, endDate: '2026-01-31' }, wfIds)).toEqual({
      isOk: false,
      error: '委托开始时间不能为空'
    })
  })

  it('委托结束时间为空被拦截', () => {
    expect(
      validateEntrustForm({ ...DEFAULT_ENTRUST_FORM, beginDate: '2026-01-01' }, wfIds)
    ).toEqual({
      isOk: false,
      error: '委托结束时间不能为空'
    })
  })

  it('受托人姓名为空被拦截', () => {
    expect(
      validateEntrustForm(
        { beginDate: '2026-01-01', endDate: '2026-01-31', trusteeUserName: '', trusteeUserId: 66 },
        wfIds
      )
    ).toEqual({ isOk: false, error: '委托人姓名不能为空' })
  })

  it('受托人仅填姓名未选人（trusteeUserId 为空）被拦截（LI-090 核心）', () => {
    const result = validateEntrustForm(
      {
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        trusteeUserName: '王五',
        trusteeUserId: ''
      },
      wfIds
    )
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('请选择受托人')
  })

  it('结束日期早于开始日期被拦截', () => {
    const result = validateEntrustForm(
      {
        beginDate: '2026-01-31',
        endDate: '2026-01-01',
        trusteeUserName: '王五',
        trusteeUserId: 66
      },
      wfIds
    )
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('结束日期不能小于开始日期！')
  })

  it('未选择委托流程被拦截', () => {
    const result = validateEntrustForm(
      {
        beginDate: '2026-01-01',
        endDate: '2026-01-31',
        trusteeUserName: '王五',
        trusteeUserId: 66
      },
      []
    )
    expect(result.isOk).toBe(false)
    expect(result.error).toBe('请选择需要委托的流程')
  })

  it('表单为空对象时安全拦截', () => {
    expect(validateEntrustForm(null, wfIds).isOk).toBe(false)
  })
})

describe('T-0021 纯函数单测：资料重命名与删除确认文案', () => {
  it('资料名必填', () => {
    expect(validateDatumRenameForm({ datumId: 1, toName: '新名称' })).toEqual({
      isOk: true,
      error: ''
    })
    expect(validateDatumRenameForm({ datumId: 1, toName: '   ' })).toEqual({
      isOk: false,
      error: '请输入资料名'
    })
    expect(validateDatumRenameForm(undefined).isOk).toBe(false)
  })

  it('删除确认文案区分单条与批量', () => {
    expect(buildDatumDeleteConfirmTip(false)).toBe('您确认要删除该条资料?')
    expect(buildDatumDeleteConfirmTip(true)).toBe('您确认要删除选中的资料?')
    expect(buildEntrustDeleteConfirmTip(false)).toBe('您确认要删除该委托?')
    expect(buildEntrustDeleteConfirmTip(true)).toBe('您确认删除选中的信息吗？')
  })
})

describe('W3-01 纯函数单测：详情标题兜底与流程委托搜索筛选', () => {
  it('formatDatumDetailTitle：空名称或纯空白兜底为「资料详情列表」，杜绝空括号', () => {
    expect(formatDatumDetailTitle('项目A')).toBe('【项目A】资料列表')
    expect(formatDatumDetailTitle('  桥梁工程  ')).toBe('【桥梁工程】资料列表')
    expect(formatDatumDetailTitle('')).toBe('资料详情列表')
    expect(formatDatumDetailTitle('   ')).toBe('资料详情列表')
    expect(formatDatumDetailTitle(undefined)).toBe('资料详情列表')
    expect(formatDatumDetailTitle(null)).toBe('资料详情列表')
  })

  it('filterEntrustWfList：按关键字不区分大小写过滤可委托流程', () => {
    const list = [
      { wfId: 1, wfName: '总公司保证金支付申请' },
      { wfId: 2, wfName: '工程分包合同(自营项目)' },
      { wfId: 3, wfName: 'OA请假流程' }
    ]
    expect(filterEntrustWfList(list, '')).toHaveLength(3)
    expect(filterEntrustWfList(list, '   ')).toHaveLength(3)
    expect(filterEntrustWfList(list, '合同').map((i) => i.wfId)).toEqual([2])
    expect(filterEntrustWfList(list, 'oa').map((i) => i.wfId)).toEqual([3])
    expect(filterEntrustWfList(list, '不存在')).toEqual([])
    expect(filterEntrustWfList(undefined, '合同')).toEqual([])
  })

  it('countSelectedWfInList：准确统计当前可见流程中的已选数量', () => {
    const list = [
      { wfId: 1, wfName: 'A' },
      { wfId: 2, wfName: 'B' },
      { wfId: 3, wfName: 'C' }
    ]
    expect(countSelectedWfInList(list, [2, 99])).toBe(1)
    expect(countSelectedWfInList(list, ['1', '3'])).toBe(2)
    expect(countSelectedWfInList(list, [])).toBe(0)
    expect(countSelectedWfInList([], [1])).toBe(0)
  })
})
