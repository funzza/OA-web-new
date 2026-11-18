/**
 * T-0064 [FAIL] 返工回归单测（b）：员工档案侧 P1 与交互缺陷修复（Slice-R1）
 * 覆盖：P1-③ 性别/职级下拉类型归一回显中文 label、P1-④ 学历下拉类型归一与 0 值守卫、
 *       交互② 行内操作不冒泡触发 row-click、交互③ 规则组页签 staffId 联动。
 * 一律离线 mock，严禁依赖后端或网络。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as flowEngineApi from '@/api/flow/engineManage'
import StaffEditDialog from '@/modules/crm-hr/components/StaffEditDialog.vue'
import StaffExperienceDialog from '@/modules/crm-hr/components/StaffExperienceDialog.vue'
import StaffGridPanel from '@/modules/crm-hr/components/StaffGridPanel.vue'
import StaffRuleGroupTab from '@/modules/crm-hr/components/StaffRuleGroupTab.vue'
import { mockAdapter } from './crm-hr-spec-helpers'

describe('T-0064 返工 P1-③：性别/职级下拉回显中文 label', () => {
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

  /** 按 el-form-item 标签定位内部 el-select（规避弹窗 append-to-body 后的 DOM teleport） */
  function selectOfLabel(root: VueWrapper, label: string) {
    const item = root
      .findAllComponents({ name: 'ElFormItem' })
      .find((it) => it.props('label') === label)
    return item?.findComponent({ name: 'ElSelect' })
  }

  it('编辑态 sex="1"/jobLevel="0"：选中「女」「基层员工」而非裸编码', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: { staffId: 7, staffName: '张三', sex: '1', jobLevel: '0' }
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const sexSelect = selectOfLabel(wrapper, '性别：')
    const jobLevelSelect = selectOfLabel(wrapper, '员工职级：')
    expect(sexSelect?.props('modelValue')).toBe(1)
    expect(jobLevelSelect?.props('modelValue')).toBe(0)
    expect(sexSelect?.text()).toContain('女')
    expect(jobLevelSelect?.text()).toContain('基层员工')
    wrapper.unmount()
  })

  it('新增态性别默认选中「男」', async () => {
    const wrapper = mount(StaffEditDialog, {
      props: {
        modelValue: true,
        selectedOrgId: '',
        stateList: [],
        dutyList: [],
        stationList: [],
        partTimeStationList: {},
        editingRow: null
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const sexSelect = selectOfLabel(wrapper, '性别：')
    expect(sexSelect?.props('modelValue')).toBe(0)
    expect(sexSelect?.text()).toContain('男')
    wrapper.unmount()
  })
})

describe('T-0064 返工 P1-④：学历下拉类型归一与 0 值守卫', () => {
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

  const eduForm = (education: number | string) => ({
    education,
    mode: '全日制',
    beginDate: '2016-09-01',
    endDate: '2020-06-30',
    school: '某大学',
    major: '土木工程'
  })

  it('学历数字回显中文名（字典 keyValue 字符串与数字均可匹配）', async () => {
    const wrapper = mount(StaffExperienceDialog, {
      props: {
        modelValue: true,
        mode: 'edu',
        precvForm: { companyName: '', post: '', beginDate: '', endDate: '' },
        projectForm: { beginDate: '', endDate: '', scale: '', post: '' },
        eduForm: eduForm(1),
        educationItems: [{ keyValue: '1', valueName: '本科' }]
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'ElSelect' }).text()).toContain('本科')
    wrapper.unmount()
  })

  it('学历 0 值守卫：字典 keyValue=0 时选中「小学」，不被判为未填写', async () => {
    const wrapper = mount(StaffExperienceDialog, {
      props: {
        modelValue: true,
        mode: 'edu',
        precvForm: { companyName: '', post: '', beginDate: '', endDate: '' },
        projectForm: { beginDate: '', endDate: '', scale: '', post: '' },
        eduForm: eduForm(0),
        educationItems: [{ keyValue: 0, valueName: '小学' }]
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const select = wrapper.findComponent({ name: 'ElSelect' })
    expect(select.text()).toContain('小学')
    expect(select.text()).not.toContain('请选择学历')
    wrapper.unmount()

    // 学历 0 是合法字典项：提交校验不得按假值判空而阻断
    const { useStaffDetail } = await import('@/modules/crm-hr/composables/useStaffDetail')
    const staffDetail = useStaffDetail()
    await flushPromises()
    staffDetail.experienceMode.value = 'edu'
    Object.assign(staffDetail.eduForm, eduForm(0))
    expect(staffDetail.submitExperienceDialog()).toBe(true)
    expect(staffDetail.educations.value[0]?.education).toBe(0)
  })
})

describe('T-0064 返工交互②③：行内操作不冒泡 / 规则组页签 staffId 联动', () => {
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

  const staffRow = {
    staffId: 1,
    staffName: '张三',
    stationName: '工程师',
    mobile: '13800000000',
    orgName: '甲公司',
    state: 1
  }

  it('行内「编辑」点击不触发 row-click emit（不改变选中员工）', async () => {
    const wrapper = mount(StaffGridPanel, {
      props: {
        list: [staffRow],
        total: 1,
        loading: false,
        pageNo: 1,
        pageSize: 10,
        staffName: '',
        stationName: '',
        onlyValid: false,
        selectedRows: [],
        crossEnterprise: false,
        selectedStaffId: 1
      },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    const editBtn = wrapper.findAll('.el-table__row .el-button')[0]
    await editBtn.trigger('click')
    await flushPromises()
    expect(wrapper.emitted('edit')?.[0]?.[0]).toMatchObject({ staffId: 1 })
    expect(wrapper.emitted('row-click')).toBeUndefined()

    // 反证：点击行内非按钮单元格仍会冒泡到 row-click（证明表格接线本身是活的）
    await wrapper.findAll('.el-table__row td')[1].trigger('click')
    await flushPromises()
    expect(wrapper.emitted('row-click')).toHaveLength(1)
    wrapper.unmount()
  })

  it('StaffRuleGroupTab staffId 变化后再次请求规则组接口', async () => {
    const listSpy = vi.spyOn(flowEngineApi, 'listFlowGroupByStaffIdApi').mockResolvedValue([])
    const wrapper = mount(StaffRuleGroupTab, {
      props: { staffId: 1001 },
      attachTo: container,
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(1)
    expect(listSpy).toHaveBeenCalledWith({ staffId: 1001 })

    await wrapper.setProps({ staffId: 1002 })
    await flushPromises()
    expect(listSpy).toHaveBeenCalledTimes(2)
    expect(listSpy).toHaveBeenLastCalledWith({ staffId: 1002 })
    wrapper.unmount()
  })
})
