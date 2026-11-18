/**
 * T-0022/T-0064 员工管理视图与组件行为单测（T-0064 Slice A 拆分产物）
 * 覆盖员工表单校验与保存载荷（LI-093）、T-0064 泛型批量函数与新增纯函数加固、
 * StaffEditDialog 弹窗重开全字段重置与 Jackson2Object 空串防御（LI-024/LI-093/铁律⑤）。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import {
  checkBatchSelection,
  extractBatchIds,
  pickNonEmpty
} from '@/modules/crm-hr/composables/crmHrPure'
import {
  buildEduPayload,
  buildPrecvPayload,
  buildProjectPayload,
  buildStaffDetailPayload,
  buildStaffSavePayload,
  createPartTimeRow,
  createStaffDetailForm,
  createStaffForm,
  createStaffQuery,
  EXPERIENCE_MAX_COUNT,
  fillEducationName,
  hasPartTimeEmptyField,
  isCrmStaffRows,
  isPartTimeAllNull,
  mergeStaffEditRow,
  validateStaffSubmit
} from '@/modules/crm-hr/composables/staffPure'
import { ROSTER_COLUMNS, readRosterCell } from '@/modules/crm-hr/composables/rosterColumns'
import type { PartTimeRowModel, StaffFormModel } from '@/modules/crm-hr/types'
import StaffEditDialog from '@/modules/crm-hr/components/StaffEditDialog.vue'
import { mockAdapter } from './crm-hr-spec-helpers'

describe('T-0022 LI-093 回归单测：员工管理', () => {
  it('校验失败全部阻断：姓名/邮箱/身份证/兼职完整性', () => {
    const form = createStaffForm()
    expect(validateStaffSubmit(form, [createPartTimeRow()]).error).toBe('请填写员工姓名！')

    form.staffName = '张三'
    form.email = 'bad-email'
    expect(validateStaffSubmit(form, []).error).toBe('请输入正确的邮箱！')

    form.email = ''
    expect(validateStaffSubmit(form, []).error).toBe('请输入身份证号！')

    form.idCard = '110101199003078618'
    expect(validateStaffSubmit(form, []).error).toBe('身份证号码错误！请核对后重新提交')

    form.idCard = '110101199003078611'
    expect(validateStaffSubmit(form, []).isOk).toBe(true)

    const partialRow = { ...createPartTimeRow(), orgId: '1' }
    expect(validateStaffSubmit(form, [partialRow]).isOk).toBe(false)
    expect(validateStaffSubmit(form, [partialRow]).error).toContain('需完整填写所有兼职信息')
  })

  it('兼职行整体为空时提交空数组，部分填写时阻断', () => {
    expect(isPartTimeAllNull([createPartTimeRow()])).toBe(true)
    const partial = { ...createPartTimeRow(), company: 'A公司' }
    expect(isPartTimeAllNull([partial])).toBe(false)
    expect(hasPartTimeEmptyField([partial])).toBe(true)
    expect(
      hasPartTimeEmptyField([
        {
          ...createPartTimeRow(),
          orgId: '1',
          orgName: 'A',
          superiorId: '2',
          superior: 'B',
          postId: '3',
          stationId: '4',
          company: 'C',
          project: 'D'
        }
      ])
    ).toBe(false)
  })

  it('保存载荷：日期转毫秒、orgId 回填选中机构、兼职空数组', () => {
    const form = createStaffForm()
    form.staffId = ''
    form.staffName = '张三'
    form.idCard = '110101199003078611'
    form.birthday = '2024-06-01'
    form.officeDate = ''
    const payload = buildStaffSavePayload({
      form,
      partTimeInfoList: [createPartTimeRow()],
      selectedOrgId: 88
    })
    expect(payload.birthday).toBe(new Date('2024/06/01').getTime())
    expect(payload.officeDate).toBe('')
    expect(payload.orgId).toBe(88)
    expect(payload.partTimeInfoList).toEqual([])
  })

  it('详细信息保存载荷：三个日期字段转毫秒', () => {
    const form = createStaffDetailForm()
    form.inTime = '2024-06-01'
    form.departureTime = ''
    form.nextDate = '2024-07-01'
    const payload = buildStaffDetailPayload(form, 5)
    expect(payload.staffId).toBe(5)
    expect(payload.inTime).toBe(new Date('2024/06/01').getTime())
    expect(payload.departureTime).toBe('')
    expect(payload.nextDate).toBe(new Date('2024/07/01').getTime())
  })

  it('三类经历上限为 3/3/2', () => {
    expect(EXPERIENCE_MAX_COUNT).toEqual({ precv: 3, project: 3, edu: 2 })
  })

  it('三类经历保存载荷分别走各自数组字段且日期转毫秒', () => {
    const precv = buildPrecvPayload(5, [{ companyName: 'A', beginDate: '2024-06-01', endDate: '' }])
    expect(precv).toEqual({
      staffId: 5,
      precvs: [{ companyName: 'A', beginDate: new Date('2024/06/01').getTime(), endDate: '' }]
    })
    const project = buildProjectPayload(5, [
      { scale: '大型', beginDate: '2024-06-01', endDate: '' }
    ])
    expect(project.projects[0].beginDate).toBe(new Date('2024/06/01').getTime())
    const edu = buildEduPayload(5, [{ major: '土木', beginDate: '2024-06-01', endDate: '' }])
    expect(edu).toEqual({
      entId: '',
      staffId: 5,
      educations: [{ major: '土木', beginDate: new Date('2024/06/01').getTime(), endDate: '' }]
    })
  })

  it('员工查询默认值：state 默认 1（只显示有效员工）', () => {
    const query = createStaffQuery()
    expect(query.state).toBe(1)
    expect(query.deleteMark).toBe(0)
    expect(query.pageSize).toBe(10)
  })

  it('员工保存载荷：后端 Date 字段（生日/入职日期）必须转毫秒，兼容 "yyyy-MM-dd HH:mm:ss" 回显值', () => {
    const form = createStaffForm()
    form.staffName = '张三'
    form.idCard = '110101199003078611'
    form.birthday = '1990-05-15' // 弹窗内经 toDateInputValue 归一化后的值
    form.officeDate = '2024-06-01 00:00:00' // 后端 GET 返回值形态
    const payload = buildStaffSavePayload({ form, partTimeInfoList: [], selectedOrgId: 1 })
    expect(payload.birthday).toBe(new Date('1990/05/15').getTime())
    expect(payload.officeDate).toBe(new Date('2024/06/01 00:00:00').getTime())
  })

  it('编辑员工合并详情时保留列表行兼职信息（详情接口不返回兼职表）', () => {
    const row = {
      staffId: 5,
      staffName: '张三',
      orgId: 1,
      partTimeInfoList: [{ orgId: 9, orgName: '分公司' }]
    }
    // 详情接口不返回 partTimeInfoList（后端 info 分支未查兼职表）
    const info = { staffId: 5, staffName: '张三', mobile: '13800000000' }
    const merged = mergeStaffEditRow(row, info)
    expect(merged.mobile).toBe('13800000000')
    expect(merged.partTimeInfoList).toEqual([{ orgId: 9, orgName: '分公司' }])
    // 详情确实带回兼职时以详情为准
    const merged2 = mergeStaffEditRow(row, { ...info, partTimeInfoList: [{ orgId: 10 }] })
    expect(merged2.partTimeInfoList).toEqual([{ orgId: 10 }])
    // 详情拉取失败时回退行数据
    expect(mergeStaffEditRow(row, null)).toBe(row)
  })

  it('三类经历已存记录日期原样回传（教育经历毫秒串不被清空）', () => {
    const edu = buildEduPayload(5, [
      { major: '土木', beginDate: '1472659200000', endDate: '1472659200000' }
    ])
    expect(edu.educations[0].beginDate).toBe(1472659200000)
    const precv = buildPrecvPayload(5, [
      { companyName: 'A', beginDate: '2016-09-01 00:00:00', endDate: '' }
    ])
    expect(precv.precvs[0].beginDate).toBe(new Date('2016/09/01 00:00:00').getTime())
    expect(precv.precvs[0].endDate).toBe('')
  })
})

describe('T-0064 泛型批量函数与纯函数加固回归（Slice A）', () => {
  it('checkBatchSelection 泛型签名：具名实体数组直接传入，state 语义原样保留', () => {
    // 批量启用要求全部 state==0；批量停用要求全部 state==1；删除不校验 state
    const rows = [
      { staffId: 1, state: 0 },
      { staffId: 2, state: 0 }
    ]
    expect(checkBatchSelection(rows, 'enable', 'staffId').isOk).toBe(true)
    expect(checkBatchSelection(rows, 'disable', 'staffId').error).toBe('不能停用已经停用的信息！')
    expect(checkBatchSelection(rows, 'delete', 'staffId').isOk).toBe(true)
    // Jackson2Object 空串：state 为 '' 时既不是 '0' 也不是 '1'，两侧一律拦截
    const emptyStateRows = [{ staffId: 3, state: '' }]
    expect(checkBatchSelection(emptyStateRows, 'enable', 'staffId').isOk).toBe(false)
    expect(checkBatchSelection(emptyStateRows, 'disable', 'staffId').isOk).toBe(false)
  })

  it('extractBatchIds 重载：具名主键 + 缺省 id 两种调用均滤除空值', () => {
    expect(extractBatchIds([{ postId: 7 }, { postId: '' }, { postId: null }], 'postId')).toEqual([
      7
    ])
    // 重载②：缺省 idName 时取 'id'
    expect(extractBatchIds([{ id: '5' }, { id: '' }, { id: undefined }])).toEqual(['5'])
    expect(extractBatchIds([])).toEqual([])
  })

  it('isCrmStaffRows 契约守卫：仅当每行均含 staffId/staffName 时收窄', () => {
    expect(isCrmStaffRows([{ staffId: 1, staffName: '张三' }])).toBe(true)
    expect(isCrmStaffRows([{ staffId: 1 }])).toBe(false)
    expect(isCrmStaffRows(['张三'])).toBe(false)
    expect(isCrmStaffRows([])).toBe(true)
  })

  it('pickNonEmpty：空串/null/undefined 回落兜底，0 与 "0" 是有效值不得被兜底', () => {
    expect(pickNonEmpty('', '0')).toBe('0')
    expect(pickNonEmpty(null, 1)).toBe(1)
    expect(pickNonEmpty(undefined, 'x')).toBe('x')
    expect(pickNonEmpty(0, 5)).toBe(0)
    expect(pickNonEmpty<string | number>('0', 5)).toBe('0')
    expect(pickNonEmpty(88, 0)).toBe(88)
  })

  it('fillEducationName 泛型：命中字典补 educationName，未命中原样返回', () => {
    const dict = [{ keyValue: 1, valueName: '本科' }]
    expect(fillEducationName({ education: 1, major: '土木' }, dict)).toEqual({
      education: 1,
      major: '土木',
      educationName: '本科'
    })
    expect(fillEducationName({ education: 9, major: '土木' }, dict)).toEqual({
      education: 9,
      major: '土木'
    })
  })

  it('readRosterCell：按列 key 读单元格且不依赖索引签名', () => {
    const row = { id: 1, name: '张三', inTime: 1717171200000 }
    const col = ROSTER_COLUMNS.find((item) => item.key === 'inTime')
    expect(col).toBeDefined()
    expect(readRosterCell(row, col!)).toBe(1717171200000)
    const nameCol = ROSTER_COLUMNS.find((item) => item.key === 'name')
    expect(readRosterCell(row, nameCol!)).toBe('张三')
  })
})

describe('T-0064 员工编辑弹窗：重开全字段重置与 Jackson2Object 空串防御（LI-024/LI-093/铁律⑤）', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    vi.restoreAllMocks()
    // 离线桩：弹窗内选人/机构树/规则组组件的接口调用一律走桩，严禁触网
    mockAdapter([])
  })

  afterEach(() => {
    container.remove()
    document.body.innerHTML = ''
  })

  /** 点击标准弹窗确定按钮并冲刷微任务（OaDialog 默认 append-to-body，DOM 挂载于 document.body） */
  async function clickConfirm() {
    const btn = document.body.querySelector('.confirm-btn') as HTMLButtonElement | null
    expect(btn).not.toBeNull()
    btn?.click()
    await flushPromises()
  }

  /** 取第 index 次 submit 上报的载荷 */
  function submitPayload(
    wrapper: VueWrapper,
    index: number
  ): { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] } {
    const events = wrapper.emitted('submit') as Array<[unknown]> | undefined
    return events?.[index]?.[0] as { form: StaffFormModel; partTimeInfoList: PartTimeRowModel[] }
  }

  it('编辑回填后以新增态重开：主键/姓名/兼职明细全量重置，无上一条记录残留', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: 88,
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: {
          staffId: 501,
          staffName: '张三',
          sex: 1,
          staffState: 2,
          orgId: 88,
          orgName: '甲公司',
          superiorId: 9,
          superiorName: '李四',
          postId: 3,
          stationId: 4,
          partTimeInfoList: [
            {
              orgId: 77,
              orgName: '分公司',
              superiorId: 8,
              superior: '王五',
              postId: 5,
              stationId: 6,
              company: '丙公司',
              project: 'P项目'
            }
          ]
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()

    const first = submitPayload(wrapper, 0)
    expect(first.form.staffId).toBe(501)
    expect(first.form.staffName).toBe('张三')
    expect(first.form.superior).toBe('李四')
    expect(first.partTimeInfoList[0]).toMatchObject({
      orgId: 77,
      orgName: '分公司',
      superior: '王五',
      company: '丙公司'
    })

    // 关闭后以新增态重开：必须走 createStaffForm() 全量重置
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true, editingRow: null })
    await flushPromises()
    await clickConfirm()

    const second = submitPayload(wrapper, 1)
    expect(second.form.staffId).toBe('')
    expect(second.form.staffName).toBe('')
    expect(second.form.superior).toBe('')
    expect(second.form.orgId).toBe(88)
    expect(second.partTimeInfoList).toEqual([createPartTimeRow()])
    wrapper.unmount()
  })

  it('Jackson2Object 空串防御：sex/staffState/orgId 等空串显式回落默认值，主键不回漏', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: {
          staffId: 502,
          staffName: '赵六',
          sex: '',
          staffState: '',
          jobLevel: '',
          orgId: '',
          postId: '',
          stationId: '',
          superiorId: '',
          age: '',
          imageId: ''
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()

    const payload = submitPayload(wrapper, 0)
    // 后端把 null 序列化为 ''：`?? ` 不会触发于空串，必须显式 `!== '' && != null` 守卫
    // sex/jobLevel 后端为 Integer 列，空串回落为数字 0 / ''（选项 :value 同为数字，=== 才匹配）
    expect(payload.form.sex).toBe(0)
    expect(payload.form.staffState).toBe(1)
    expect(payload.form.jobLevel).toBe('')
    expect(payload.form.orgId).toBe(0)
    // 主键与姓名仍按真实值回填
    expect(payload.form.staffId).toBe(502)
    expect(payload.form.staffName).toBe('赵六')
    wrapper.unmount()
  })

  it('连续切换两条编辑记录：第二条整体覆盖，无主键/兼职明细串台', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: {
          staffId: 601,
          staffName: '甲',
          partTimeInfoList: [{ orgId: 11, orgName: '一机构', company: '一公司' }]
        }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    await clickConfirm()
    expect(submitPayload(wrapper, 0).form.staffName).toBe('甲')
    expect(submitPayload(wrapper, 0).partTimeInfoList[0]).toMatchObject({ orgId: 11 })

    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({
      modelValue: true,
      editingRow: {
        staffId: 602,
        staffName: '乙',
        partTimeInfoList: [{ orgId: 22, orgName: '二机构', company: '二公司' }]
      }
    })
    await flushPromises()
    await clickConfirm()

    const second = submitPayload(wrapper, 1)
    expect(second.form.staffId).toBe(602)
    expect(second.form.staffName).toBe('乙')
    expect(second.partTimeInfoList).toHaveLength(1)
    expect(second.partTimeInfoList[0]).toMatchObject({ orgId: 22, orgName: '二机构' })
    wrapper.unmount()
  })
})
