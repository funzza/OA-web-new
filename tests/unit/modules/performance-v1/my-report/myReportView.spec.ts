/**
 * 我的绩效考核表（MyPerformanceReportView）同路径 route.query 切换回归单测
 *
 * 覆盖：
 * - 领导打分模式（?staffId=2&mode=score）切换回员工本人模式（无 query）：
 *   entId 恢复、mode 清空、refusalNote/showRefusal/showDescription 清空、formLock 复归与解锁；
 * - 领导只读/弹窗打开态切换回员工可编辑态：showModal 关闭、渲染器只读解除；
 * - 拦截态切换回正常态：停表取消倒计时（不触发 router.back），nextTick 后渲染器挂载并回填；
 * - 并发切换 query 竞态守卫：过期请求不覆盖当前界面状态。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import { createPinia, type Pinia } from 'pinia'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as perfApi from '@/api/performance-v1'
import type { EvaluationFormDataMap, PerformanceFormJson } from '@/api/performance-v1'
import { performanceV1Routes } from '@/modules/performance-v1/routes'
import { useAuthStore } from '@/stores/auth'
import type { UserInfo } from '@/api/sys/types'
import VFormJsonRenderer from '@/flow/dynamic-form/VFormJsonRenderer.vue'
import { performanceSharedSettingsExtend } from '../setting/fixtures'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../../helpers/platformStubs'

vi.setConfig({ testTimeout: 60_000 })

function createScoreFormFixture(markerText: string): PerformanceFormJson {
  return {
    formConfig: { modelName: 'formData', rulesName: 'rules', layoutType: 'PC' },
    widgetList: [
      {
        type: 'table',
        options: { name: 'tbl_score' },
        rows: [
          {
            cols: [
              {
                type: 'table-cell',
                options: { name: '' },
                widgetList: [
                  {
                    id: 'st_marker',
                    type: 'static-text',
                    options: { name: 'st_marker', textContent: markerText }
                  },
                  {
                    id: 'f_kpi_1',
                    type: 'input',
                    options: { name: 'employee_kpi_score_1', label: 'KPI自评', defaultValue: '' }
                  },
                  {
                    id: 'f_kpi_total',
                    type: 'input',
                    options: {
                      name: 'employee_kpi_score_total',
                      label: 'KPI小计',
                      defaultValue: ''
                    }
                  },
                  {
                    id: 'f_all_total',
                    type: 'input',
                    options: {
                      name: 'employee_all_score_total',
                      label: '自评总分',
                      defaultValue: ''
                    }
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
}

let router: Router
let pinia: Pinia
let wrapper: VueWrapper | null = null
let platformSpies: PlatformTestSpies

async function mountReportAt(path: string): Promise<VueWrapper> {
  router = createRouter({ history: createMemoryHistory(), routes: performanceV1Routes })
  await router.push(path)
  await router.isReady()
  pinia = createPinia()
  useAuthStore(pinia).userInfo = {
    staffId: 100,
    entId: 9,
    userId: '100',
    userName: '员工甲'
  } as Partial<UserInfo> as UserInfo
  wrapper = mount(
    { setup: () => () => h(RouterView) },
    {
      global: { plugins: [ElementPlus, pinia, router] },
      attachTo: document.body
    }
  )
  await flushPromises()
  return wrapper
}

function findBtn(text: string) {
  return wrapper?.findAll('button').find((b) => b.text().trim() === text)
}

beforeEach(() => {
  vi.clearAllMocks()
  platformSpies = setupPlatformTestSpies()
  document.body.innerHTML = ''
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessageBox, 'alert').mockResolvedValue(
    'confirm' as Awaited<ReturnType<typeof ElMessageBox.alert>>
  )
  vi.spyOn(perfApi, 'getSettingsExtend').mockResolvedValue({
    ...performanceSharedSettingsExtend,
    employeeReportDeadline: '2999-01-01 00:00:00',
    managerReportDeadline: '2999-01-01 00:00:00'
  })
  vi.spyOn(perfApi, 'getPersonalSetting').mockResolvedValue({
    performanceCycle: 0,
    disableAssessment: 0,
    ratingFormId: 'F100'
  })
  vi.spyOn(perfApi, 'getStaffAssessmentRule').mockResolvedValue({
    contentType: 0,
    evaluationType: 0,
    carryForwardEnabled: 0,
    performanceCycle: 0,
    gradeScaleCode: 'DEFAULT_GRADE'
  })
  vi.spyOn(perfApi, 'getEmployeeEvaluationData').mockResolvedValue('')
  vi.spyOn(perfApi, 'getJson').mockResolvedValue(createScoreFormFixture('员工表单'))
})

afterEach(() => {
  resetPlatformAdaptersForTest()
  vi.useRealTimers()
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

describe('MyPerformanceReportView 同路径 route.query 切换重置', () => {
  it('领导模式切换回员工本人模式：恢复 entId/清空 mode 与驳回弹窗/formLock 复归解锁', async () => {
    vi.spyOn(perfApi, 'getStaffAssessmentRule').mockImplementation(async ({ staffId }) =>
      String(staffId) === '2'
        ? {
            contentType: 1,
            evaluationType: 0,
            carryForwardEnabled: 0,
            performanceCycle: 0,
            gradeScaleCode: 'DEFAULT_GRADE'
          }
        : {
            contentType: 0,
            evaluationType: 0,
            carryForwardEnabled: 0,
            performanceCycle: 0,
            gradeScaleCode: 'DEFAULT_GRADE'
          }
    )
    vi.spyOn(perfApi, 'getEmployeeEvaluationData').mockImplementation(async ({ staffId }) =>
      String(staffId) === '2'
        ? JSON.stringify({ employee_form_state: 1, refusal_note: '原驳回意见' })
        : ''
    )
    vi.spyOn(perfApi, 'getJson').mockImplementation(async ({ staffId }) =>
      createScoreFormFixture(String(staffId) === '2' ? '下属2考核表' : '员工100考核表')
    )

    await mountReportAt('/performance/MyPerformanceReport?staffId=2&mode=score')
    expect(perfApi.getJson).toHaveBeenCalledWith({ staffId: '2', entId: '' })
    expect(wrapper?.text()).toContain('下属2考核表')

    await findBtn('查看评分说明')?.trigger('click')
    await findBtn('驳回')?.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('请填写驳回意见！')
    const refusalDialog = wrapper?.findComponent({ name: 'ReportRefusalDialog' })
    expect(refusalDialog?.props('visible')).toBe(true)
    expect(refusalDialog?.props('refusalNote')).toBe('原驳回意见')

    await router.push('/performance/MyPerformanceReport')
    await flushPromises()

    expect(perfApi.getJson).toHaveBeenLastCalledWith({ staffId: '100', entId: '9' })
    expect(wrapper?.text()).toContain('员工100考核表')
    expect(wrapper?.text()).not.toContain('原驳回意见')
    expect(wrapper?.text()).not.toContain('提交评分')
    expect(wrapper?.text()).not.toContain('收起评分说明')
    expect(findBtn('填写完成')).toBeTruthy()
    expect(refusalDialog?.props('visible')).toBe(false)
    expect(refusalDialog?.props('refusalNote')).toBe('')

    // formLock 经 resetReportState 复位为 true 后在初始化结尾翻转为 false，formChange 正常联动
    const renderer = wrapper?.findComponent(VFormJsonRenderer)
    await renderer?.find('input').setValue('15')
    await flushPromises()
    const model = (renderer?.vm as { formDataModel: EvaluationFormDataMap }).formDataModel
    expect(model.employee_kpi_score_total).toBe(15)
    expect(model.employee_all_score_total).toBe(15)
  })

  it('员工弹窗开启 + 领导只读态切换回员工可编辑态：关闭 showModal 并恢复渲染器可编辑', async () => {
    await mountReportAt('/performance/MyPerformanceReport')
    await findBtn('填写完成')?.trigger('click')
    await flushPromises()
    expect(wrapper?.findComponent({ name: 'ReportConfirmDialog' }).props('visible')).toBe(true)

    await router.push('/performance/MyPerformanceReport?staffId=2&mode=read')
    await flushPromises()
    expect(wrapper?.findComponent({ name: 'ReportConfirmDialog' }).props('visible')).toBe(false)
    expect(perfApi.getJson).toHaveBeenLastCalledWith({ staffId: '2', entId: '' })
    const rendererRead = wrapper?.findComponent(VFormJsonRenderer)
    const getWidgetRead = (
      rendererRead?.vm as { getWidgetRef(name: string): { disabled: boolean } | null }
    ).getWidgetRef
    expect(getWidgetRead('employee_kpi_score_1')?.disabled).toBe(true)

    await router.push('/performance/MyPerformanceReport')
    await flushPromises()
    const rendererEdit = wrapper?.findComponent(VFormJsonRenderer)
    const getWidgetEdit = (
      rendererEdit?.vm as { getWidgetRef(name: string): { disabled: boolean } | null }
    ).getWidgetRef
    expect(getWidgetEdit('employee_kpi_score_1')?.disabled).toBe(false)
    expect(findBtn('填写完成')?.attributes('disabled')).toBeUndefined()
  })

  it('拦截态切回正常态：停表取消倒计时且 nextTick 后正常挂载并填充表单', async () => {
    vi.useFakeTimers()
    vi.spyOn(perfApi, 'getSettingsExtend').mockResolvedValue({
      ...performanceSharedSettingsExtend,
      enableEmployeePerformance: false
    })

    await mountReportAt('/performance/MyPerformanceReport')
    expect(wrapper?.text()).toContain('当前未启用绩效考核')
    expect(wrapper?.text()).toContain('3秒后自动返回')
    vi.advanceTimersByTime(1000)
    await flushPromises()
    expect(wrapper?.text()).toContain('2秒后自动返回')

    const backSpy = vi.spyOn(router, 'back')
    await router.push('/performance/MyPerformanceReport?staffId=2&mode=score')
    await flushPromises()

    vi.advanceTimersByTime(5000)
    await flushPromises()
    expect(backSpy).not.toHaveBeenCalled()
    expect(wrapper?.text()).toContain('员工表单')
    expect(wrapper?.findComponent(VFormJsonRenderer).exists()).toBe(true)

    // 再次进入拦截态时倒计时重归 3 秒（而非残留 2 秒）
    await router.push('/performance/MyPerformanceReport')
    await flushPromises()
    expect(wrapper?.text()).toContain('3秒后自动返回')
  })

  it('并发切换 query：过期请求返回时不覆盖当前界面状态', async () => {
    let resolveStaleRule: (rule: perfApi.StaffAssessmentRule | null) => void = () => {}
    vi.spyOn(perfApi, 'getStaffAssessmentRule').mockImplementation(({ staffId }) => {
      if (String(staffId) === '2') {
        return new Promise((resolve) => {
          resolveStaleRule = resolve
        })
      }
      return Promise.resolve({
        contentType: 0,
        evaluationType: 0,
        carryForwardEnabled: 0,
        performanceCycle: 0
      })
    })
    vi.spyOn(perfApi, 'getJson').mockImplementation(async ({ staffId }) =>
      createScoreFormFixture(String(staffId) === '2' ? '过期表单2' : '最新表单3')
    )

    await mountReportAt('/performance/MyPerformanceReport?staffId=2&mode=score')
    await router.push('/performance/MyPerformanceReport?staffId=3&mode=score')
    await flushPromises()
    expect(wrapper?.text()).toContain('最新表单3')

    resolveStaleRule({
      contentType: 1,
      evaluationType: 1,
      carryForwardEnabled: 1,
      performanceCycle: 1
    })
    await flushPromises()

    expect(wrapper?.text()).toContain('最新表单3')
    expect(wrapper?.text()).not.toContain('过期表单2')
    expect(findBtn('驳回')).toBeUndefined()
  })

  it('存量数据 refusal_note 为 null 时：不显示驳回提示卡且不禁用领导操作按钮', async () => {
    vi.spyOn(perfApi, 'getStaffAssessmentRule').mockResolvedValue({
      contentType: 1,
      evaluationType: 0,
      carryForwardEnabled: 0,
      performanceCycle: 0,
      gradeScaleCode: 'DEFAULT_GRADE'
    })
    vi.spyOn(perfApi, 'getEmployeeEvaluationData').mockResolvedValue(
      JSON.stringify({ employee_form_state: 0, refusal_note: null })
    )

    await mountReportAt('/performance/MyPerformanceReport?staffId=2&mode=score')

    expect(wrapper?.find('.refusal-note-card').exists()).toBe(false)
    expect(wrapper?.text()).not.toContain('您的驳回意见：')
    expect(findBtn('提交评分')?.attributes('disabled')).toBeUndefined()
    expect(findBtn('驳回')?.attributes('disabled')).toBeUndefined()
  })

  it('员工模式存量数据 refusal_note 为 null 时：状态栏显示「草稿」且不显示驳回提示卡', async () => {
    vi.spyOn(perfApi, 'getEmployeeEvaluationData').mockResolvedValue(
      JSON.stringify({ employee_form_state: 0, refusal_note: null })
    )

    await mountReportAt('/performance/MyPerformanceReport')

    expect(wrapper?.find('.refusal-note-card').exists()).toBe(false)
    expect(wrapper?.findComponent({ name: 'ReportStatusBar' }).props('statusText')).toBe('草稿')
    expect(wrapper?.text()).toContain('草稿')
    expect(wrapper?.text()).not.toContain('已驳回')
  })

  it('领导提交评分与驳回成功后统一经 navigateBack 安全回退至 /performance/SubordinatePerformanceScore', async () => {
    vi.spyOn(perfApi, 'getStaffAssessmentRule').mockResolvedValue({
      contentType: 1,
      evaluationType: 0,
      carryForwardEnabled: 0,
      performanceCycle: 0,
      gradeScaleCode: 'DEFAULT_GRADE'
    })
    vi.spyOn(perfApi, 'getEmployeeEvaluationData').mockResolvedValue(
      JSON.stringify({ employee_form_state: 1 })
    )
    vi.spyOn(perfApi, 'getJson').mockResolvedValue({
      formConfig: { modelName: 'formData', rulesName: 'rules', layoutType: 'PC' },
      widgetList: [
        {
          type: 'table',
          options: { name: 'tbl_leader' },
          rows: [
            {
              cols: [
                {
                  type: 'table-cell',
                  options: { name: '' },
                  widgetList: [
                    {
                      id: 'f_leader_score',
                      type: 'input',
                      options: {
                        name: 'leader_kpi_score_1',
                        label: '领导评分',
                        defaultValue: '92'
                      }
                    },
                    {
                      id: 'f_leader_total',
                      type: 'input',
                      options: {
                        name: 'leader_all_score_total',
                        label: '领导总分',
                        defaultValue: '92'
                      }
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    })
    const markingSpy = vi.spyOn(perfApi, 'marking').mockResolvedValue('')
    const refusalSpy = vi.spyOn(perfApi, 'refusal').mockResolvedValue('')

    await mountReportAt('/performance/MyPerformanceReport?staffId=2&mode=score')

    // 1. 领导提交评分成功 → navigateBack(router, '/performance/SubordinatePerformanceScore')
    await findBtn('提交评分')?.trigger('click')
    await flushPromises()
    expect(markingSpy).toHaveBeenCalledTimes(1)
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      router,
      '/performance/SubordinatePerformanceScore'
    )

    // 2. 领导驳回成功 → navigateBack(router, '/performance/SubordinatePerformanceScore')
    platformSpies.navigation.navigateBack.mockClear()
    await findBtn('驳回')?.trigger('click')
    await flushPromises()
    const refusalDialog = wrapper?.findComponent({ name: 'ReportRefusalDialog' })
    refusalDialog?.vm.$emit('update:refusal-note', '请补充工作亮点')
    await flushPromises()
    refusalDialog?.vm.$emit('confirm')
    await flushPromises()
    expect(refusalSpy).toHaveBeenCalledWith({ staffId: '2', refusalNote: '请补充工作亮点' })
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(
      router,
      '/performance/SubordinatePerformanceScore'
    )
  })
})
