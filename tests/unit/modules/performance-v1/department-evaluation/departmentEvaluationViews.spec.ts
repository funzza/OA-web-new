/**
 * T-0037 department-eval 组视图单元测试
 * 覆盖：部门互评（汇总条幅/必填校验/confirm 文案/提交刷新/未启用倒计时）、
 * 部门自评（建设中占位/未启用倒计时/保留被丢弃的调用）、部门考核打分
 * （列表汇总与等级文案/进入打分态/整行提交/未选等级可提交/取消不回滚）。
 * 全部接口经 vi.spyOn mock src/api/performance-v1，不依赖真实后端（D19）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/performance/departmentEvaluation/MutualEvaluation.vue（299 行）
 * - src/views/performance/departmentEvaluation/SelfEvaluation.vue（140 行）
 * - src/views/performance/departmentEvaluation/Scoring.vue（370 行）
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { h, toRaw, type Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import * as performanceApi from '@/api/performance-v1'
import MutualEvaluationView from '@/modules/performance-v1/views/MutualEvaluationView.vue'
import SelfEvaluationView from '@/modules/performance-v1/views/SelfEvaluationView.vue'
import DepartmentScoringView from '@/modules/performance-v1/views/DepartmentScoringView.vue'
import { buildMutualConfirmMessage } from '@/modules/performance-v1/composables/departmentEvaluationPure'
import type {
  CompleteContentItem,
  DepartmentScoreRow,
  EvaluatedOrgItem
} from '@/api/performance-v1'

const ENABLED_MUTUAL_SETTINGS = {
  enableDepartmentPerformance: true,
  enableDepartmentMutualEvaluation: true,
  enableDepartmentSelfEvaluation: true
}

/** 互评待考核列表 fixture（evaluatedOrgId / evaluatedOrgName 为真实返回字段） */
function mutualEvaluatedList(): EvaluatedOrgItem[] {
  return [
    { relationId: 11, evaluatedOrgId: 1, evaluatedOrgName: '综合部', criterion: '', comment: '' },
    { relationId: 12, evaluatedOrgId: 2, evaluatedOrgName: '财务部', criterion: '', comment: '' }
  ]
}

/** 互评已完成列表 fixture（对照 DepartmentEvaluationContent） */
function mutualCompleteList(): CompleteContentItem[] {
  return [
    {
      evaluationId: 31,
      relationId: 13,
      evaluatedOrgId: 3,
      evaluatedOrgName: '技术部',
      criterion: '按期交付',
      comment: '质量良好'
    }
  ]
}

/** 打分列表 fixture（覆盖等级文案映射各分支与 markScoreId 分流） */
function scoreRows(): DepartmentScoreRow[] {
  return [
    { orgId: 1, orgName: '综合部', markLevel: undefined, note: '', monthYear: '' },
    {
      orgId: 2,
      orgName: '财务部',
      markLevel: '1',
      note: '已评',
      monthYear: '2026-01',
      markScoreId: 'm2'
    },
    { orgId: 3, orgName: '技术部', markLevel: '0', note: '', monthYear: '2026-02' },
    { orgId: 4, orgName: '市场部', markLevel: 0, note: '', monthYear: '' },
    { orgId: 5, orgName: '人力部', markLevel: 9, note: '', monthYear: '' }
  ]
}

const BackTarget: Component = {
  setup: () => () => h('div', 'back-target')
}

/** 经 RouterView 挂载，保证 useCountdownGuard 的 onBeforeRouteLeave 正常注册 */
async function mountAt(
  component: Component,
  path: string
): Promise<{
  wrapper: VueWrapper
  router: Router
}> {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: BackTarget },
      { path: '/performance/MutualEvaluation', component: MutualEvaluationView },
      { path: '/performance/SelfEvaluation', component: SelfEvaluationView },
      { path: '/performance/DepartmentScoring', component: DepartmentScoringView }
    ]
  })
  await router.push('/')
  await router.isReady()
  const wrapper = mount(
    { setup: () => () => h(RouterView) },
    {
      global: { plugins: [ElementPlus, router] }
    }
  )
  await router.push(path)
  await flushPromises()
  expect(wrapper.findComponent(component).exists()).toBe(true)
  return { wrapper, router }
}

/** 以指定打分列表挂载（先重打 spy 再挂载，保证首屏加载即用同一 fixture 行） */
async function mountScoringWithRows(rows: DepartmentScoreRow[]): Promise<VueWrapper> {
  vi.spyOn(performanceApi, 'getAllEvaluatedOrgList').mockResolvedValue(rows)
  const { wrapper } = await mountAt(DepartmentScoringView, '/performance/DepartmentScoring')
  await flushPromises()
  return wrapper
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 选中指定文案的等级单选（直接对 radio input setValue，触发 change 更新 v-model） */
async function pickRadio(wrapper: VueWrapper, text: string) {
  const radio = wrapper.findAll('.el-radio').find((item) => item.text().includes(text))
  await radio?.find('input[type="radio"]').setValue()
}

/** 读取当前具有 is-checked 类的单选框文案 */
function checkedRadioTexts(wrapper: VueWrapper): string[] {
  return wrapper
    .findAll('.el-radio')
    .filter((item) => item.classes('is-checked'))
    .map((item) => item.text().trim())
}

beforeEach(() => {
  vi.clearAllMocks()
  const fakeMsgHandle = { close: vi.fn() } as ReturnType<typeof ElMessage.success>
  vi.spyOn(ElMessage, 'success').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => fakeMsgHandle)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue(
    'confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>
  )
  vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue(ENABLED_MUTUAL_SETTINGS)
  vi.spyOn(performanceApi, 'getEvaluatedOrgListByEvaluatingOrgId').mockResolvedValue(
    mutualEvaluatedList()
  )
  vi.spyOn(performanceApi, 'getCompleteContent').mockResolvedValue(mutualCompleteList())
  vi.spyOn(performanceApi, 'selfEvaluationOrgList').mockResolvedValue([])
  vi.spyOn(performanceApi, 'getAllEvaluatedOrgList').mockResolvedValue(scoreRows())
  vi.spyOn(performanceApi, 'getEvaluationContentByOrgId').mockResolvedValue([
    {
      evaluationId: 801,
      evaluatingOrgId: 8,
      evaluatingOrgName: '考评甲部',
      criterion: '条目A',
      comment: '结果A'
    }
  ])
  vi.spyOn(performanceApi, 'saveMutualEvaluationContent').mockResolvedValue(undefined)
  vi.spyOn(performanceApi, 'saveDepartmentScore').mockResolvedValue(undefined)
})

describe('MutualEvaluationView（部门互评）', () => {
  it('启用时渲染汇总条幅：需考核/未考核/已考核部门名称与数量（fillData 装配）', async () => {
    const { wrapper } = await mountAt(MutualEvaluationView, '/performance/MutualEvaluation')
    const text = wrapper.text()
    expect(text).toContain('需考核部门：')
    expect(text).toContain('未考核部门：')
    expect(text).toContain('已考核部门：')
    // 装配名称以空格拼接（尾随空格保留），数量为两者之和
    expect(text).toContain('综合部 财务部 技术部 ')
    expect(text).toContain('(3)')
    expect(text).toContain('综合部 财务部 ')
    expect(text).toContain('(2)')
    expect(text).toContain('技术部 ')
    expect(text).toContain('(1)')
    expect(text).toContain('待考核部门：综合部')
    expect(text).toContain('已完成考核部门：技术部')
  })

  it('考核指标为必填：空值点击提交仅弹 error toast，不弹 confirm 不调保存', async () => {
    const { wrapper } = await mountAt(MutualEvaluationView, '/performance/MutualEvaluation')
    await findButton(wrapper, '提交')?.trigger('click')
    await flushPromises()

    expect(ElMessage.error).toHaveBeenCalledWith('考核指标为必填项， 请确认填写后再次提交')
    expect(ElMessageBox.confirm).not.toHaveBeenCalled()
    expect(performanceApi.saveMutualEvaluationContent).not.toHaveBeenCalled()
  })

  it('考核结果为必填：仅填指标提交时提示结果必填', async () => {
    const { wrapper } = await mountAt(MutualEvaluationView, '/performance/MutualEvaluation')
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('指标A')
    await findButton(wrapper, '提交')?.trigger('click')
    await flushPromises()

    expect(ElMessage.error).toHaveBeenCalledWith('考核结果为必填项， 请确认填写后再次提交')
    expect(performanceApi.saveMutualEvaluationContent).not.toHaveBeenCalled()
  })

  it('确认文案部门名取 evaluatedOrgName（不含 undefined），提交体仅 relationId/criterion/comment，成功后全量刷新', async () => {
    const { wrapper } = await mountAt(MutualEvaluationView, '/performance/MutualEvaluation')
    const textareas = wrapper.findAll('textarea')
    await textareas[0]?.setValue('指标A')
    await textareas[1]?.setValue('结果B')
    await findButton(wrapper, '提交')?.trigger('click')
    await flushPromises()
    await flushPromises()

    expect(ElMessageBox.confirm).toHaveBeenCalledTimes(1)
    const [message, title, options] = vi.mocked(ElMessageBox.confirm).mock.calls[0] as [
      string,
      string,
      { type: string }
    ]
    expect(message).toBe(buildMutualConfirmMessage('综合部', '指标A', '结果B'))
    expect(message).toContain('综合部')
    expect(message).not.toContain('undefined')
    expect(title).toBe('提示')
    expect(options.type).toBe('warning')

    expect(performanceApi.saveMutualEvaluationContent).toHaveBeenCalledTimes(1)
    expect(performanceApi.saveMutualEvaluationContent).toHaveBeenCalledWith({
      relationId: 11,
      criterion: '指标A',
      comment: '结果B'
    })
    expect(ElMessage.success).toHaveBeenCalledWith('综合部 考核完成')
    // 保存成功后重走 init：列表接口再次被调用
    expect(performanceApi.getEvaluatedOrgListByEvaluatingOrgId).toHaveBeenCalledTimes(2)
    expect(performanceApi.getCompleteContent).toHaveBeenCalledTimes(2)
  })

  it('未启用互评时展示提示与倒计时，列表接口仍照常发起（旧 init 顺序如此）', async () => {
    vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue({
      enableDepartmentPerformance: false,
      enableDepartmentMutualEvaluation: true
    })
    const { wrapper } = await mountAt(MutualEvaluationView, '/performance/MutualEvaluation')

    expect(wrapper.text()).toContain('当前未启用部门工作情况互评')
    expect(wrapper.text()).toContain('3秒后自动返回')
    expect(performanceApi.getEvaluatedOrgListByEvaluatingOrgId).toHaveBeenCalledTimes(1)
    expect(performanceApi.getCompleteContent).toHaveBeenCalledTimes(1)
  })
})

describe('SelfEvaluationView（部门自评占位页）', () => {
  it('启用时显示建设中卡片，并保留 selfEvaluationOrgList 调用（返回值丢弃）', async () => {
    const { wrapper } = await mountAt(SelfEvaluationView, '/performance/SelfEvaluation')

    expect(wrapper.text()).toContain('部门自评功能正在建设中')
    expect(wrapper.text()).toContain('该功能暂未开放，请耐心等待后续版本更新')
    expect(performanceApi.getSettingsExtend).toHaveBeenCalledTimes(1)
    expect(performanceApi.selfEvaluationOrgList).toHaveBeenCalledTimes(1)
  })

  it('未启用自评时显示提示、联系管理员文案与倒计时，列表调用仍照常发起', async () => {
    vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue({
      enableDepartmentPerformance: true,
      enableDepartmentSelfEvaluation: false
    })
    const { wrapper } = await mountAt(SelfEvaluationView, '/performance/SelfEvaluation')

    expect(wrapper.text()).toContain('当前未启用部门工作情况自评')
    expect(wrapper.text()).toContain('请联系管理员确认部门考核时间安排')
    expect(wrapper.text()).toContain('3秒后自动返回')
    expect(performanceApi.selfEvaluationOrgList).toHaveBeenCalledTimes(1)
  })
})

describe('DepartmentScoringView（部门考核打分）', () => {
  it('列表态：汇总条幅按 markScoreId 分流数量，等级/意见/周期空值显示「待考核」', async () => {
    const { wrapper } = await mountAt(DepartmentScoringView, '/performance/DepartmentScoring')

    const text = wrapper.text()
    expect(text).toContain('需考核打分部门：')
    expect(text).toContain('未完成考核打分部门：')
    expect(text).toContain('已完成考核打分部门：')
    expect(text).toContain('综合部 财务部 技术部 市场部 人力部 ')
    expect(text).toContain('(5)')
    expect(text).toContain('财务部 ')
    expect(text).toContain('(1)')
    expect(text).toContain('综合部 技术部 市场部 人力部 ')
    expect(text).toContain('(4)')

    const rows = wrapper.findAll('.el-table__row')
    expect(rows).toHaveLength(5)
    // 综合部：等级空 → 待考核
    expect(rows[0]?.text()).toContain('待考核')
    // 财务部：等级 '1' → 良好；意见/周期有值显示原值
    expect(rows[1]?.text()).toContain('良好')
    expect(rows[1]?.text()).toContain('已评')
    expect(rows[1]?.text()).toContain('2026-01')
    // 技术部：字符串 '0' 真值 → Number 比对命中优秀
    expect(rows[2]?.text()).toContain('优秀')
    // 市场部：数字 0 按旧 v-if 真值判断同样显示「待考核」
    expect(rows[3]?.text()).toContain('待考核')
    // 人力部：等级 9 无匹配显示空；意见/周期空显示待考核
    expect(rows[4]?.text()).toContain('待考核')
    expect(performanceApi.getSettingsExtend).toHaveBeenCalledTimes(1)
  })

  it('点击「考核」进入打分态：拉取考评参考并展示部门标题与本地等级选项', async () => {
    const { wrapper } = await mountAt(DepartmentScoringView, '/performance/DepartmentScoring')
    await wrapper.findAll('.el-table__row')[0]?.findAll('button')[0]?.trigger('click')
    await flushPromises()

    expect(performanceApi.getEvaluationContentByOrgId).toHaveBeenCalledWith({ evaluatedOrgId: 1 })
    expect(wrapper.text()).toContain('打分部门：综合部')
    expect(wrapper.text()).toContain('考评部门：考评甲部')
    const radioTexts = wrapper.findAll('.el-radio').map((item) => item.text().trim())
    expect(radioTexts).toEqual(['优秀', '良好', '合格', '需改进'])
  })

  it('字符串等级回填单选框：markLevel="0" 唯一选中「优秀」、"1" 唯一选中「良好」、空串 "" 全不选中', async () => {
    const rows: DepartmentScoreRow[] = [
      { orgId: 10, orgName: '甲部', markLevel: '0', note: '', monthYear: '2026-03' },
      { orgId: 11, orgName: '乙部', markLevel: '1', note: '', monthYear: '2026-03' },
      { orgId: 12, orgName: '丙部', markLevel: '', note: '', monthYear: '' }
    ]
    const wrapper = await mountScoringWithRows(rows)

    // 进入甲部（markLevel: '0'）打分态：唯一选中「优秀」
    await wrapper.findAll('.el-table__row')[0]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-radio')).toHaveLength(4)
    expect(checkedRadioTexts(wrapper)).toEqual(['优秀'])
    await findButton(wrapper, '取消')?.trigger('click')
    await flushPromises()

    // 进入乙部（markLevel: '1'）打分态：唯一选中「良好」
    await wrapper.findAll('.el-table__row')[1]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-radio')).toHaveLength(4)
    expect(checkedRadioTexts(wrapper)).toEqual(['良好'])
    await findButton(wrapper, '取消')?.trigger('click')
    await flushPromises()

    // 进入丙部（markLevel: ''，模拟后端 null -> ""）打分态：四个单选框均无 is-checked
    await wrapper.findAll('.el-table__row')[2]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    const radios = wrapper.findAll('.el-radio')
    expect(radios).toHaveLength(4)
    expect(radios.every((item) => !item.classes('is-checked'))).toBe(true)
    expect(checkedRadioTexts(wrapper)).toEqual([])
  })

  it('取消回列表态：curScoringOrg 引用列表行，等级/意见编辑不回滚（旧行为保留）', async () => {
    const rows = scoreRows()
    const wrapper = await mountScoringWithRows(rows)

    await wrapper.findAll('.el-table__row')[0]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    await pickRadio(wrapper, '优秀')
    await wrapper.findAll('textarea')[0]?.setValue('备注草稿')
    await findButton(wrapper, '取消')?.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('需考核打分部门：')
    // 旧 Scoring.vue:319 直接引用行对象：取消不回滚行上的已编辑值
    expect(rows[0]?.markLevel).toBe(0)
    expect(rows[0]?.note).toBe('备注草稿')
    expect(performanceApi.saveDepartmentScore).not.toHaveBeenCalled()
  })

  it('保存提交整行对象（含选中等级与意见），成功后回列表态并刷新', async () => {
    const rows = scoreRows()
    const wrapper = await mountScoringWithRows(rows)

    await wrapper.findAll('.el-table__row')[0]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    await pickRadio(wrapper, '需改进')
    await wrapper.findAll('textarea')[0]?.setValue('继续保持')
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    await flushPromises()

    expect(performanceApi.saveDepartmentScore).toHaveBeenCalledTimes(1)
    // 旧 Scoring.vue:329：整行对象原样提交（同一底层对象经 reactive 代理透传，字段不被裁剪）
    expect(
      toRaw(vi.mocked(performanceApi.saveDepartmentScore).mock.calls[0]?.[0] as DepartmentScoreRow)
    ).toBe(rows[0])
    expect(rows[0]?.markLevel).toBe(3)
    expect(rows[0]?.note).toBe('继续保持')
    expect(ElMessage.success).toHaveBeenCalledWith('完成考核打分！')
    expect(wrapper.text()).toContain('需考核打分部门：')
    expect(performanceApi.getAllEvaluatedOrgList).toHaveBeenCalledTimes(2)
  })

  it('未选等级直接保存也照常提交（旧 :328-335 无校验行为保留）', async () => {
    const rows = scoreRows()
    const wrapper = await mountScoringWithRows(rows)

    await wrapper.findAll('.el-table__row')[0]?.findAll('button')[0]?.trigger('click')
    await flushPromises()
    await findButton(wrapper, '保存')?.trigger('click')
    await flushPromises()
    await flushPromises()

    expect(ElMessage.error).not.toHaveBeenCalled()
    expect(performanceApi.saveDepartmentScore).toHaveBeenCalledTimes(1)
    expect(
      toRaw(vi.mocked(performanceApi.saveDepartmentScore).mock.calls[0]?.[0] as DepartmentScoreRow)
    ).toBe(rows[0])
    expect(ElMessage.success).toHaveBeenCalledWith('完成考核打分！')
  })

  it('未启用部门考核时展示提示与倒计时，打分列表接口仍照常发起（旧 created 并发）', async () => {
    vi.spyOn(performanceApi, 'getSettingsExtend').mockResolvedValue({
      enableDepartmentPerformance: false
    })
    const { wrapper } = await mountAt(DepartmentScoringView, '/performance/DepartmentScoring')

    expect(wrapper.text()).toContain('当前未启用部门绩效考核打分')
    expect(wrapper.text()).toContain('3秒后自动返回')
    expect(performanceApi.getAllEvaluatedOrgList).toHaveBeenCalledTimes(1)
  })
})
