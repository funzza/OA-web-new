/**
 * T-0064 [FAIL] 返工分片 R3：花名册二次导入失效修复与培训行内按钮冒泡回归（Slice-R3）
 * 覆盖：
 * ① P1-⑤① CrmRosterManageView 连续两次导入均触发上传（修复 el-upload :limit="1" 满额后
 *    内部文件列表从不 clearFiles、导致再次选文件不再触发 on-change 的缺陷；
 *    对照旧前端 RosterManage.vue:385-389：每次 onImport 后都把 file input 置空）；
 * ② 导入成功 / 扩展名校验失败 / 无 raw 文件三条分支后内部列表均被清空，后续合法文件仍可导入；
 * ③ P1-⑤② TrainPlanPanel 行内「编辑」「删除」不冒泡触发 OaTable 的 @row-click
 *    （不再反选/取消右栏联动过滤），点击行区域仍能触发；
 * ④ P1-④ 接口契约字段存在性：StaffQueryParams.curEntId、RosterItem.deleteMark/entId、
 *    StaffDetailInfo 按 DefStaffDetail + StaffDetailExtend 全字段声明且不含基表列、
 *    StaffDetailItem 与 StaffDetailInfo 同源。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, expectTypeOf, beforeEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElUpload, type MessageHandler } from 'element-plus'
import type { UploadFile } from 'element-plus'
import CrmRosterManageView from '@/modules/crm-hr/views/CrmRosterManageView.vue'
import TrainPlanPanel from '@/modules/crm-hr/components/TrainPlanPanel.vue'
import type { RosterItem, StaffDetailItem, StaffPartTimeInfo, TrainPlanItem } from '@/api/crm/hr'
import type { StaffDetailInfo, StaffQueryParams } from '@/api/staff'
import { createUploadFileFixture } from './crm-hr-spec-helpers'

/** 花名册接口统一离线 mock（useRosterManage 经 @/api/crm/hr 桶引入） */
vi.mock('@/api/crm/hr', () => ({
  pageRosterApi: vi.fn(),
  uploadRosterExcelApi: vi.fn(),
  downloadRosterApi: vi.fn()
}))

import * as hrApi from '@/api/crm/hr'

const mocked = vi.mocked(hrApi)

/** 花名册分页结果（对齐 PageResult 契约） */
function rosterPage() {
  return { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 1 }
}

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

function silentMessages() {
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'error').mockReturnValue(silentMessageHandler)
}

/** 挂载花名册管理页 */
function mountRosterView() {
  return mount(CrmRosterManageView, { global: { plugins: [ElementPlus] } })
}

/**
 * 模拟用户在系统文件对话框中选择文件：驱动 el-upload 内部 input[type=file] 的 change 事件，
 * 完整走 EP 的 handleChange -> handleStart -> emitChange(nextTick) -> on-change 链路
 */
async function selectFile(wrapper: VueWrapper, name: string) {
  const input = wrapper.find('input[type="file"]')
  const file = new File(['花名册数据'], name)
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  await flushPromises()
}

/** 直接触发 el-upload 的 on-change 属性（构造无 raw 的 UploadFile，覆盖 useRosterManage 防空分支） */
async function emitUploadChange(wrapper: VueWrapper, uploadFile: UploadFile) {
  const onChange = wrapper.findComponent(ElUpload).props('onChange')
  expect(onChange).toBeTypeOf('function')
  await onChange?.(uploadFile, [])
  await flushPromises()
}

/** 培训安排行样本（后端 DefStaffTrainPlan 返回形态） */
const planRow: TrainPlanItem = { seqId: 5, trainName: '安全培训', orgMan: 7, orgManName: '张三' }

/** 挂载培训安排左栏面板 */
function mountPlanPanel() {
  return mount(TrainPlanPanel, {
    props: {
      loading: false,
      list: [planRow],
      total: 1,
      pageNo: 1,
      pageSize: 10,
      selectedPlanId: ''
    },
    global: { plugins: [ElementPlus] }
  })
}

describe('P1-⑤① 花名册二次导入：导入后必须清空 el-upload 内部文件列表', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    silentMessages()
    mocked.pageRosterApi.mockResolvedValue(rosterPage())
    mocked.uploadRosterExcelApi.mockResolvedValue(undefined)
  })

  it('连续两次选择合法 .xlsx：两次都触发上传（修复 limit=1 满额后不再触发 on-change）', async () => {
    const wrapper = mountRosterView()
    await flushPromises()
    expect(mocked.uploadRosterExcelApi).not.toHaveBeenCalled()

    await selectFile(wrapper, '花名册1.xlsx')
    expect(mocked.uploadRosterExcelApi).toHaveBeenCalledTimes(1)
    expect(mocked.uploadRosterExcelApi.mock.calls[0][0].name).toBe('花名册1.xlsx')
    // LI-094：导入成功后自动刷新列表（onMounted 1 次 + 导入后 1 次）
    expect(mocked.pageRosterApi).toHaveBeenCalledTimes(2)

    // 关键回归：未清空内部列表时，第二次选文件会命中 EP onExceed 而不触发 on-change
    await selectFile(wrapper, '花名册2.xlsx')
    expect(mocked.uploadRosterExcelApi).toHaveBeenCalledTimes(2)
    expect(mocked.uploadRosterExcelApi.mock.calls[1][0].name).toBe('花名册2.xlsx')
    wrapper.unmount()
  })

  it('扩展名校验失败后仍能再次导入：.txt 被拒绝并提示，随后合法文件正常上传', async () => {
    const wrapper = mountRosterView()
    await flushPromises()

    await selectFile(wrapper, '备注.txt')
    expect(mocked.uploadRosterExcelApi).not.toHaveBeenCalled()
    expect(ElMessage.error).toHaveBeenCalledWith('仅支持提交excel文件进行解析！')

    await selectFile(wrapper, '花名册3.xlsx')
    expect(mocked.uploadRosterExcelApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('无 raw 文件的 on-change 分支后同样清空：后续合法文件仍可导入', async () => {
    const wrapper = mountRosterView()
    await flushPromises()

    // 无 raw：handleImport 直接 return（不上传、不提示）
    await emitUploadChange(wrapper, { uid: 9, name: '花名册4.xlsx', status: 'ready' })
    expect(mocked.uploadRosterExcelApi).not.toHaveBeenCalled()

    // 对照：带 raw 的同名文件经同一入口正常上传（共享夹具来自迁位后的 ./crm-hr-spec-helpers）
    await emitUploadChange(wrapper, createUploadFileFixture('花名册4.xlsx'))
    expect(mocked.uploadRosterExcelApi).toHaveBeenCalledTimes(1)

    // 内部列表已清空：真实选文件链路依然可用
    await selectFile(wrapper, '花名册5.xlsx')
    expect(mocked.uploadRosterExcelApi).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

describe('P1-⑤② 培训安排面板：行内按钮不冒泡触发 row-click', () => {
  it('行内「编辑」「删除」只触发自身 emit；点击行区域仍触发 row-click', async () => {
    const wrapper = mountPlanPanel()
    await flushPromises()

    const editBtn = wrapper.findAll('.el-table__row .el-button')[0]
    await editBtn.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ seqId: 5 })
    expect(wrapper.emitted('row-click')).toBeUndefined()

    const deleteBtn = wrapper.findAll('.el-table__row .el-button')[1]
    await deleteBtn.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('delete')?.[0]?.[0]).toMatchObject({ seqId: 5 })
    expect(wrapper.emitted('row-click')).toBeUndefined()

    // 反证：点击行内非按钮单元格仍会冒泡到 row-click（证明表格接线本身是活的）
    await wrapper.findAll('.el-table__row td')[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('row-click')).toHaveLength(1)
    wrapper.unmount()
  })
})

describe('P1-④ 接口契约字段存在性（编译期 expectTypeOf + 运行时字面量断言）', () => {
  it('StaffQueryParams 声明 curEntId（DefStaffBaseMapper.xml:118-119 findStaff 过滤条件）', () => {
    const params: StaffQueryParams = { pageNo: 1, pageSize: 10, curEntId: 9 }
    expect(params.curEntId).toBe(9)
    expectTypeOf<StaffQueryParams['curEntId']>().toEqualTypeOf<number | string | undefined>()
  })

  it('RosterItem 声明 deleteMark/entId（Roster.java:725-729 + RosterMapper.xml:95-96,312-317）', () => {
    const row: RosterItem = { id: 1, deleteMark: 0, entId: 9 }
    expect(row.deleteMark).toBe(0)
    expect(row.entId).toBe(9)
    expectTypeOf<RosterItem['deleteMark']>().toEqualTypeOf<number | string | undefined>()
    expectTypeOf<RosterItem['entId']>().toEqualTypeOf<number | string | undefined>()
  })

  it('StaffDetailInfo 按 DefStaffDetail + StaffDetailExtend 全字段声明，且不含基表列', () => {
    const detail: StaffDetailInfo = {
      staffId: 7,
      inTime: '2020-01-02 00:00:00',
      startWorkDate: '2018-07-01',
      idCard: '110101199003078611',
      maritalStatus: 1,
      politicalStatus: 1,
      nextDate: '',
      workYear: 5,
      professionWorkYear: '3',
      professionManageYear: '2',
      departureTime: '',
      departureReason: '',
      idTerm: '',
      expatriateHoliday: 2,
      workYearHoliday: 3,
      haveAnnualVacation: 5,
      maritalStatusName: '已婚',
      politicalStatusName: '党员',
      educationName: '本科',
      degreeName: '学士',
      healthName: '良好',
      partTimeList: []
    }
    expect(detail.inTime).toBe('2020-01-02 00:00:00')
    expect(detail.haveAnnualVacation).toBe(5)
    // 编译期：def_staff_detail 列与字典名/兼职列表字段全部可声明
    expectTypeOf<StaffDetailInfo['inTime']>().toEqualTypeOf<number | string | undefined>()
    expectTypeOf<StaffDetailInfo['idCard']>().toEqualTypeOf<string | undefined>()
    expectTypeOf<StaffDetailInfo['haveAnnualVacation']>().toEqualTypeOf<
      number | string | undefined
    >()
    expectTypeOf<StaffDetailInfo['partTimeList']>().toEqualTypeOf<StaffPartTimeInfo[] | undefined>()
    // 编译期：基表列不得再出现（审查 P1-④：严禁伪造 infoDetail 不返回的字段）
    expectTypeOf<StaffDetailInfo>().not.toHaveProperty('staffName')
    expectTypeOf<StaffDetailInfo>().not.toHaveProperty('orgId')
    // 同源再导出：hr-staff.ts 的 StaffDetailItem 必须与 StaffDetailInfo 完全同型
    expectTypeOf<StaffDetailItem>().toEqualTypeOf<StaffDetailInfo>()
  })
})
