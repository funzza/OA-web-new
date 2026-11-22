/**
 * T-0064 Slice C：培训管理（/crm/training）单元测试（离线 mock，不依赖后端与网络）
 * 覆盖：trainingPure 载荷与 toFormIdValue 空串守卫（Jackson null->""）、双栏联动过滤
 * （trainName 过滤 / 空串全量 / 再次点击取消 / 增删后按最新列表重对齐）、起止日期校验
 * （旧 Training.vue:388-420 vaildBegin/vaildEnd）、trainTime 时间戳转换与 "" 行为、
 * 两个编辑弹窗 createInitialForm 全字段重置（LI-094，无上一条记录主键残留）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus, { ElMessage, type MessageHandler } from 'element-plus'
import TrainPlanEditDialog from '@/modules/crm-hr/components/TrainPlanEditDialog.vue'
import TrainRecordEditDialog from '@/modules/crm-hr/components/TrainRecordEditDialog.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  buildTrainPlanPayload,
  buildTrainRecordPayload,
  toFormIdValue
} from '@/modules/crm-hr/composables/trainingPure'
import { toTimestamp, validateDateRange } from '@/modules/crm-hr/composables/crmHrPure'
import { useTrainingManage } from '@/modules/crm-hr/composables/useTrainingManage'
import type { TrainPlanItem, TrainRecordItem } from '@/api/crm/hr'

/** 培训接口统一离线 mock（useTrainingManage 经 @/api/crm/hr 桶引入） */
vi.mock('@/api/crm/hr', () => ({
  pageStaffApi: vi.fn(),
  pageTrainPlanApi: vi.fn(),
  pageTrainRecordApi: vi.fn(),
  saveTrainPlanApi: vi.fn(),
  updateTrainPlanApi: vi.fn(),
  deleteTrainPlanApi: vi.fn(),
  saveTrainRecordApi: vi.fn(),
  updateTrainRecordApi: vi.fn(),
  deleteTrainRecordApi: vi.fn()
}))

import * as hrApi from '@/api/crm/hr'

const mocked = vi.mocked(hrApi)

/** 分页结果构造（对齐 PageResult 契约：list/total/pageSize/pages） */
function pageResult<T>(list: T[]) {
  return { list, total: list.length, pageNo: 1, pageSize: 10, pages: 1 }
}

/** ElMessage 静默桩：返回合法 MessageHandler，不弹真实消息 */
const silentMessageHandler: MessageHandler = { close: () => undefined }

function silentMessages() {
  vi.spyOn(ElMessage, 'success').mockReturnValue(silentMessageHandler)
  vi.spyOn(ElMessage, 'warning').mockReturnValue(silentMessageHandler)
}

/** 培训安排编辑行样本（后端返回形态：Date 序列化为 "yyyy-MM-dd HH:mm:ss" 字符串） */
const planRowA: TrainPlanItem = {
  seqId: 5,
  trainName: '安全培训',
  orgMan: 7,
  orgManName: '张三',
  beginDate: '2026-01-05 00:00:00',
  endDate: '2026-01-10 00:00:00'
}
const planRowB: TrainPlanItem = {
  seqId: 6,
  trainName: '消防培训',
  orgMan: 8,
  beginDate: '2026-03-01 00:00:00',
  endDate: '2026-03-05 00:00:00'
}
const recordRowA: TrainRecordItem = {
  seqId: 9,
  trainName: '培训A',
  beginDate: '2026-02-01 00:00:00',
  endDate: '2026-02-05 00:00:00',
  checkResult: '合格',
  appraisalResult: '优秀'
}
/** 回填后应提交的载荷（日期已转 epoch 毫秒，方向与旧前端 new Date(v).getTime() 一致） */
const planPayloadA = {
  seqId: 5,
  trainName: '安全培训',
  orgMan: 7,
  beginDate: new Date(2026, 0, 5).getTime(),
  endDate: new Date(2026, 0, 10).getTime()
}
const recordPayloadA = {
  seqId: 9,
  trainName: '培训A',
  beginDate: new Date(2026, 1, 1).getTime(),
  endDate: new Date(2026, 1, 5).getTime(),
  checkResult: '合格',
  appraisalResult: '优秀'
}
/** 起止日期颠倒样本（beginDate 晚于 endDate，用于校验阻断场景） */
const reversedDates = { beginDate: '2026-02-10 00:00:00', endDate: '2026-02-01 00:00:00' }

/** 挂载培训安排弹窗（默认打开） */
function mountPlanDialog(row: TrainPlanItem | null) {
  return mount(TrainPlanEditDialog, {
    props: { modelValue: true, editingRow: row, organizerOptions: [{ value: 7, label: '张三' }] },
    global: { plugins: [ElementPlus] }
  })
}

/** 挂载培训记录弹窗（默认打开） */
function mountRecordDialog(row: TrainRecordItem | null) {
  return mount(TrainRecordEditDialog, {
    props: { modelValue: true, editingRow: row },
    global: { plugins: [ElementPlus] }
  })
}

/** 触发 OaDialog 确定（@confirm -> handleSubmit） */
function confirmDialog(wrapper: ReturnType<typeof mount>) {
  wrapper.findComponent(OaDialog).vm.$emit('confirm')
}

/** 关闭后以「新增」身份重开（验证 createInitialForm 全字段重置） */
async function reopenAsAdd(wrapper: ReturnType<typeof mount>) {
  await wrapper.setProps({ modelValue: false })
  await flushPromises()
  await wrapper.setProps({ editingRow: null, modelValue: true })
  await flushPromises()
}

describe('trainingPure：保存载荷组装与 Jackson 空串防御', () => {
  it('buildTrainPlanPayload：日期转 epoch 毫秒；日期空串保持空串（严禁 Number("") 变 0）', () => {
    const filled = buildTrainPlanPayload({
      seqId: '',
      trainName: '安全培训',
      orgMan: 7,
      beginDate: '2026-01-05',
      endDate: '2026-01-10'
    })
    expect(filled).toEqual({
      seqId: '',
      trainName: '安全培训',
      orgMan: 7,
      beginDate: new Date(2026, 0, 5).getTime(),
      endDate: new Date(2026, 0, 10).getTime()
    })
    const empty = buildTrainPlanPayload({
      seqId: '',
      trainName: '安全培训',
      orgMan: 7,
      beginDate: '',
      endDate: ''
    })
    expect(empty.beginDate).toBe('')
    expect(empty.endDate).toBe('')
  })

  it('buildTrainRecordPayload：6 字段展平 + 日期转毫秒 + 空串保持', () => {
    expect(
      buildTrainRecordPayload({
        seqId: 9,
        trainName: '培训A',
        beginDate: '2026-02-01',
        endDate: '2026-02-02',
        checkResult: '合格',
        appraisalResult: '优秀'
      })
    ).toEqual({
      seqId: 9,
      trainName: '培训A',
      beginDate: new Date(2026, 1, 1).getTime(),
      endDate: new Date(2026, 1, 2).getTime(),
      checkResult: '合格',
      appraisalResult: '优秀'
    })
    const empty = buildTrainRecordPayload({
      seqId: '',
      trainName: '',
      beginDate: '',
      endDate: '',
      checkResult: '',
      appraisalResult: ''
    })
    expect(empty.beginDate).toBe('')
    expect(empty.endDate).toBe('')
  })

  it('toFormIdValue："" / null / undefined 收敛为空串，真实 ID 原样保留', () => {
    expect(toFormIdValue('')).toBe('')
    expect(toFormIdValue(null)).toBe('')
    expect(toFormIdValue(undefined)).toBe('')
    expect(toFormIdValue(7)).toBe(7)
    expect(toFormIdValue('12')).toBe('12')
  })
})

describe('起止日期校验与时间戳转换（旧 Training.vue:388-420）', () => {
  it('validateDateRange：开始晚于结束返回旧文案；任一侧空串不校验', () => {
    expect(validateDateRange('2026-01-10', '2026-01-05')).toEqual({
      isOk: false,
      error: '开始日期不能大于结束日期！'
    })
    expect(validateDateRange('2026-01-05', '2026-01-10').isOk).toBe(true)
    expect(validateDateRange('', '2026-01-10').isOk).toBe(true)
    expect(validateDateRange('2026-01-05', '').isOk).toBe(true)
  })

  it('toTimestamp：空串 / null 返回空串而非 0，日期串转本地毫秒', () => {
    expect(toTimestamp('')).toBe('')
    expect(toTimestamp(null)).toBe('')
    expect(toTimestamp('2026-01-05')).toBe(new Date(2026, 0, 5).getTime())
  })
})

describe('useTrainingManage：双栏联动与增删改（LI-094）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    silentMessages()
    mocked.pageTrainPlanApi.mockResolvedValue(pageResult<TrainPlanItem>([]))
    mocked.pageTrainRecordApi.mockResolvedValue(pageResult<TrainRecordItem>([]))
    mocked.pageStaffApi.mockResolvedValue(pageResult([{ staffId: 7, staffName: '张三' }]))
  })

  it('init：组织人下拉 + 左右栏列表按旧契约加载，右栏空串过滤表示全量（不带 filter）', async () => {
    const vm = useTrainingManage()
    vm.init()
    await flushPromises()
    expect(mocked.pageStaffApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 100000 })
    expect(mocked.pageTrainPlanApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })
    expect(mocked.pageTrainRecordApi).toHaveBeenCalledWith({ pageNo: 1, pageSize: 10 })
  })

  it('左栏行点击按 trainName 过滤右栏，再次点击同一行恢复全量', async () => {
    const vm = useTrainingManage()
    const row: TrainPlanItem = { seqId: 3, trainName: '安全培训' }
    await vm.handlePlanRowClick(row)
    expect(vm.selectedPlan.value?.seqId).toBe(3)
    expect(vm.recordQuery.trainNameFilter).toBe('安全培训')
    expect(vm.recordQuery.pageNo).toBe(1)
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({
      pageNo: 1,
      pageSize: 10,
      filter: { trainName: '安全培训' }
    })
    await vm.handlePlanRowClick(row)
    expect(vm.selectedPlan.value).toBeNull()
    expect(vm.recordQuery.trainNameFilter).toBe('')
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 10 })
  })

  it('左栏选中/取消同步 el-table 当前行；清除筛选清空选中并取消高亮', async () => {
    const vm = useTrainingManage()
    const setCurrentRow = vi.fn()
    vm.planTableRef.value = { setCurrentRow }
    const row: TrainPlanItem = { seqId: 3, trainName: '安全培训' }
    await vm.handlePlanRowClick(row)
    expect(setCurrentRow).toHaveBeenCalledWith(row)
    await vm.clearRecordFilter()
    expect(vm.selectedPlan.value).toBeNull()
    expect(vm.recordQuery.trainNameFilter).toBe('')
    expect(setCurrentRow).toHaveBeenLastCalledWith(undefined)
    await vm.handlePlanRowClick(row)
    await vm.handlePlanRowClick(row)
    expect(setCurrentRow).toHaveBeenLastCalledWith(undefined)
  })

  it('组织人下拉：staff_id 为空的脏行被过滤（Jackson null->"" 防御）', async () => {
    mocked.pageStaffApi.mockResolvedValue(
      pageResult([
        { staffId: 7, staffName: '张三' },
        { staffId: '', staffName: '脏数据' }
      ])
    )
    const vm = useTrainingManage()
    await vm.loadOrganizerOptions()
    expect(vm.organizerOptions.value).toEqual([{ value: 7, label: '张三' }])
  })

  it('培训安排保存：seqId 空走 save、非空走 update，成功后关窗并刷新', async () => {
    const vm = useTrainingManage()
    await vm.handlePlanSubmit({ seqId: '', trainName: '安全培训', orgMan: 7 })
    expect(mocked.saveTrainPlanApi).toHaveBeenCalledTimes(1)
    expect(mocked.updateTrainPlanApi).not.toHaveBeenCalled()
    await vm.handlePlanSubmit({ seqId: 5, trainName: '安全培训', orgMan: 7 })
    expect(mocked.updateTrainPlanApi).toHaveBeenCalledTimes(1)
    expect(vm.planDialogVisible.value).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功！')
  })

  it('培训记录保存：seqId 空走 save、非空走 update（旧 onRecordOk TDZ 缺陷已修复）', async () => {
    const vm = useTrainingManage()
    await vm.handleRecordSubmit({ seqId: '', trainName: '培训A' })
    expect(mocked.saveTrainRecordApi).toHaveBeenCalledTimes(1)
    expect(mocked.updateTrainRecordApi).not.toHaveBeenCalled()
    await vm.handleRecordSubmit({ seqId: 9, trainName: '培训A' })
    expect(mocked.updateTrainRecordApi).toHaveBeenCalledTimes(1)
    expect(vm.recordDialogVisible.value).toBe(false)
  })

  it('选中行改名保存后右栏按最新 trainName 刷新（防旧快照反向覆盖）', async () => {
    mocked.pageTrainPlanApi.mockResolvedValueOnce(
      pageResult<TrainPlanItem>([{ seqId: 3, trainName: '新名称' }])
    )
    const vm = useTrainingManage()
    await vm.handlePlanRowClick({ seqId: 3, trainName: '旧名称' })
    expect(vm.recordQuery.trainNameFilter).toBe('旧名称')
    await vm.handlePlanSubmit({ seqId: 3, trainName: '新名称', orgMan: 7 })
    expect(vm.selectedPlan.value?.trainName).toBe('新名称')
    expect(vm.recordQuery.trainNameFilter).toBe('新名称')
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({
      pageNo: 1,
      pageSize: 10,
      filter: { trainName: '新名称' }
    })
  })

  it('删除选中行后清除右栏联动过滤（行不在最新列表）；记录删除后回第 1 页', async () => {
    mocked.deleteTrainPlanApi.mockResolvedValue(undefined)
    mocked.deleteTrainRecordApi.mockResolvedValue(undefined)
    mocked.pageTrainPlanApi.mockResolvedValueOnce(pageResult<TrainPlanItem>([]))
    const vm = useTrainingManage()
    await vm.handlePlanRowClick({ seqId: 3, trainName: '旧名称' })
    expect(vm.recordQuery.trainNameFilter).toBe('旧名称')
    await vm.handlePlanDelete({ seqId: 3, trainName: '旧名称' })
    expect(mocked.deleteTrainPlanApi).toHaveBeenCalledWith(3)
    expect(vm.selectedPlan.value).toBeNull()
    expect(vm.recordQuery.trainNameFilter).toBe('')
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 10 })
    vm.recordQuery.pageNo = 3
    await vm.handleRecordDelete({ seqId: 9, trainName: '培训A' })
    expect(mocked.deleteTrainRecordApi).toHaveBeenCalledWith(9)
    expect(vm.recordQuery.pageNo).toBe(1)
  })

  it('左右栏分页变更：切 pageSize 归第 1 页、同页容量切页保留 pageNo；接口异常降级为空', async () => {
    const vm = useTrainingManage()
    await vm.handlePlanPaginationChange({ pageNo: 2, pageSize: 20 })
    expect(mocked.pageTrainPlanApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 20 })
    await vm.handlePlanPaginationChange({ pageNo: 2, pageSize: 20 })
    expect(mocked.pageTrainPlanApi).toHaveBeenLastCalledWith({ pageNo: 2, pageSize: 20 })
    await vm.handleRecordPaginationChange({ pageNo: 3, pageSize: 20 })
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({ pageNo: 1, pageSize: 20 })
    await vm.handleRecordPaginationChange({ pageNo: 3, pageSize: 20 })
    expect(mocked.pageTrainRecordApi).toHaveBeenLastCalledWith({ pageNo: 3, pageSize: 20 })
    mocked.pageTrainPlanApi.mockRejectedValueOnce(new Error('network'))
    await vm.loadPlanData()
    expect(vm.planList.value).toEqual([])
    expect(vm.planTotal.value).toBe(0)
    expect(vm.planLoading.value).toBe(false)
  })
})

describe('编辑弹窗：回填、起止日期阻断与全字段重置（LI-094）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    silentMessages()
  })

  afterEach(() => {
    document.body.querySelectorAll('.el-dialog').forEach((node) => node.remove())
  })

  it('培训安排编辑回填：载荷带主键、组织人与毫秒日期', async () => {
    const wrapper = mountPlanDialog(planRowA)
    await flushPromises()
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0][0]).toEqual(planPayloadA)
    wrapper.unmount()
  })

  it('培训安排编辑后重开为新增：createInitialForm 全量重置，无上一条主键残留', async () => {
    const wrapper = mountPlanDialog(planRowA)
    await flushPromises()
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    await reopenAsAdd(wrapper)
    confirmDialog(wrapper)
    await flushPromises()
    // 若残留上一条记录（seqId=5/名称/组织人/日期），canSubmit 仍为真会再次提交；
    // 全量重置后必填校验必须阻断，且不得再产生 submit
    expect(wrapper.emitted('submit')?.length).toBe(1)
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项（组织人必须选择）')
    wrapper.unmount()
  })

  it('培训安排连续编辑两条：第二条全量覆盖，无主键/字段残留', async () => {
    const wrapper = mountPlanDialog(planRowA)
    await flushPromises()
    await wrapper.setProps({ modelValue: false })
    await flushPromises()
    await wrapper.setProps({ editingRow: planRowB, modelValue: true })
    await flushPromises()
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0][0]).toEqual({
      seqId: 6,
      trainName: '消防培训',
      orgMan: 8,
      beginDate: new Date(2026, 2, 1).getTime(),
      endDate: new Date(2026, 2, 5).getTime()
    })
    wrapper.unmount()
  })

  it('培训安排开始晚于结束阻断提交；后端 Jackson null->"" 日期回填空值并阻断', async () => {
    const reversed = mountPlanDialog({ ...planRowA, ...reversedDates })
    await flushPromises()
    confirmDialog(reversed)
    await flushPromises()
    expect(reversed.emitted('submit')).toBeFalsy()
    expect(ElMessage.warning).toHaveBeenCalledWith('开始日期不能大于结束日期！')
    reversed.unmount()

    const blankDates = mountPlanDialog({ ...planRowA, beginDate: '', endDate: '' })
    await flushPromises()
    const pickers = blankDates.findAllComponents({ name: 'ElDatePicker' })
    expect(pickers.length).toBe(2)
    expect(pickers[0].props('modelValue')).toBe('')
    expect(pickers[1].props('modelValue')).toBe('')
    confirmDialog(blankDates)
    await flushPromises()
    expect(blankDates.emitted('submit')).toBeFalsy()
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项（组织人必须选择）')
    blankDates.unmount()
  })

  it('培训记录编辑回填：6 字段载荷 + 毫秒日期（LI-094 ① 保存链路恢复）', async () => {
    const wrapper = mountRecordDialog(recordRowA)
    await flushPromises()
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.[0][0]).toEqual(recordPayloadA)
    wrapper.unmount()
  })

  it('培训记录重开为新增全量重置；起止日期颠倒阻断提交', async () => {
    const wrapper = mountRecordDialog(recordRowA)
    await flushPromises()
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    await reopenAsAdd(wrapper)
    confirmDialog(wrapper)
    await flushPromises()
    expect(wrapper.emitted('submit')?.length).toBe(1)
    expect(ElMessage.warning).toHaveBeenCalledWith('请完整填写必填项')
    wrapper.unmount()

    const reversed = mountRecordDialog({ ...recordRowA, ...reversedDates })
    await flushPromises()
    confirmDialog(reversed)
    await flushPromises()
    expect(reversed.emitted('submit')).toBeFalsy()
    expect(ElMessage.warning).toHaveBeenCalledWith('开始日期不能大于结束日期！')
    reversed.unmount()
  })
})
