/**
 * T-0038 G2 部门方案编辑弹窗挂载测试
 *
 * 对照旧 src/views/performance/v2/schemes/DepartmentSchemeEditor.vue（只读
 * 参照 76d3468 基准）：
 * - 新建/编辑/复制三态标题与预填（旧 :151-155/:161-191，复制名追加 ' (副本)'）
 * - 提交载荷契约（旧 :204-227）：effectiveFromPeriod/name/threshold/items
 *   逐项 trim、description 空发 null、编辑追加 expectedVersion=rootVersion
 * - 幂等键会话语义（旧 :137-141/:215-216）：打开生成一次，未知结果重试同键重放
 * - 校验时机（旧 :197-203）：仅提交时跑 validateDepartmentSchemeItems
 * - 错误分流（旧 :232-249）：陈旧版本/未知传输结果/批量校验明细
 * 全部经 vi.mock 注入，不依赖真实后端（D19）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import DepartmentSchemeEditorDialog from '@/modules/performance-v2-settings/components/schemes/DepartmentSchemeEditorDialog.vue'
import {
  createDepartmentScheme,
  generateIdempotencyKey,
  getDepartmentScheme,
  updateDepartmentScheme
} from '@/api/performance-v2-settings'
import type { PeriodRef, SchemeRecord } from '@/api/performance-v2-settings'

// 幂等键受控生成（键序号递增），周期发现/列表函数仅为补齐模块导出面
vi.mock('@/api/performance-v2-settings', () => ({
  generateIdempotencyKey: vi.fn(),
  getDepartmentScheme: vi.fn(),
  createDepartmentScheme: vi.fn(),
  updateDepartmentScheme: vi.fn(),
  discoverPeriods: vi.fn(),
  listDepartmentSchemes: vi.fn()
}))

const keyMock = vi.mocked(generateIdempotencyKey)
const getMock = vi.mocked(getDepartmentScheme)
const createMock = vi.mocked(createDepartmentScheme)
const updateMock = vi.mocked(updateDepartmentScheme)

const PERIOD: PeriodRef = { periodType: 'MONTHLY', periodKey: '2026-10' }

/** 编辑详情 mock 数据（含待 trim 的首尾空格与 null description） */
const DETAIL: SchemeRecord = {
  id: 9,
  schemeId: 9,
  name: '存量方案',
  threshold: 3,
  rootVersion: 7,
  levels: [
    {
      code: ' A1 ',
      name: ' 优秀 ',
      coefficient: ' 1.5 ',
      category: 'REWARD',
      description: ' 顶尖 ',
      sort: 2
    },
    {
      code: 'B1',
      name: '中性',
      coefficient: '1.0000',
      category: 'NEUTRAL',
      description: '',
      sort: 1
    }
  ]
}

/** 按占位符定位输入框并赋值 */
async function fillByPlaceholder(
  wrapper: VueWrapper,
  placeholder: string,
  value: string
): Promise<void> {
  const input = wrapper.findAll('input').find(function (item) {
    return item.attributes('placeholder') === placeholder
  })
  expect(input, '找不到输入框：' + placeholder).toBeTruthy()
  await input!.setValue(value)
}

/** 按文案点击按钮 */
async function clickButton(wrapper: VueWrapper, text: string): Promise<void> {
  const button = wrapper.findAll('button').find(function (item) {
    return item.text().trim() === text
  })
  expect(button, '找不到按钮：' + text).toBeTruthy()
  await button!.trigger('click')
}

/** 挂载弹窗并打开（visible 置真触发 initForm） */
async function mountAndOpen(props: {
  schemeId?: string | number | null
  copyFromId?: string | number | null
}): Promise<VueWrapper> {
  const wrapper = mount(DepartmentSchemeEditorDialog, {
    props: {
      visible: false,
      schemeId: props.schemeId ?? null,
      copyFromId: props.copyFromId ?? null,
      period: PERIOD
    },
    // jsdom 下 el-select 在 teleport stub + destroy-on-close 重建时会触发
    // 递归更新（无真实测量布局）；本弹窗测试不操作类别下拉（默认值
    // NEUTRAL 在数据层），故 stub 之
    global: { plugins: [ElementPlus], stubs: { teleport: true, 'el-select': true } }
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

beforeEach(function () {
  vi.clearAllMocks()
  keyMock.mockImplementation(function () {
    return 'key-' + Math.random().toString(36).slice(2)
  })
  const noopMessageHandler = { close: vi.fn() }
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => noopMessageHandler)
  vi.spyOn(ElMessage, 'success').mockImplementation(() => noopMessageHandler)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => noopMessageHandler)
})

describe('T-0038 DepartmentSchemeEditorDialog：三态标题与预填（旧 DepartmentSchemeEditor.vue）', function () {
  it('编辑模式打开预填详情并记录 rootVersion（旧 :168-187）', async function () {
    getMock.mockResolvedValue(DETAIL)
    const wrapper = await mountAndOpen({ schemeId: 9 })
    expect(getMock).toHaveBeenCalledWith(9, { periodType: 'MONTHLY', periodKey: '2026-10' })
    const nameInput = wrapper.findAll('input').find(function (item) {
      return item.attributes('placeholder') === '请输入方案名称'
    })!
    expect((nameInput.element as HTMLInputElement).value).toBe('存量方案')
  })

  it('复制模式预填「名称 + (副本)」（旧 :176）', async function () {
    getMock.mockResolvedValue(DETAIL)
    const wrapper = await mountAndOpen({ copyFromId: 9 })
    const nameInput = wrapper.findAll('input').find(function (item) {
      return item.attributes('placeholder') === '请输入方案名称'
    })!
    expect((nameInput.element as HTMLInputElement).value).toBe('存量方案 (副本)')
  })

  it('Jackson null -> "" 防御：schemeId/copyFromId 为空串时保持对应模式且主按钮禁用 fail-closed，绝不退化新建或发请求', async function () {
    const editWrapper = await mountAndOpen({ schemeId: '' })
    expect(getMock).not.toHaveBeenCalled()
    expect(editWrapper.text()).toContain('编辑部门考核系数方案')
    expect(editWrapper.text()).not.toContain('新建部门考核系数方案')
    expect(editWrapper.text()).toContain('方案标识无效，请关闭后重试')
    const saveBtn = editWrapper.findAll('button').find((b) => b.text().trim() === '保存')
    expect(saveBtn).toBeTruthy()
    expect((saveBtn!.element as HTMLButtonElement).disabled).toBe(true)
    await saveBtn!.trigger('click')
    expect(createMock).not.toHaveBeenCalled()
    expect(updateMock).not.toHaveBeenCalled()

    for (const props of [{ copyFromId: '' }, { schemeId: '', copyFromId: '' }]) {
      const copyWrapper = await mountAndOpen(props)
      expect(getMock).not.toHaveBeenCalled()
      expect(copyWrapper.text()).toContain('复制部门考核系数方案')
      expect(copyWrapper.text()).not.toContain('新建部门考核系数方案')
      expect(copyWrapper.text()).toContain('方案标识无效，请关闭后重试')
      const createBtn = copyWrapper.findAll('button').find((b) => b.text().trim() === '创建')
      expect(createBtn).toBeTruthy()
      expect((createBtn!.element as HTMLButtonElement).disabled).toBe(true)
      await createBtn!.trigger('click')
      expect(createMock).not.toHaveBeenCalled()
      expect(updateMock).not.toHaveBeenCalled()
    }
  })
})

describe('T-0038 DepartmentSchemeEditorDialog：校验时机与载荷契约（旧 :197-227）', function () {
  it('空表单提交被方案名称校验拦截，不发请求（旧 :218）', async function () {
    const wrapper = await mountAndOpen({})
    await clickButton(wrapper, '创建')
    expect(createMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('方案名称不能为空')
  })

  it('名称合法但等级未完成时仅在提交时跑校验并渲染错误明细（旧 :197-203）', async function () {
    const wrapper = await mountAndOpen({})
    await fillByPlaceholder(wrapper, '请输入方案名称', '新方案')
    await fillByPlaceholder(wrapper, '正整数', '2')
    await clickButton(wrapper, '创建')
    expect(createMock).not.toHaveBeenCalled()
    expect(ElMessage.warning).toHaveBeenCalledWith('请修正等级配置错误')
    // 错误明细列表渲染（等级编码/名称不能为空、系数不能为空）
    const lines = wrapper.findAll('.error-list li')
    expect(lines.length).toBeGreaterThanOrEqual(3)
  })

  it('新建合法提交：载荷 trim、description 空发 null、阈值/周期进线（旧 :204-214）', async function () {
    createMock.mockResolvedValue({ id: 1, name: '新方案' } as SchemeRecord)
    const wrapper = await mountAndOpen({})
    await fillByPlaceholder(wrapper, '请输入方案名称', ' 新方案 ')
    await fillByPlaceholder(wrapper, '正整数', '2')
    await fillByPlaceholder(wrapper, '等级名称', '优秀')
    await fillByPlaceholder(wrapper, '编码', ' A1 ')
    await fillByPlaceholder(wrapper, '0~9.9999', '1.5')
    await clickButton(wrapper, '创建')
    expect(createMock).toHaveBeenCalledTimes(1)
    const body = createMock.mock.calls[0][0]
    expect(body.effectiveFromPeriod).toEqual(PERIOD)
    expect(body.name).toBe('新方案')
    expect(body.threshold).toBe(2)
    expect(body.items[0]).toEqual({
      code: 'A1',
      name: '优秀',
      coefficient: '1.5',
      category: 'NEUTRAL',
      description: null,
      sort: 1
    })
    expect(ElMessage.success).toHaveBeenCalledWith('创建成功')
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('编辑提交：追加 expectedVersion=rootVersion（旧 :223-224 乐观锁零改动）', async function () {
    getMock.mockResolvedValue(DETAIL)
    updateMock.mockResolvedValue(DETAIL)
    const wrapper = await mountAndOpen({ schemeId: 9 })
    await clickButton(wrapper, '保存')
    expect(updateMock).toHaveBeenCalledTimes(1)
    expect(updateMock.mock.calls[0][0]).toBe(9)
    expect(updateMock.mock.calls[0][1].expectedVersion).toBe(7)
    expect(updateMock.mock.calls[0][1].threshold).toBe(3)
    // trim 契约（旧 :212）
    expect(updateMock.mock.calls[0][1].items[0]).toEqual({
      code: 'A1',
      name: '优秀',
      coefficient: '1.5',
      category: 'REWARD',
      description: '顶尖',
      sort: 2
    })
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')
  })
})

describe('T-0038 DepartmentSchemeEditorDialog：幂等键会话语义与错误分流（旧 :137-141/:232-249）', function () {
  it('未知传输结果：文案分流且重试同键重放（旧 :236-240）', async function () {
    getMock.mockResolvedValue(DETAIL)
    updateMock.mockRejectedValueOnce('network timeout').mockResolvedValueOnce(DETAIL)
    const wrapper = await mountAndOpen({ schemeId: 9 })
    await clickButton(wrapper, '保存')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('网络中断，保存结果未知；请检查网络后重试')
    // 同会话重试：复用同一幂等键（一个逻辑命令一个键）
    await clickButton(wrapper, '保存')
    await flushPromises()
    expect(updateMock).toHaveBeenCalledTimes(2)
    expect(updateMock.mock.calls[0][2]).toBe(updateMock.mock.calls[1][2])
    expect(ElMessage.success).toHaveBeenCalledWith('保存成功')
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('陈旧版本错误：警告引导关闭重开（旧 :234-235）', async function () {
    getMock.mockResolvedValue(DETAIL)
    updateMock.mockRejectedValue({
      code: -1,
      message: '数据已被他人更新',
      data: { reasonCode: 'PERF_STALE_VERSION', details: [] }
    })
    const wrapper = await mountAndOpen({ schemeId: 9 })
    await clickButton(wrapper, '保存')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('数据已被他人更新，请关闭后重新打开编辑')
    expect(wrapper.emitted('saved')).toBeUndefined()
  })

  it('打开新会话生成新的幂等键（旧 :166-167）', async function () {
    getMock.mockResolvedValue(DETAIL)
    const first = await mountAndOpen({ schemeId: 9 })
    const firstKeyCount = keyMock.mock.results.length
    await first.setProps({ visible: false })
    await flushPromises()
    await first.setProps({ visible: true })
    await flushPromises()
    expect(keyMock.mock.results.length).toBeGreaterThan(firstKeyCount)
  })
})
