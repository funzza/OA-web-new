/**
 * T-0064 [FAIL] 返工回归单测（a）：员工档案侧 P0 缺陷修复（Slice-R1）
 * 覆盖：P0-① 兼职职务选择写回 + 后端 StaffPartTimeDto 属性剥离与 8 键判空、
 *       P0-② 跨员工详细信息防串单（保存载荷白名单）。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as hrApi from '@/api/crm/hr'
import type { StaffDetailItem } from '@/api/crm/hr'
import {
  PART_TIME_FORM_KEYS,
  createPartTimeRow,
  hasPartTimeEmptyField,
  isPartTimeAllNull
} from '@/modules/crm-hr/composables/staffPure'
import StaffEditDialog from '@/modules/crm-hr/components/StaffEditDialog.vue'
import type { PartTimeRowModel, StaffFormModel } from '@/modules/crm-hr/types'
import { mockAdapter, postBody } from './crm-hr-spec-helpers'

/** 员工 A 的详情（后端 StaffDetailExtend：含假期余额与 *Name 展示扩展字段） */
const DETAIL_A = {
  staffId: 1001,
  idCard: '110101199003078611',
  inTime: '2020-01-02 00:00:00',
  haveAnnualVacation: 5,
  workYearHoliday: 3,
  expatriateHoliday: 2,
  maritalStatusName: '已婚',
  politicalStatusName: '党员',
  educationName: '本科',
  degreeName: '学士',
  healthName: '良好',
  partTimeList: [{ postId: 11, stationId: 5 }]
}

/** DefStaffDetail 落库字段（后端 StaffHandler.saveDetail 的 @RequestBody 实体，selective 更新非空列） */
const DETAIL_SAVE_KEYS = [
  'departureReason',
  'departureTime',
  'idCard',
  'idTerm',
  'inTime',
  'maritalStatus',
  'nextDate',
  'politicalStatus',
  'professionManageYear',
  'professionWorkYear',
  'staffId',
  'startWorkDate',
  'workYear'
]

/** 取第 index 次 submit 上报的载荷 */
function submitPayload(
  wrapper: VueWrapper,
  index: number
): { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] } {
  const events = wrapper.emitted('submit') as Array<[unknown]> | undefined
  return events?.[index]?.[0] as { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] }
}

/** 点击标准弹窗确定按钮并冲刷微任务（OaDialog 默认 append-to-body，DOM 挂载于 document.body） */
async function clickConfirm() {
  const btn = document.body.querySelector('.confirm-btn') as HTMLButtonElement | null
  expect(btn).not.toBeNull()
  btn?.click()
  await flushPromises()
}

/** 切到「填写兼职信息」页签 */
async function switchToPartTimeTab(wrapper: VueWrapper) {
  await wrapper.findAll('.el-tabs__item')[1]?.trigger('click')
  await flushPromises()
}

describe('T-0064 返工 P0-①：兼职职务选择写回与后端 DTO 属性剥离', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    // 离线桩：弹窗内选人/机构树组件的接口调用一律走桩，严禁触网
    mockAdapter([])
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('新增态选职务：行 postId 写回、stationId 清空、上报父级并进入提交载荷', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [{ postId: 11, shortName: '总经理', fullName: '总经理', sort: 1 }],
        stationList: [],
        partTimeStationList: {},
        editingRow: null
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await switchToPartTimeTab(wrapper)

    const pane = wrapper.findComponent({ name: 'StaffPartTimePane' })
    const rows = pane.props('rows') as PartTimeRowModel[]
    // ① 选职务：update:model-value 先写回行模型再清空岗位
    await pane.findAllComponents({ name: 'ElSelect' })[0].vm.$emit('update:modelValue', 11)
    await flushPromises()
    expect(wrapper.emitted('post-change')?.[0]).toEqual([0, 11])
    expect(rows[0].postId).toBe(11)
    expect(rows[0].stationId).toBe('')

    // ② 父级按职务回填岗位下拉后再选岗位
    await wrapper.setProps({ partTimeStationList: { 0: [{ stationId: 5, shortName: '总经办' }] } })
    await pane.findAllComponents({ name: 'ElSelect' })[1].vm.$emit('update:modelValue', 5)
    await flushPromises()
    expect(rows[0].stationId).toBe(5)

    // ③ 提交载荷携带真实选中的职务
    await clickConfirm()
    expect(submitPayload(wrapper, 0).partTimeInfoList[0].postId).toBe(11)
    expect(submitPayload(wrapper, 0).partTimeInfoList[0].stationId).toBe(5)
    wrapper.unmount()
  })

  it('编辑回填保真：DTO 扩展属性被剥离，提交行恰为 8 个表单键', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: {
          staffId: 9,
          staffName: '张三',
          partTimeInfoList: [
            {
              postId: 11,
              stationId: 5,
              orgId: 2,
              superiorId: 3,
              stationName: '',
              seqId: 9,
              staffId: 5,
              deleteMark: 0
            }
          ]
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()

    const row = submitPayload(wrapper, 0).partTimeInfoList[0]
    // 已存 postId/stationId 保留，不被清空
    expect(row.postId).toBe(11)
    expect(row.stationId).toBe(5)
    // 后端 DTO 扩展属性严禁进入行模型
    expect(Object.keys(row).sort()).toEqual([...PART_TIME_FORM_KEYS].sort())
    expect(row).not.toHaveProperty('stationName')
    expect(row).not.toHaveProperty('seqId')
    expect(row).not.toHaveProperty('staffId')
    expect(row).not.toHaveProperty('deleteMark')
    wrapper.unmount()
  })

  it('兼职判空只按 8 个表单键：含 stationName:"" 的脏行不得误判为未填完整', () => {
    const base: PartTimeRowModel = {
      orgId: '1',
      orgName: 'A',
      superiorId: '2',
      superior: 'B',
      postId: '3',
      stationId: '4',
      company: 'C',
      project: 'D'
    }
    // 模拟旧实现 { ...createPartTimeRow(), ...item } 散铺后端 DTO 后的行形态
    const polluted = Object.assign(base, {
      stationName: '',
      seqId: 9,
      staffId: 5,
      deleteMark: 0
    })
    expect(hasPartTimeEmptyField([polluted])).toBe(false)
    expect(isPartTimeAllNull([polluted])).toBe(false)
    // 语义不回退：整体空白行仍判为空，部分填写仍判为不完整
    expect(isPartTimeAllNull([createPartTimeRow()])).toBe(true)
    expect(hasPartTimeEmptyField([{ ...base, project: '' }])).toBe(true)
  })
})

describe('T-0064 返工 P0-②：跨员工详细信息防串单', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    mockAdapter([])
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  it('切到无详情员工 B 后保存：载荷只含 DefStaffDetail 落库字段，无上一员工假期残留', async () => {
    // 员工 B 无详情：后端 Jackson2Object 全局 null -> ""，响应体为空串。
    // 线上真实响应与声明类型不符（声明 StaffDetailItem、实值为空串），
    // 以联合类型变量加单次联合收窄 as 忠实还原该降级形态，严禁经 unknown 中转的伪类型断言。
    // 注：字面量 '' 须显式断言回联合类型，否则 const 会被控制流分析收窄成 ''，
    // 与对象类型 StaffDetailItem 不相交而报 TS2352（该断言为恒等放宽，非伪造类型）
    const emptyDetail: StaffDetailItem | '' = '' as StaffDetailItem | ''
    const detailSpy = vi
      .spyOn(hrApi, 'getStaffInfoDetailApi')
      .mockImplementation(({ staffId }) =>
        Promise.resolve(staffId === 1001 ? DETAIL_A : (emptyDetail as StaffDetailItem))
      )

    const { useStaffDetail } = await import('@/modules/crm-hr/composables/useStaffDetail')
    const staffDetail = useStaffDetail()
    // 先让字典请求落地，再只捕获保存请求（mockAdapter 仅记录最后一次请求配置）
    await flushPromises()
    const getConfig = mockAdapter(undefined)

    await staffDetail.loadDetail(1001)
    await flushPromises()
    // 切换员工：整体重置后再加载 B
    staffDetail.resetDetailData()
    await staffDetail.loadDetail(1002)
    await flushPromises()
    // B 无身份证号时用户手工补填（旧 doSaveDetail:1185-1188 身份证校验失败即阻断）
    staffDetail.detailForm.idCard = '110101199003078611'

    await staffDetail.saveDetail()
    await flushPromises()

    const body = postBody(getConfig())
    expect(getConfig()?.url).toBe('/staff/base/saveDetail')
    // postBody 返回 unknown：先 typeof 守卫收窄为 object 再断言，零强转
    expect(typeof body).toBe('object')
    if (typeof body !== 'object' || body === null) {
      throw new Error('保存请求体应为 JSON 对象')
    }
    expect(body).toHaveProperty('staffId', 1002)
    expect(Object.keys(body).sort()).toEqual(DETAIL_SAVE_KEYS)
    for (const key of [
      'haveAnnualVacation',
      'workYearHoliday',
      'expatriateHoliday',
      'maritalStatusName',
      'politicalStatusName',
      'educationName',
      'degreeName',
      'healthName',
      'partTimeList'
    ]) {
      expect(body).not.toHaveProperty(key)
    }
    expect(detailSpy).toHaveBeenCalledWith({ staffId: 1001 })
    expect(detailSpy).toHaveBeenCalledWith({ staffId: 1002 })
  })
})
