/**
 * T-0065 单元测试：三类假期录入页共用组合逻辑（useVacationRecordEntry）
 * 对照旧前端 VacationEdit.vue / ExpatriateVacationEdit.vue / usedVacationEdit.vue
 * （基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）与任务卡加固要求：
 * 1. 弹窗重开全字段重置（AGENTS.md §4 铁律 5）：新增/编辑均经 createForm() 工厂全量重置，
 *    严禁 Object.assign(form, partialDefaults) 局部覆盖残留主键 ID / 子表 / 附件；
 * 2. 编辑回填仅拷贝表单已声明的同名键（旧页按 key 同名拷贝语义），行内附加字段不泄漏进表单；
 * 3. Jackson2Object 空串陷阱防御（铁律 4）：total/pages/pageSize 为空串时不误算；
 * 4. 保存/删除后刷新当前页、当前页被清空自动回退一页（LI-095）。
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useVacationRecordEntry } from '@/modules/crm-attendance/composables/useVacationRecordEntry'
import {
  createHolidayRecordFormModel,
  createManuallyUsedVacationFormModel
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type { HolidayRecordItem, ManuallyUsedVacationItem } from '@/api/crm/attendance'
import type {
  HolidayRecordFormModel,
  ManuallyUsedVacationFormModel
} from '@/modules/crm-attendance/types'

/** 加班评优假录入页查询参数（旧 VacationEdit.vue:152-162） */
interface OvertimeQuery {
  pageNo: number
  pageSize: number
  staffName: string
  orgName: string
  holType: string
}

/** 已休假期录入页查询参数（旧 usedVacationEdit.vue:114-120） */
interface UsedQuery {
  pageNo: number
  pageSize: number
  staffName: string
  orgName: string
  holidayType: string
}

const OVERTIME_INITIAL: OvertimeQuery = {
  pageNo: 1,
  pageSize: 10,
  staffName: '',
  orgName: '',
  holType: ''
}

/** 构造加班评优假录入页组合实例（接口均以 mock 注入，不依赖后端） */
function createOvertimeEntry(
  overrides: Partial<
    Parameters<
      typeof useVacationRecordEntry<HolidayRecordFormModel, HolidayRecordItem, OvertimeQuery>
    >[0]
  > = {}
) {
  const fetchPage = vi.fn().mockResolvedValue({
    list: [],
    total: 0,
    pages: 0,
    pageSize: 10
  })
  const save = vi.fn().mockResolvedValue(undefined)
  const remove = vi.fn().mockResolvedValue(undefined)
  const download = vi.fn().mockResolvedValue({ blob: new Blob(), filename: 'x.xls' })
  const entry = useVacationRecordEntry<HolidayRecordFormModel, HolidayRecordItem, OvertimeQuery>({
    kind: 'overtime',
    initialParams: OVERTIME_INITIAL,
    createForm: () => createHolidayRecordFormModel(),
    fetchPage,
    save,
    remove,
    download,
    validate: () => '',
    ...overrides
  })
  return { entry, fetchPage, save, remove, download }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
})

/* ================================================================== 一、弹窗重开全字段重置（铁律 5） */

describe('T-0065 假期录入弹窗重开全字段重置（AGENTS.md §4 铁律 5）', () => {
  it('打开新增弹窗经工厂全量重置，不残留上一条编辑记录的字段', () => {
    const { entry } = createOvertimeEntry()
    // 先打开一条已有记录的编辑弹窗（回填主键与各字段）
    // 注：composable 的 openEdit 只做「原值同名键拷贝」，cutOffDate 的 yyyy-MM-dd 归一化
    // 由页面层负责（CrmVacationEditView.openEditWithNormalizedCutOffDate，旧 VacationEdit.vue:496-505），
    // 以保证外派调休假/已休假期两页行为零变化；此处传毫秒时间戳验证原值拷贝语义不被破坏
    entry.openEdit({
      seqId: 77,
      staffId: 1001,
      staffName: '张三',
      holType: 1,
      holDay: 2,
      remark: '旧备注',
      cutOffDate: 1893436800000
    })
    expect(entry.form.value.seqId).toBe(77)
    expect(entry.form.value.remark).toBe('旧备注')
    expect(entry.form.value.cutOffDate).toBe(1893436800000)

    // 再打开新增弹窗：必须回到全新默认模型，主键/备注/天数全部清空
    entry.openAdd()
    expect(entry.dialogMode.value).toBe('add')
    expect(entry.dialogVisible.value).toBe(true)
    expect(entry.form.value).toEqual(createHolidayRecordFormModel())
  })

  it('编辑回填仅拷贝表单已声明同名键，行内附加字段不泄漏进表单', () => {
    const { entry } = createOvertimeEntry()
    // 行对象含表单未声明的附加字段（变量传入，验证泛型约束不拦截真实行数据）
    const row = {
      seqId: 9,
      staffId: 1001,
      staffName: '张三',
      holType: 0,
      holDay: 1.5,
      remark: '备注',
      cutOffDate: '2026-12-31',
      extraField: '忽略',
      index: 3
    }
    entry.openEdit(row)
    expect(entry.dialogMode.value).toBe('edit')
    expect(entry.form.value).toEqual({
      seqId: 9,
      staffId: 1001,
      staffName: '张三',
      holType: 0,
      holDay: 1.5,
      remark: '备注',
      cutOffDate: '2026-12-31'
    })
    expect(Object.keys(entry.form.value)).not.toContain('extraField')
    expect(Object.keys(entry.form.value)).not.toContain('index')
  })

  it('编辑行缺少某字段时保留工厂默认值（不残留上一条记录的同名值）', () => {
    const { entry } = createOvertimeEntry()
    entry.openEdit({ seqId: 5, staffId: 1001, holDay: 1, holType: 1, remark: '有备注' })
    expect(entry.form.value.remark).toBe('有备注')
    // 第二条记录无 remark：应回到默认空串，而非保留上一条的备注
    entry.openEdit({ seqId: 6, staffId: 1002, holDay: 2, holType: 0 })
    expect(entry.form.value.remark).toBe('')
    expect(entry.form.value.seqId).toBe(6)
    expect(entry.form.value.staffId).toBe(1002)
  })

  it('关闭弹窗同样重置表单（旧 watch showModal 关闭即 resetForm）', () => {
    const { entry } = createOvertimeEntry()
    entry.openEdit({ seqId: 9, staffId: 1001, remark: '备注' })
    entry.closeDialog()
    expect(entry.dialogVisible.value).toBe(false)
    expect(entry.form.value).toEqual(createHolidayRecordFormModel())
  })

  it('已休假期页（第二种表单模型）同样全量重置', () => {
    const fetchPage = vi.fn().mockResolvedValue({ list: [], total: 0, pages: 0, pageSize: 10 })
    const entry = useVacationRecordEntry<
      ManuallyUsedVacationFormModel,
      ManuallyUsedVacationItem,
      UsedQuery
    >({
      kind: 'used',
      initialParams: { pageNo: 1, pageSize: 10, staffName: '', orgName: '', holidayType: '' },
      createForm: () => createManuallyUsedVacationFormModel(),
      fetchPage,
      save: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
      validate: () => ''
    })
    entry.openEdit({ seqId: 3, staffId: 1001, staffName: '李四', holidayType: 2, holidayDays: 3 })
    expect(entry.form.value.seqId).toBe(3)
    expect(entry.form.value.holidayDays).toBe(3)
    entry.openAdd()
    expect(entry.form.value).toEqual(createManuallyUsedVacationFormModel())
  })
})

/* ================================================================== 二、分页数值空串防御（铁律 4） */

describe('T-0065 分页数值字段空串防御（Jackson2Object null→""，铁律 4）', () => {
  it('total/pages/pageSize 为空串时不误算（pageSize 回退默认 10）', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    fetchPage.mockResolvedValue({ list: [], total: '', pages: '', pageSize: '' })
    await entry.fetchData()
    expect(entry.total.value).toBe(0)
    expect(entry.pages.value).toBe(0)
    expect(entry.pageSize.value).toBe(10)
  })

  it('正常数值与数字字符串均可正确归一', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    fetchPage.mockResolvedValue({ list: [], total: '25', pages: '3', pageSize: '10' })
    await entry.fetchData()
    expect(entry.total.value).toBe(25)
    expect(entry.pages.value).toBe(3)
    expect(entry.pageSize.value).toBe(10)
  })

  it('列表数据回填页内序号 index（旧各页 JS i+1）且不修改原行对象', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    const sourceRows = [{ seqId: 1 }, { seqId: 2 }]
    fetchPage.mockResolvedValue({ list: sourceRows, total: 2, pages: 1, pageSize: 10 })
    await entry.fetchData()
    expect(entry.list.value.map((row) => row.index)).toEqual([1, 2])
    expect(sourceRows[0]).not.toHaveProperty('index')
  })

  it('当前页越界时自动重查最后一页', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    fetchPage.mockResolvedValue({ list: [], total: 0, pages: 2, pageSize: 10 })
    entry.params.pageNo = 5
    await entry.fetchData()
    expect(entry.params.pageNo).toBe(2)
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })
})

/* ================================================================== 三、查询/重置/分页/导出 */

describe('T-0065 查询、重置、分页与导出', () => {
  it('查询回到第 1 页并清空页码跳转输入', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    entry.params.pageNo = 3
    entry.toPage.value = '2'
    await entry.search()
    expect(entry.params.pageNo).toBe(1)
    expect(entry.toPage.value).toBe('')
    expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ pageNo: 1 }))
  })

  it('重置恢复初始查询参数（含死参数原样保留）', async () => {
    const { entry } = createOvertimeEntry()
    entry.params.staffName = '张三'
    entry.params.orgName = '工程部'
    entry.params.holType = '1'
    entry.params.pageNo = 4
    await entry.reset()
    expect(entry.params).toEqual(OVERTIME_INITIAL)
  })

  it('页码跳转越界时不生效，分页 change 做越界回退', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    fetchPage.mockResolvedValue({ list: [], total: 0, pages: 3, pageSize: 10 })
    await entry.fetchData()
    entry.toPage.value = '99'
    expect(entry.jumpOk()).toBe(false)
    await entry.jumpPage()
    expect(entry.params.pageNo).toBe(1)

    entry.toPage.value = '2'
    expect(entry.jumpOk()).toBe(true)
    await entry.jumpPage()
    expect(entry.params.pageNo).toBe(2)

    await entry.changePage(99)
    expect(entry.params.pageNo).toBe(3)
  })

  it('保存/删除后刷新当前页，当前页被清空时自动回退一页（LI-095）', async () => {
    const { entry, fetchPage } = createOvertimeEntry()
    fetchPage.mockResolvedValue({ list: [{ seqId: 1 }], total: 11, pages: 2, pageSize: 10 })
    await entry.fetchData()
    entry.params.pageNo = 2
    // 删除后当前页无数据、总页数不变
    fetchPage.mockResolvedValueOnce({ list: [], total: 10, pages: 2, pageSize: 10 })
    await entry.refreshCurrentPage()
    expect(entry.params.pageNo).toBe(1)
    expect(fetchPage).toHaveBeenCalledTimes(3)
  })

  it('导出前执行查询前置校验，未通过则中止下载', async () => {
    const { entry, download } = createOvertimeEntry({
      validateQuery: (params) => (params.pageNo > 0 ? '' : '请完整选择查询时间范围！')
    })
    await entry.exportData()
    expect(download).toHaveBeenCalledTimes(1)

    download.mockClear()
    const blocked = createOvertimeEntry({
      validateQuery: () => '请完整选择查询时间范围！'
    })
    await blocked.entry.exportData()
    expect(blocked.download).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整选择查询时间范围！')
  })

  it('未配置导出时导出为空操作', async () => {
    const fetchPage = vi.fn().mockResolvedValue({ list: [], total: 0, pages: 0, pageSize: 10 })
    const entry = useVacationRecordEntry<HolidayRecordFormModel, HolidayRecordItem, OvertimeQuery>({
      kind: 'overtime',
      initialParams: OVERTIME_INITIAL,
      createForm: () => createHolidayRecordFormModel(),
      fetchPage,
      save: vi.fn().mockResolvedValue(undefined),
      remove: vi.fn().mockResolvedValue(undefined),
      validate: () => ''
    })
    await expect(entry.exportData()).resolves.toBeUndefined()
  })
})

/* ================================================================== 四、保存与删除交互 */

describe('T-0065 保存与删除交互', () => {
  it('校验失败时不调用保存接口并提示', async () => {
    const { entry, save } = createOvertimeEntry({ validate: () => '员工必选' })
    entry.openAdd()
    await entry.confirmSave()
    expect(save).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('员工必选')
    expect(entry.dialogVisible.value).toBe(true)
  })

  it('保存成功后关窗、提示并刷新当前页', async () => {
    const { entry, save, fetchPage } = createOvertimeEntry()
    entry.openAdd()
    await entry.confirmSave()
    expect(save).toHaveBeenCalledTimes(1)
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
    expect(entry.dialogVisible.value).toBe(false)
    expect(fetchPage).toHaveBeenCalled()
  })

  it('保存接口抛错时提示失败且保持弹窗打开', async () => {
    const { entry } = createOvertimeEntry({
      save: vi.fn().mockRejectedValue(new Error('网络异常'))
    })
    entry.openAdd()
    await entry.confirmSave()
    expect(ElMessage.error).toHaveBeenCalledWith('网络异常')
    expect(entry.dialogVisible.value).toBe(true)
  })

  it('删除确认被取消时不调用删除接口', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel')
    const { entry, remove } = createOvertimeEntry()
    await entry.removeRow({ seqId: 1 })
    expect(remove).not.toHaveBeenCalled()
  })

  it('删除确认后调用删除接口并刷新当前页', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const { entry, remove, fetchPage } = createOvertimeEntry()
    const callsBefore = fetchPage.mock.calls.length
    await entry.removeRow({ seqId: 1 })
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除该条信息吗？',
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(remove).toHaveBeenCalledTimes(1)
    expect(fetchPage.mock.calls.length).toBeGreaterThan(callsBefore)
  })
})

/* ================================================================== 五、表单模型工厂（重置基准） */

describe('T-0065 表单模型工厂', () => {
  it('假期录入默认模型全部字段为空（重置基准）', () => {
    expect(createHolidayRecordFormModel()).toEqual({
      seqId: '',
      staffId: '',
      staffName: '',
      holType: '',
      holDay: undefined,
      cutOffDate: '',
      remark: ''
    })
  })

  it('外派调休假页默认 holType=2、holDay=3（旧 ExpatriateVacationEdit.vue:127-157）', () => {
    const form = createHolidayRecordFormModel({ holType: 2, holDay: 3 })
    expect(form.holType).toBe(2)
    expect(form.holDay).toBe(3)
    expect(form.seqId).toBe('')
  })

  it('已休假期默认模型全部字段为空（重置基准）', () => {
    expect(createManuallyUsedVacationFormModel()).toEqual({
      seqId: '',
      staffId: '',
      staffName: '',
      holidayType: '',
      holidayDays: undefined,
      note: ''
    })
  })
})
