/**
 * T-0037 settings 组 —— 四个设置页视图单元测试
 * 覆盖：员工设置（加载分支/文案/搜索重置/配置跳转/页码恢复/守卫/部分权限）、
 * 部门设置（三组启停/评审部门删除与弹窗保存/守卫）、总体设置（周期发现与读取、
 * 保存 PUT payload、缩短确认、版本冲突重读）、员工考核配置（行缓存回退/规则保存
 * payload/contentType 联动/启停与周期切换/返回页码回写）。
 * 全部接口经 vi.spyOn mock src/api/performance-v1/*，不依赖真实后端（D19）。
 *
 * 对照旧前端（基准 76d3468）：setting/ 四页面（行号见各断言注释）。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, type Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import {
  createMemoryHistory,
  createRouter,
  RouterView,
  type NavigationFailure,
  type Router
} from 'vue-router'
import { createPinia, type Pinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as settingsApi from '@/api/performance-v1/settings'
import * as formBuilderApi from '@/api/performance-v1/form-builder'
import * as orgApi from '@/api/performance-v1/org'
import * as departmentApi from '@/api/performance-v1/department'
import * as v2SettingsApi from '@/api/performance-v1/v2-settings'
import type {
  V2SettingsPayload,
  V2SettingsResource,
  V2UpdateSettingsPayload
} from '@/api/performance-v1/v2-settings'
import { SAVE_ERROR_TEXTS } from '@/modules/performance-v1/composables/generalSettingsModel'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import { performanceSharedSettingsExtend } from './fixtures'

// 本文件 33 个用例全部经 mountAt 真实挂载视图（Element Plus 全量插件 +
// 真实路由 + 视图组件依赖链），单用例常触 5s；全量并发下首挂/重渲染会
// 超出 vitest 默认 testTimeout。此处仅对本测试文件放宽至 60s
// （vi.setConfig 作用域为当前文件，不改全局配置）。
vi.setConfig({ testTimeout: 60_000 })

function pageOf<T>(
  list: T[],
  overrides?: { total?: number; pageSize?: number; pages?: number; pageNum?: number }
) {
  return {
    list,
    total: list.length,
    pageSize: 10,
    pages: 1,
    pageNum: 1,
    ...overrides
  }
}

/**
 * 选人弹窗替身：公共层 OaStaffPickerDialog 打开即请求人员与机构树，
 * 单测以同名 stub 承接 v-model 与 confirm 回传（查询+单选回传 staffId+姓名）。
 */
const StaffPickerStub: Component = {
  name: 'OaStaffPickerDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '' }
  },
  emits: ['update:modelValue', 'confirm', 'cancel'],
  setup: () => () => h('div', { class: 'staff-picker-stub' })
}

let router: Router
let wrapper: VueWrapper | null = null

/** 经 RouterView 挂载目标路由，保证 useCountdownGuard 的路由离开守卫可用 */
async function mountAt(path: string, pinia: Pinia = createPinia()) {
  router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  await router.push(path)
  await router.isReady()
  wrapper = mount(
    { setup: () => () => h(RouterView) },
    {
      global: {
        plugins: [ElementPlus, pinia, router],
        stubs: { OaStaffPickerDialog: StaffPickerStub }
      },
      attachTo: document.body
    }
  )
  await flushPromises()
  return wrapper
}

function findButtonByText(text: string) {
  return wrapper?.findAll('button').find((button) => button.text().trim() === text)
}

async function clickButton(text: string) {
  const button = findButtonByText(text)
  if (button) {
    await button.trigger('click')
    await flushPromises()
    return
  }
  const domBtn = Array.from(document.body.querySelectorAll('button')).find(
    (btn) => btn.textContent?.trim() === text
  )
  expect(domBtn, `按钮 ${text} 应存在`).toBeTruthy()
  domBtn?.click()
  await flushPromises()
}

function findInputByPlaceholder(placeholder: string) {
  return wrapper?.findAll('input').find((item) => item.attributes('placeholder') === placeholder)
}

/** 取最近一次 PUT /settings 的请求体 */
function lastSavedPayload(): V2UpdateSettingsPayload {
  const payload = vi.mocked(v2SettingsApi.updateV2Settings).mock.calls.at(-1)?.[0]
  expect(payload, '应已发起保存请求').toBeTruthy()
  return payload as V2UpdateSettingsPayload
}

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  document.body.innerHTML = ''
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(
    'confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>
  )

  vi.spyOn(settingsApi, 'getSettingsExtend').mockResolvedValue({
    ...performanceSharedSettingsExtend
  })
  vi.spyOn(settingsApi, 'getStaffAssessmentRule').mockResolvedValue(null)
  vi.spyOn(settingsApi, 'setEmployeeAssessmentRule').mockResolvedValue('')
  vi.spyOn(settingsApi, 'toggleStaffAssessment').mockResolvedValue('')
  vi.spyOn(settingsApi, 'setStaffPerformancePeriod').mockResolvedValue('')
  vi.spyOn(settingsApi, 'setEvaluatorStaff').mockResolvedValue('')
  vi.spyOn(formBuilderApi, 'pageList').mockResolvedValue(pageOf([]))
  vi.spyOn(formBuilderApi, 'pageListByOrgId').mockResolvedValue([])
  vi.spyOn(orgApi, 'listOrg').mockResolvedValue([{ orgId: 3, orgName: '财务部' }])
  vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf([]))
  vi.spyOn(departmentApi, 'getOptionalList').mockResolvedValue([])
  vi.spyOn(departmentApi, 'removeRelation').mockResolvedValue('')
  vi.spyOn(departmentApi, 'setMutualEvaluationRelation').mockResolvedValue('')
  vi.spyOn(settingsApi, 'setDeptPerformanceStateByOrg').mockResolvedValue('')
  vi.spyOn(settingsApi, 'setDeptSelfEvaluationStateByOrg').mockResolvedValue('')
  vi.spyOn(settingsApi, 'setDeptMutualEvaluationStateByOrg').mockResolvedValue('')
  vi.spyOn(v2SettingsApi, 'discoverPeriods').mockResolvedValue({
    items: [
      { periodType: 'MONTHLY', periodKey: '2026-10', configWritable: true, label: '月度 2026-10' }
    ],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-10' }
  })
  vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue({})
  vi.spyOn(v2SettingsApi, 'updateV2Settings').mockResolvedValue({})
  vi.spyOn(v2SettingsApi, 'listStaffCandidates').mockResolvedValue({ list: [], total: 0 })
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('EmployeeSettingView（旧 setting/EmployeeSetting.vue）', () => {
  const rows = [
    {
      staffId: 1,
      orgName: '财务部',
      stationName: '会计',
      staffName: '李四',
      jobLevel: 1,
      performanceCycle: 1,
      contentType: 0,
      evaluationType: 0,
      carryForwardEnabled: 1,
      disableAssessment: 1,
      formId: '',
      evaluatorStaff: '王五'
    },
    {
      staffId: 2,
      orgName: '工程部',
      stationName: '工程师',
      staffName: '赵六',
      jobLevel: 5,
      performanceCycle: 0,
      contentType: 1,
      evaluationType: 1,
      carryForwardEnabled: 0,
      disableAssessment: 0,
      formId: 'F9',
      evaluatorStaff: ''
    },
    {
      staffId: 3,
      orgName: '行政部',
      stationName: '专员',
      staffName: '钱八',
      jobLevel: '',
      performanceCycle: 0,
      contentType: 9,
      evaluationType: 9,
      carryForwardEnabled: 9,
      disableAssessment: 0,
      formId: '',
      evaluatorStaff: ''
    }
  ]

  it('管理员分支：默认筛选调 pageList，渲染列文案/状态列/条幅（旧 :96-146/:397-413）', async () => {
    vi.spyOn(formBuilderApi, 'pageList').mockResolvedValue(pageOf(rows, { total: 12, pages: 2 }))
    await mountAt('/performance/EmployeeSetting')

    expect(formBuilderApi.pageList).toHaveBeenCalledWith({
      pageNo: 1,
      pageSize: 10,
      userName: '',
      orgId: '',
      configured: '',
      disableAssessment: '',
      performanceCycle: '',
      contentType: '',
      evaluationType: '',
      jobLevel: ''
    })
    expect(formBuilderApi.pageListByOrgId).not.toHaveBeenCalled()

    const text = wrapper?.text() ?? ''
    expect(text).toContain('管理层员工')
    expect(text).toContain('未定义')
    expect(text).toContain('季度考核')
    expect(text).toContain('月度考核')
    expect(text).toContain('指标评分表')
    expect(text).toContain('工作计划表')
    expect(text).toContain('分数制')
    expect(text).toContain('等级制')
    expect(text).toContain('上期计划续入')
    expect(text).toContain('不续入')
    expect(text).toContain('已停用')
    expect(text).toContain('未配置')
    expect(text).toContain('已配置')
    expect(text).toContain('基层（月度考核）员工考核：')
    expect(text).toContain('已启用')
    expect(text).toContain('管理层（季度考核）员工考核：')
  })

  it('搜索按钮按当前条件重查；重置恢复默认（旧 :62-63/:416-419）', async () => {
    await mountAt('/performance/EmployeeSetting')
    const spy = vi.mocked(formBuilderApi.pageList)
    const callsAfterLoad = spy.mock.calls.length

    const userNameInput = findInputByPlaceholder('用户名称')
    expect(userNameInput, '用户名称输入框应存在').toBeTruthy()
    await userNameInput?.setValue('李四')
    await clickButton('搜索')
    expect(spy.mock.calls.length).toBeGreaterThan(callsAfterLoad)
    expect(spy.mock.calls.at(-1)?.[0]).toEqual(
      expect.objectContaining({ userName: '李四', pageNo: 1 })
    )

    await clickButton('重置')
    expect(spy.mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({ userName: '', pageNo: 1 }))
  })

  it('「配置」写行缓存并携带 staffId/curPage 跳详情（旧 :466-473）', async () => {
    vi.spyOn(formBuilderApi, 'pageList').mockResolvedValue(pageOf(rows))
    await mountAt('/performance/EmployeeSetting')
    const pushSpy = vi
      .spyOn(router, 'push')
      .mockResolvedValue(undefined as void | NavigationFailure | undefined)

    await clickButton('配置')

    const cached = JSON.parse(
      sessionStorage.getItem('performance_employee_config_row_1') ?? 'null'
    ) as { staffId?: number } | null
    expect(cached?.staffId).toBe(1)
    expect(pushSpy).toHaveBeenCalledWith({
      path: '/performance/EmployeeConfigDetail',
      query: { staffId: 1, curPage: 1 }
    })
  })

  it('从详情返回：bakPage 作为本次页码且用后清除（旧 :342-347/:390-392）', async () => {
    sessionStorage.setItem('performance_employee_setting_filter', JSON.stringify({ curPage: 3 }))
    const spy = vi.spyOn(formBuilderApi, 'pageList').mockResolvedValue(pageOf([]))
    await mountAt('/performance/EmployeeSetting')

    expect(spy.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ pageNo: 3 }))
    expect(sessionStorage.getItem('performance_employee_setting_filter')).toBeNull()
  })

  it('两周期均未启用：倒计时守卫替换整页且不查列表（旧 :178-181/:338-341）', async () => {
    vi.spyOn(settingsApi, 'getSettingsExtend').mockResolvedValue({
      ...performanceSharedSettingsExtend,
      enableEmployeePerformance: false,
      enableManagerPerformance: false
    })
    const spy = vi.spyOn(formBuilderApi, 'pageList')
    await mountAt('/performance/EmployeeSetting')

    expect(wrapper?.text()).toContain('请先到考核总体设置中启用员工绩效考核')
    expect(wrapper?.text()).toContain('秒后自动返回')
    expect(spy).not.toHaveBeenCalled()
  })

  it('部分权限：orgId 强制本人部门、走 pageListByOrgId、筛选与配置禁用（旧 :333-335/:397-404）', async () => {
    const pinia = createPinia()
    const auth = useAuthStore(pinia)
    auth.userInfo = {
      orgId: 42,
      roleDtoList: [{ roleName: '绩效考核表配置角色' }]
    } as Partial<UserInfo> as UserInfo
    const rowsByOrg = [{ ...rows[0] }]
    vi.spyOn(formBuilderApi, 'pageListByOrgId').mockResolvedValue(rowsByOrg)
    await mountAt('/performance/EmployeeSetting', pinia)

    expect(formBuilderApi.pageListByOrgId).toHaveBeenCalledWith(
      expect.objectContaining({ orgId: 42 })
    )
    expect(formBuilderApi.pageList).not.toHaveBeenCalled()

    const text = wrapper?.text() ?? ''
    expect(text).toContain('李四')
    expect(findButtonByText('配置')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('搜索')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('重置')?.attributes('disabled')).toBeDefined()
  })
})

describe('DepartmentSettingView（旧 setting/DepartmentSetting.vue）', () => {
  const relationRows = [
    {
      evaluatedOrgId: 11,
      evaluatedOrgName: '财务部',
      headName: '钱七',
      employeeNumber: 8,
      evaluatingCount: 2,
      evaluatingOrgList: [
        { orgId: 21, orgName: '质检部', relationId: 77 },
        { orgId: 22, orgName: '工程部', relationId: 78 }
      ],
      disablePerformance: 0,
      disableSelfEvaluation: 0,
      disableMutualEvaluation: 0,
      disableEvaluation: 0
    },
    {
      evaluatedOrgId: 12,
      evaluatedOrgName: '行政部',
      headName: '孙八',
      employeeNumber: 5,
      evaluatingCount: 0,
      evaluatingOrgList: null,
      disablePerformance: 1,
      disableSelfEvaluation: 1,
      disableMutualEvaluation: 1,
      disableEvaluation: 1
    }
  ]

  it('渲染条幅、评审部门两列与禁用列；停用行只保留考核打分组（旧 :5-19/:25-46/:49-69）', async () => {
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf(relationRows))
    await mountAt('/performance/DepartmentSetting')

    const text = wrapper?.text() ?? ''
    expect(text).toContain('部门工作自评：')
    expect(text).toContain('已启用')
    expect(text).toContain('质检部')
    expect(text).toContain('工程部')
    expect(text).toContain('钱七')
    // disableMutualEvaluation==1 → 数量列「已禁用」；disableEvaluation==1 → 列表列「已禁用」
    expect(text).toContain('已禁用')
    // 启用行（disablePerformance=0）：自评/互评为「禁用」态按钮 + 禁用考核打分 + 添加评审部门
    expect(findButtonByText('禁用自评')).toBeTruthy()
    expect(findButtonByText('禁用互评')).toBeTruthy()
    expect(findButtonByText('禁用考核打分')).toBeTruthy()
    expect(findButtonByText('添加评审部门')).toBeTruthy()
    // 停用行（disablePerformance=1）：仅「启用考核打分」，不渲染自评/互评组与添加评审部门
    expect(findButtonByText('启用考核打分')).toBeTruthy()
    expect(findButtonByText('启用自评')).toBeUndefined()
    expect(findButtonByText('启用互评')).toBeUndefined()
    expect(
      wrapper?.findAll('button').filter((button) => button.text().trim() === '添加评审部门')
    ).toHaveLength(1)
  })

  it('禁用考核打分：confirm + setDeptPerformanceStateByOrg + toast + 重查（旧 :286-305）', async () => {
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf(relationRows))
    await mountAt('/performance/DepartmentSetting')

    await clickButton('禁用考核打分')

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '禁用后则该部门无需参与考核,您选择停用考核的部门是: 财务部。 您确认停用嘛?',
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(settingsApi.setDeptPerformanceStateByOrg).toHaveBeenCalledWith({
      orgId: 11,
      state: 1
    })
    expect(ElMessage.success).toHaveBeenCalledWith('财务部 考核 停用 成功')
    expect(departmentApi.relationPageList).toHaveBeenCalledTimes(2)
  })

  it('启用互评：残缺确认文案按旧原文（旧 :334-339）', async () => {
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(
      pageOf([
        {
          evaluatedOrgId: 13,
          evaluatedOrgName: '人事部',
          headName: '周九',
          employeeNumber: 4,
          evaluatingCount: 0,
          evaluatingOrgList: [],
          disablePerformance: 0,
          disableSelfEvaluation: 1,
          disableMutualEvaluation: 1,
          disableEvaluation: 0
        }
      ])
    )
    await mountAt('/performance/DepartmentSetting')

    await clickButton('启用互评')

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '启用后则该部门需要参与部门,您选择启用的部门是: 人事部。 您确认启用嘛?',
      '提示',
      expect.anything()
    )
    expect(settingsApi.setDeptMutualEvaluationStateByOrg).toHaveBeenCalledWith({
      orgId: 13,
      state: 0
    })
    expect(ElMessage.success).toHaveBeenCalledWith('人事部 部门互评 启用 成功')
  })

  it('评审部门 x 删除：本地移除 + removeRelation，无确认无回查（旧 :361-372）', async () => {
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf(relationRows))
    await mountAt('/performance/DepartmentSetting')
    const confirmSpy = vi.mocked(ElMessageBox.confirm)

    const removeButton = wrapper?.findAll('button').find((button) => button.text().trim() === 'x')
    await removeButton?.trigger('click')
    await flushPromises()

    expect(confirmSpy).not.toHaveBeenCalled()
    expect(departmentApi.removeRelation).toHaveBeenCalledWith({ relationId: 77 })
    expect(departmentApi.relationPageList).toHaveBeenCalledTimes(1)
    expect(wrapper?.text()).not.toContain('质检部')
    expect(wrapper?.text()).toContain('工程部')
  })

  it('添加评审部门：getOptionalList 候选 → 全量保存 payload → toast + 重查（旧 :374-403）', async () => {
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf(relationRows))
    vi.spyOn(departmentApi, 'getOptionalList').mockResolvedValue([
      { evaluatedOrgId: 31, evaluatedOrgName: '审计部' },
      { evaluatedOrgId: 32, evaluatedOrgName: '法务部' }
    ])
    await mountAt('/performance/DepartmentSetting')

    await clickButton('添加评审部门')
    expect(departmentApi.getOptionalList).toHaveBeenCalledWith({ evaluatedOrgId: 11 })
    expect(document.body.textContent).toContain('添加评审部门')

    const checkbox = wrapper
      ?.findAllComponents({ name: 'ElCheckbox' })
      .find((item) => item.text().includes('审计部'))
    expect(checkbox, '审计部候选应渲染').toBeTruthy()
    await checkbox?.find('input').setValue(true)
    await flushPromises()

    await clickButton('确定')
    expect(departmentApi.setMutualEvaluationRelation).toHaveBeenCalledWith({
      evaluatedOrgId: 11,
      evaluatingOrgIdList: [31]
    })
    expect(ElMessage.success).toHaveBeenCalledWith('评审部门保存成功')
    expect(departmentApi.relationPageList).toHaveBeenCalledTimes(2)
  })

  it('添加评审部门：部门 A 勾选取消后打开部门 B 无残留勾选，且迟到候选不覆盖当前部门', async () => {
    const twoEnabledRows = [
      relationRows[0],
      {
        ...relationRows[0],
        evaluatedOrgId: 13,
        evaluatedOrgName: '人事部',
        headName: '周九'
      }
    ]
    vi.spyOn(departmentApi, 'relationPageList').mockResolvedValue(pageOf(twoEnabledRows))
    let resolveDeptA: (
      list: Awaited<ReturnType<typeof departmentApi.getOptionalList>>
    ) => void = () => {}
    vi.spyOn(departmentApi, 'getOptionalList').mockImplementation(({ evaluatedOrgId }) => {
      if (evaluatedOrgId === 11) {
        return new Promise((resolve) => {
          resolveDeptA = resolve
        })
      }
      return Promise.resolve([
        { evaluatedOrgId: 31, evaluatedOrgName: '审计部' },
        { evaluatedOrgId: 33, evaluatedOrgName: '采购部' }
      ])
    })
    await mountAt('/performance/DepartmentSetting')

    const addButtons =
      wrapper?.findAll('button').filter((b) => b.text().trim() === '添加评审部门') ?? []
    expect(addButtons).toHaveLength(2)
    await addButtons[0].trigger('click')
    await flushPromises()
    resolveDeptA([{ evaluatedOrgId: 31, evaluatedOrgName: '审计部' }])
    await flushPromises()

    const checkboxA = wrapper
      ?.findAllComponents({ name: 'ElCheckbox' })
      .find((item) => item.text().includes('审计部'))
    await checkboxA?.find('input').setValue(true)
    await flushPromises()
    await clickButton('取消')

    // 验证部门 A 迟到响应与前次勾选均不污染部门 B
    vi.spyOn(departmentApi, 'getOptionalList').mockImplementation(({ evaluatedOrgId }) =>
      evaluatedOrgId === 11
        ? new Promise((resolve) => {
            resolveDeptA = resolve
          })
        : Promise.resolve([
            { evaluatedOrgId: 31, evaluatedOrgName: '审计部' },
            { evaluatedOrgId: 33, evaluatedOrgName: '采购部' }
          ])
    )
    await addButtons[0].trigger('click')
    await clickButton('取消')
    await addButtons[1].trigger('click')
    await flushPromises()
    resolveDeptA([{ evaluatedOrgId: 99, evaluatedOrgName: '过期部门' }])
    await flushPromises()

    expect(document.body.textContent).not.toContain('过期部门')
    const checkboxesB = wrapper?.findAllComponents({ name: 'ElCheckbox' }) ?? []
    const auditInB = checkboxesB.find((item) => item.text().includes('审计部'))
    expect((auditInB?.find('input').element as HTMLInputElement).checked).toBe(false)

    const purchaseInB = checkboxesB.find((item) => item.text().includes('采购部'))
    await purchaseInB?.find('input').setValue(true)
    await flushPromises()
    await clickButton('确定')
    expect(departmentApi.setMutualEvaluationRelation).toHaveBeenCalledWith({
      evaluatedOrgId: 13,
      evaluatingOrgIdList: [33]
    })
  })

  it('部门考核未启用：倒计时守卫且不查关系列表（旧 :110-113/:224-231）', async () => {
    vi.spyOn(settingsApi, 'getSettingsExtend').mockResolvedValue({
      ...performanceSharedSettingsExtend,
      enableDepartmentPerformance: false
    })
    const spy = vi.spyOn(departmentApi, 'relationPageList')
    await mountAt('/performance/DepartmentSetting')

    expect(wrapper?.text()).toContain('请先到考核总体设置中启用部门绩效考核')
    expect(spy).not.toHaveBeenCalled()
  })
})

describe('EmployeeConfigDetailView（旧 setting/EmployeeConfigDetail.vue）', () => {
  const cachedRow = {
    staffId: 7,
    staffName: '李四',
    orgName: '财务部',
    stationName: '会计',
    jobLevel: 1,
    disableAssessment: 0,
    performanceCycle: 0,
    formId: 'F1',
    entId: 2,
    orgId: 3,
    contentType: 1,
    evaluationType: 1,
    carryForwardEnabled: 1,
    evaluatorStaff: '王五'
  }

  async function mountDetail(pinia?: Pinia) {
    sessionStorage.setItem('performance_employee_config_row_7', JSON.stringify(cachedRow))
    return mountAt('/performance/EmployeeConfigDetail?staffId=7&curPage=2', pinia)
  }

  it('规则接口失败回退缓存行；摘要/状态 tag/等级方案只读/当前考核人（旧 :295-341/:239-271）', async () => {
    vi.spyOn(settingsApi, 'getStaffAssessmentRule').mockRejectedValue(new Error('网络错误'))
    await mountDetail()

    const text = wrapper?.text() ?? ''
    expect(text).toContain('李四')
    expect(text).toContain('财务部')
    expect(text).toContain('管理层')
    expect(text).toContain('已启用')
    expect(text).toContain('默认等级方案')
    expect(text).toContain('王五')
    // 回退行为工作计划表：归一不改值，快照与表单一致 → 无未保存修改，按钮禁用
    expect(findButtonByText('保存规则')?.attributes('disabled')).toBeDefined()
  })

  it('规则接口返回：归一后快照先于归一采集，保存 payload 不含 gradeScaleCode（旧 :323-408）', async () => {
    vi.spyOn(settingsApi, 'getStaffAssessmentRule').mockResolvedValue({
      contentType: 0,
      evaluationType: 1,
      carryForwardEnabled: 1,
      gradeScaleCode: 'COLLECTION_GROUP_GRADE'
    })
    await mountDetail()

    const text = wrapper?.text() ?? ''
    expect(text).toContain('催收等级方案')
    // 快照保存了等级制/续入原值，归一成分数制/不续入后立即出现「未保存修改」
    expect(findButtonByText('保存规则')?.attributes('disabled')).toBeUndefined()

    await clickButton('保存规则')

    const payload = vi.mocked(settingsApi.setEmployeeAssessmentRule).mock.calls[0]?.[0]
    expect(payload).toEqual({
      staffId: 7,
      contentType: 0,
      evaluationType: 0,
      carryForwardEnabled: 0
    })
    expect('gradeScaleCode' in (payload ?? {})).toBe(false)
    expect(ElMessage.success).toHaveBeenCalledWith('考核规则配置成功')
  })

  it('contentType 联动：切到指标评分表强制分数制不续入且两下拉禁用（旧 :372-378/:265-267）', async () => {
    await mountDetail()

    const selects = wrapper?.findAll('.el-select') ?? []
    expect(selects.length).toBeGreaterThanOrEqual(3)
    await selects[0].find('.el-select__wrapper').trigger('click')
    await flushPromises()
    const option = Array.from(document.querySelectorAll('.el-select-dropdown__item')).find(
      (item) => item.textContent?.trim() === '指标评分表'
    ) as HTMLElement | undefined
    expect(option, '指标评分表候选项应渲染').toBeTruthy()
    option?.click()
    await flushPromises()

    const refreshedSelects = wrapper?.findAll('.el-select') ?? []
    expect(refreshedSelects[1].find('.el-select__wrapper').classes()).toContain('is-disabled')
    expect(refreshedSelects[2].find('.el-select__wrapper').classes()).toContain('is-disabled')

    await clickButton('保存规则')
    expect(settingsApi.setEmployeeAssessmentRule).toHaveBeenCalledWith({
      staffId: 7,
      contentType: 0,
      evaluationType: 0,
      carryForwardEnabled: 0
    })
  })

  it('停用考核：confirm 文案 + toggleStaffAssessment + 状态 tag 更新（旧 :439-449）', async () => {
    await mountDetail()

    await clickButton('停用考核')

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('您选择停用绩效考核的是：李四'),
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(settingsApi.toggleStaffAssessment).toHaveBeenCalledWith({ staffId: 7, status: '1' })
    expect(ElMessage.success).toHaveBeenCalledWith('停用成功，该员工已无需参与绩效考核。')
    expect(wrapper?.text()).toContain('已停用')
  })

  it('周期切换：同值不触发；切季度 confirm + setStaffPerformancePeriod（旧 :451-463）', async () => {
    await mountDetail()
    const confirmSpy = vi.mocked(ElMessageBox.confirm)

    await clickButton('月度')
    expect(confirmSpy).not.toHaveBeenCalled()
    expect(settingsApi.setStaffPerformancePeriod).not.toHaveBeenCalled()

    await clickButton('季度')

    expect(confirmSpy).toHaveBeenCalledWith(
      '确认将该员工的考核周期切换为季度考核？',
      '提示',
      expect.anything()
    )
    expect(settingsApi.setStaffPerformancePeriod).toHaveBeenCalledWith({ staffId: 7, period: 1 })
    expect(ElMessage.success).toHaveBeenCalledWith('考核周期已切换为季度考核')
  })

  it('周期未启用时：状态「周期未启用」，启停/周期/编辑/修改考核人禁用（旧 :233-251/:34-49）', async () => {
    vi.spyOn(settingsApi, 'getSettingsExtend').mockResolvedValue({
      ...performanceSharedSettingsExtend,
      enableEmployeePerformance: false,
      enableManagerPerformance: true
    })
    await mountDetail()

    expect(wrapper?.text()).toContain('周期未启用')
    expect(findButtonByText('启用考核')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('停用考核')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('月度')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('季度')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('编辑')?.attributes('disabled')).toBeDefined()
    expect(findButtonByText('修改考核人')?.attributes('disabled')).toBeDefined()
  })

  it('查看/编辑考核表跳转 query（旧 :465-483）', async () => {
    const pinia = createPinia()
    const auth = useAuthStore(pinia)
    auth.userInfo = { staffId: 99 } as Partial<UserInfo> as UserInfo
    await mountDetail(pinia)
    const pushSpy = vi
      .spyOn(router, 'push')
      .mockResolvedValue(undefined as void | NavigationFailure | undefined)

    await clickButton('查看')
    expect(pushSpy).toHaveBeenLastCalledWith({
      path: '/performance/FormRender',
      query: { formId: 'F1', staffId: 7, entId: 2 }
    })

    await clickButton('编辑')
    expect(pushSpy).toHaveBeenLastCalledWith({
      path: '/performance/FormDesigner',
      query: { staffId: 7, createMan: 99, orgId: 3, entId: 2, curPage: '2' }
    })
  })

  it('修改考核人：选人回传 staffId+姓名 → confirm → setEvaluatorStaff → 仅本地更新（旧 :485-509）', async () => {
    await mountDetail()
    const ruleCallsAfterLoad = vi.mocked(settingsApi.getStaffAssessmentRule).mock.calls.length

    await clickButton('修改考核人')
    const picker = wrapper?.findComponent({ name: 'OaStaffPickerDialog' })
    expect(picker?.exists()).toBe(true)
    picker?.vm.$emit('confirm', { staffId: 55, staffName: '周九' })
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您正在将 李四 的考核人配置为：周九，您确认提交吗？',
      '提示',
      expect.anything()
    )
    expect(settingsApi.setEvaluatorStaff).toHaveBeenCalledWith({
      assessedStaffId: 7,
      evaluatorStaffId: 55
    })
    expect(ElMessage.success).toHaveBeenCalledWith('考核人配置成功')
    expect(wrapper?.text()).toContain('周九')
    // 旧行为：成功后仅更新本地字符串，不重拉规则
    expect(vi.mocked(settingsApi.getStaffAssessmentRule).mock.calls.length).toBe(ruleCallsAfterLoad)
  })

  it('返回：写回页码缓存并跳列表（旧 :410-414）', async () => {
    await mountDetail()
    const pushSpy = vi
      .spyOn(router, 'push')
      .mockResolvedValue(undefined as void | NavigationFailure | undefined)

    await clickButton('返回')

    expect(
      JSON.parse(sessionStorage.getItem('performance_employee_setting_filter') ?? 'null')
    ).toEqual({
      curPage: '2'
    })
    expect(pushSpy).toHaveBeenCalledWith({ path: '/performance/EmployeeSetting' })
  })

  it('同路径 route.query.staffId 切换：全状态重置并重新拉取（含未保存快照与弹窗）', async () => {
    vi.spyOn(settingsApi, 'getStaffAssessmentRule').mockImplementation(async ({ staffId }) => {
      if (String(staffId) === '7') {
        return {
          contentType: 0,
          evaluationType: 1,
          carryForwardEnabled: 1,
          gradeScaleCode: 'COLLECTION_GROUP_GRADE'
        }
      }
      return {
        contentType: 1,
        evaluationType: 1,
        carryForwardEnabled: 1,
        gradeScaleCode: null
      }
    })
    await mountDetail()
    expect(wrapper?.text()).toContain('催收等级方案')
    expect(findButtonByText('保存规则')?.attributes('disabled')).toBeUndefined()
    await clickButton('修改考核人')
    expect(wrapper?.findComponent({ name: 'OaStaffPickerDialog' }).props('modelValue')).toBe(true)

    sessionStorage.setItem(
      'performance_employee_config_row_8',
      JSON.stringify({
        staffId: 8,
        staffName: '周九',
        orgName: '市场部',
        stationName: '主管',
        jobLevel: 0,
        disableAssessment: 0,
        performanceCycle: 0,
        formId: 'F8',
        entId: 2,
        orgId: 4,
        contentType: 1,
        evaluationType: 1,
        carryForwardEnabled: 1,
        evaluatorStaff: ''
      })
    )
    await router.push('/performance/EmployeeConfigDetail?staffId=8&curPage=2')
    await flushPromises()

    const text = wrapper?.text() ?? ''
    expect(settingsApi.getStaffAssessmentRule).toHaveBeenLastCalledWith({ staffId: 8 })
    expect(text).toContain('周九')
    expect(text).toContain('市场部')
    expect(text).toContain('默认等级方案')
    expect(text).not.toContain('李四')
    expect(text).not.toContain('催收等级方案')
    expect(findButtonByText('保存规则')?.attributes('disabled')).toBeDefined()
    expect(wrapper?.findComponent({ name: 'OaStaffPickerDialog' }).props('modelValue')).toBe(false)
  })
})

describe('GeneralSettingsView（旧 setting/GeneralSettings.vue，V2 内核）', () => {
  const settingsPayload: V2SettingsPayload = {
    settings: {
      employeeEnabled: true,
      departmentEnabled: false,
      selfReportRule: { kind: 'NTH_WORKING_DAY', n: 2, of: 'HANDLING_WINDOW' },
      evaluatorDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 3, of: 'HANDLING_WINDOW' },
      mutualDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 4, of: 'HANDLING_WINDOW' },
      finalDeadlineRule: { kind: 'NTH_WORKING_DAY', n: 5, of: 'HANDLING_WINDOW' },
      confirmWorkdays: null,
      displayScale: 2,
      finalEvaluatorStaffId: 7,
      finalEvaluatorName: '张三',
      inSiteRequired: true,
      externalChannels: ['email']
    },
    period: { periodType: 'MONTHLY', periodKey: '2026-10' },
    effectiveFromPeriod: null,
    version: 3
  }

  it('周期发现（CONFIG 入口）→ 自动读取所选周期 → 渲染三卡片与版本提示', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue(settingsPayload)
    await mountAt('/performance/settings/general')

    expect(v2SettingsApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'CONFIG' })
    expect(v2SettingsApi.getV2Settings).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-10'
    })

    const text = wrapper?.text() ?? ''
    expect(text).toContain('月度 2026-10')
    // version 3 ≠ 0：不应出现「尚未保存」提示
    expect(text).not.toContain('该周期尚未保存过配置')
    expect(text).toContain('考核范围与显示')
    expect(text).toContain('考核截止日期')
    expect(text).toContain('结果确认与部门考核人')
    expect(text).toContain('站内通知不可关闭')
    expect(text).not.toContain('的既有配置作为默认值')
  })

  it('保存：PUT 目标=所选周期，payload 结构与 expectedVersion（旧 :351-392；model :261-285）', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue(settingsPayload)
    await mountAt('/performance/settings/general')

    await clickButton('保存')

    expect(v2SettingsApi.updateV2Settings).toHaveBeenCalledTimes(1)
    const payload = lastSavedPayload()
    expect(payload.effectiveFromPeriod).toEqual({ periodType: 'MONTHLY', periodKey: '2026-10' })
    expect(payload.expectedVersion).toBe(3)
    const saved: V2SettingsResource = payload.settings
    expect(saved.employeeEnabled).toBe(true)
    expect(saved.departmentEnabled).toBe(false)
    expect(saved.selfReportRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 2,
      of: 'HANDLING_WINDOW'
    })
    expect(saved.mutualDeadlineRule).toEqual({
      kind: 'NTH_WORKING_DAY',
      n: 4,
      of: 'HANDLING_WINDOW'
    })
    expect(saved.confirmWorkdays).toBeNull()
    expect(saved.displayScale).toBe(2)
    expect(saved.finalEvaluatorStaffId).toBe(7)
    expect(saved.inSiteRequired).toBe(true)
    expect(saved.externalChannels).toEqual(['email'])
    expect(ElMessage.success).toHaveBeenCalledWith('绩效考核设置保存成功!')
    // 成功后重读同目标周期
    expect(v2SettingsApi.getV2Settings).toHaveBeenCalledTimes(2)
  })

  it('缩短截止：确认后保存，取消则不发请求（旧 :469-486）', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue(settingsPayload)
    await mountAt('/performance/settings/general')

    // 部门互评截止 4 → 3（保持顺序校验通过）
    const deadlineInputs = wrapper?.findAll('.n-input input') ?? []
    expect(deadlineInputs.length).toBeGreaterThanOrEqual(4)
    await deadlineInputs[2].setValue('3')
    await deadlineInputs[2].trigger('change')
    await flushPromises()

    await clickButton('保存')
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('部门互评截止：4 → 3'),
      '缩短截止日期确认',
      expect.objectContaining({ type: 'warning' })
    )
    const shortenedSaved: V2SettingsResource = lastSavedPayload().settings
    expect(shortenedSaved.mutualDeadlineRule?.n).toBe(3)

    // 取消缩短：不发请求。保存成功后表单已重读回 4，再改 3 并取消确认
    vi.mocked(v2SettingsApi.updateV2Settings).mockClear()
    vi.mocked(ElMessageBox.confirm).mockRejectedValueOnce('cancel')
    const refreshedInputs = wrapper?.findAll('.n-input input') ?? []
    expect(refreshedInputs.length).toBeGreaterThanOrEqual(4)
    await refreshedInputs[2].setValue('3')
    await refreshedInputs[2].trigger('change')
    await flushPromises()
    await clickButton('保存')
    expect(v2SettingsApi.updateV2Settings).not.toHaveBeenCalled()
  })

  it('版本冲突：映射文案 + 可选重读（旧 :400-420）', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue(settingsPayload)
    vi.spyOn(v2SettingsApi, 'updateV2Settings').mockRejectedValueOnce({
      name: 'BusinessError',
      message: '配置已被他人更新',
      raw: { data: { reasonCode: 'PERF_STALE_VERSION' } }
    })
    await mountAt('/performance/settings/general')

    await clickButton('保存')

    expect(ElMessage.error).toHaveBeenCalledWith(SAVE_ERROR_TEXTS.PERF_STALE_VERSION)
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      expect.stringContaining('要现在重新读取最新配置吗？未保存的修改将被丢弃。'),
      '配置版本冲突',
      expect.objectContaining({ type: 'warning' })
    )
    // 确认后重读（第二次 GET）
    expect(v2SettingsApi.getV2Settings).toHaveBeenCalledTimes(2)
  })

  it('应答周期与目标不一致：错误态可重试（旧 :322-324/:64-73）', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue({
      ...settingsPayload,
      period: { periodType: 'MONTHLY', periodKey: '2026-09' }
    })
    await mountAt('/performance/settings/general')

    expect(wrapper?.text()).toContain('服务器返回的配置周期与请求目标不一致，请重试')
    expect(wrapper?.text()).toContain('重试')
  })

  it('来源提示：effectiveFromPeriod 与目标不一致时展示（旧 :26-29/:282-288）', async () => {
    vi.spyOn(v2SettingsApi, 'getV2Settings').mockResolvedValue({
      ...settingsPayload,
      version: 0,
      effectiveFromPeriod: { periodType: 'MONTHLY', periodKey: '2026-09' }
    })
    await mountAt('/performance/settings/general')

    const text = wrapper?.text() ?? ''
    expect(text).toContain('该周期尚未保存过配置')
    expect(text).toContain('已读取到 月度 2026-09 的既有配置作为默认值')
    expect(text).toContain('本次保存将应用到所选目标周期')
  })

  it('周期发现失败：错误态与重试按钮（旧 :41-50）', async () => {
    vi.spyOn(v2SettingsApi, 'discoverPeriods').mockRejectedValue(new Error('网络异常'))
    await mountAt('/performance/settings/general')

    expect(wrapper?.text()).toContain('网络异常')
    expect(findButtonByText('重试')).toBeTruthy()
  })
})
