/**
 * T-0039 部门正式结果历史 —— 视图装配单测
 * 对照旧 DepartmentHistory.vue（76d3468 基准）模板分支链：
 * 无权限整页替换（不发起任何请求）、状态分支链优先级、权威空态、
 * 列表/工具栏/分页行、游标失效告警、发现失败重试、详情抽屉数据装配。
 * 视图用 vi.spyOn 整模块 spy + memory router + ElementPlus + Pinia。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, enableAutoUnmount, type VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type RouteRecordRaw, type Router } from 'vue-router'
import { createPinia, type Pinia } from 'pinia'
import { defineComponent } from 'vue'
import ElementPlus from 'element-plus'
import * as perfApi from '@/api/performance-v2-eval'
import DepartmentHistoryView from '@/modules/performance-v2-eval/views/DepartmentHistoryView.vue'
import { useAuthStore } from '@/stores/auth'

let router: Router
let pinia: Pinia

/**
 * ElDrawer 功能性 stub（仅测试环境）：
 * jsdom 下 Element Plus 2.14 抽屉内部的 vueuse 事件注册（watcher callback 中
 * el.addEventListener）会抛 TypeError（浏览器正常、jsdom 触发，已用
 * app.config.errorHandler 定位 info='watcher callback'）。抽屉壳非本页交付物，
 * 用可渲染 stub 替代后，视图对本页抽屉组件的数据装配断言面保持完整。
 */
const ElDrawerStub = defineComponent({
  name: 'ElDrawer',
  props: {
    modelValue: { type: Boolean, default: false },
    title: { type: String, default: '' }
  },
  emits: ['update:modelValue'],
  template:
    '<div v-if="modelValue" class="el-drawer-stub">' +
    '<header class="el-drawer-stub__title">{{ title }}</header>' +
    '<slot /></div>'
})

/**
 * 本页专属路由表：不导入模块 routes.ts（其 9 处懒加载视图由各页执行者并行
 * 交付，兄弟视图缺失时 vite 静态解析会失败，见 routes.spec.ts 头注同款约束）。
 * 路径与 meta.title 与 routes.ts 中本页记录一致。
 */
const viewRoutes: RouteRecordRaw[] = [
  {
    path: '/performance/department/history',
    name: 'PerfV2DepartmentHistory',
    component: DepartmentHistoryView,
    meta: { title: '部门正式结果历史' }
  }
]

/** 合法历史行（含互评依据与更正来源，供抽屉装配断言） */
function rawRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    period: {
      periodType: 'MONTHLY',
      periodKey: '2026-08',
      businessPeriodStart: '',
      businessPeriodEnd: ''
    },
    orgId: 12,
    orgName: '工程一部',
    status: 'EFFECTIVE',
    deptResultVersion: 3,
    versionNo: 2,
    levelCode: 'A',
    levelName: '优秀',
    rawCoefficient: '1.2',
    category: '连续',
    streakCount: 4,
    comment: '表现稳定',
    regime: 'CURRENT',
    mutualEvidence: {
      submittedCards: [
        { evaluatingOrgName: '工程二部', evaluatorName: '李四', levelCode: 'B', comment: '良好' }
      ],
      missingSources: [{ evaluatingOrgId: 33, evaluatorStaffId: 9001, reason: '未提交互评' }]
    },
    correction: {
      correctionId: 9,
      correctionType: 'LEVEL',
      reason: '更正等级',
      processedBy: 100,
      previousVersionId: 88,
      createdAt: '2026-08-02T10:00:00Z'
    },
    ...overrides
  }
}

/** 保留失败 Result（旧 httpAdapter reject 形状） */
function preservedResult(reasonCode: string, message: string) {
  return { code: -1, message, data: { reasonCode, details: [] } }
}

/** 授予页面级读权限（旧 checkCurrActionAuthed('perf:final:read') 口径） */
function grantPermission() {
  const auth = useAuthStore(pinia)
  auth.permissions = ['perf:final:read']
}

/** 挂载视图：memory router + ElementPlus + Pinia + 已 spy 的接口桶 + 抽屉 stub */
async function mountView(): Promise<VueWrapper> {
  router = createRouter({ history: createMemoryHistory(), routes: viewRoutes })
  await router.push('/performance/department/history')
  await router.isReady()
  const wrapper = mount(DepartmentHistoryView, {
    global: { plugins: [ElementPlus, pinia, router], stubs: { ElDrawer: ElDrawerStub } }
  })
  await flushPromises()
  return wrapper
}

function findButton(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

beforeEach(() => {
  vi.clearAllMocks()
  pinia = createPinia()
  vi.spyOn(perfApi, 'discoverPeriods').mockResolvedValue({
    code: 0,
    data: {
      items: [{ periodType: 'MONTHLY', periodKey: '2026-08' }],
      serverDefault: { periodType: 'MONTHLY', periodKey: '2026-08' }
    }
  } as never)
  vi.spyOn(perfApi, 'getDepartmentResultHistory').mockResolvedValue({
    items: [rawRow()],
    pageSize: 20,
    nextCursor: null,
    hasNext: false
  } as never)
})

afterEach(() => {
  vi.restoreAllMocks()
})

// 抽屉内容 teleport 到 body：测试结束后卸载视图，避免跨用例 DOM 残留
enableAutoUnmount(afterEach)

describe('页面级权限（旧 created :349-358）', () => {
  it('无权限：整页替换为「无访问权限」，且不发起任何请求', async () => {
    // 不授予 perf:final:read
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有查看部门正式结果历史的权限')
    expect(perfApi.discoverPeriods).not.toHaveBeenCalled()
    expect(perfApi.getDepartmentResultHistory).not.toHaveBeenCalled()
    expect(findButton(wrapper, '返回')).toBeTruthy()
  })

  it('无权限返回按钮触发 router.go(-1)', async () => {
    const wrapper = await mountView()
    const goSpy = vi.spyOn(router, 'go').mockImplementation(() => {
      /* jsdom 无历史栈，拦截即可 */
    })
    await findButton(wrapper, '返回')?.trigger('click')
    expect(goSpy).toHaveBeenCalledWith(-1)
  })
})

describe('主内容与列表装配', () => {
  it('有权限：发现带 HISTORY、拉首页带 pageSize=20、渲染行与工具栏', async () => {
    grantPermission()
    const wrapper = await mountView()
    expect(perfApi.discoverPeriods).toHaveBeenCalledWith({ entryClass: 'HISTORY' })
    expect(perfApi.getDepartmentResultHistory).toHaveBeenCalledWith(
      { periodType: 'MONTHLY', periodKey: '2026-08' },
      { pageSize: 20 }
    )
    expect(wrapper.text()).toContain('工程一部')
    expect(wrapper.text()).toContain('orgId: 12')
    expect(wrapper.text()).toContain('2026-08 / MONTHLY')
    expect(wrapper.text()).toContain('EFFECTIVE')
    expect(wrapper.text()).toContain('正式结果版本历史 (已加载 1 条)')
    // 副标题：选择器 label 优先/月度后缀
    expect(wrapper.text()).toContain('2026-08 (月度)')
    // 末页（无 hasNext）→ 已到末页，无加载下一页
    expect(wrapper.text()).toContain('已到末页')
    expect(findButton(wrapper, '加载下一页')).toBeUndefined()
  })

  it('游标分页：加载下一页携带 cursor 并 concat，末页后显示已到末页', async () => {
    grantPermission()
    const historySpy = vi.mocked(perfApi.getDepartmentResultHistory)
    historySpy.mockResolvedValueOnce({
      items: [rawRow({ orgId: 1 })],
      pageSize: 20,
      nextCursor: 'cursor-2',
      hasNext: true
    } as never)
    historySpy.mockResolvedValueOnce({
      items: [rawRow({ orgId: 2 })],
      pageSize: 20,
      nextCursor: null,
      hasNext: false
    } as never)
    const wrapper = await mountView()
    expect(findButton(wrapper, '加载下一页')).toBeTruthy()
    await findButton(wrapper, '加载下一页')?.trigger('click')
    await flushPromises()
    const continuationCall = historySpy.mock.calls[1]
    expect((continuationCall[1] as { cursor?: string }).cursor).toBe('cursor-2')
    expect(wrapper.text()).toContain('已加载 2 条')
    expect(wrapper.text()).toContain('已到末页')
  })

  it('权威空态：一次成功且 0 条 →「暂无历史绩效数据」', async () => {
    grantPermission()
    vi.mocked(perfApi.getDepartmentResultHistory).mockResolvedValue({
      items: [],
      pageSize: 20,
      nextCursor: null,
      hasNext: false
    } as never)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('暂无历史绩效数据')
    expect(wrapper.text()).toContain('这里显示往期已发布的正式绩效结果')
    expect(wrapper.text()).not.toContain('已到末页')
  })

  it('PERF_CURSOR_INVALID：显示游标失效告警与「刷新首页」按钮', async () => {
    grantPermission()
    vi.mocked(perfApi.getDepartmentResultHistory).mockRejectedValue(
      preservedResult('PERF_CURSOR_INVALID', '历史分页游标已失效') as never
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('历史分页游标已失效，请重新从首页加载')
    expect(findButton(wrapper, '刷新首页')).toBeTruthy()
    // 游标失效态隐藏通用错误重试
    expect(wrapper.text()).not.toContain('暂无历史绩效数据')
  })

  it('权限失败：固定文案「无权限访问当前周期部门正式结果历史」+ 重试按钮', async () => {
    grantPermission()
    vi.mocked(perfApi.getDepartmentResultHistory).mockRejectedValue(
      preservedResult('PERF_FORBIDDEN', 'forbidden') as never
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('无权限访问当前周期部门正式结果历史')
    expect(findButton(wrapper, '重试')).toBeTruthy()
  })

  it('周期发现失败：显示发现错误与「重试」，重试后重新发现', async () => {
    grantPermission()
    vi.mocked(perfApi.discoverPeriods).mockRejectedValue(
      new Error('周期发现请求超时，请稍后重试') as never
    )
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('周期发现请求超时，请稍后重试')
    expect(findButton(wrapper, '重试')).toBeTruthy()
    vi.mocked(perfApi.discoverPeriods).mockResolvedValue({
      code: 0,
      data: {
        items: [{ periodType: 'MONTHLY', periodKey: '2026-08' }],
        serverDefault: { periodType: 'MONTHLY', periodKey: '2026-08' }
      }
    } as never)
    await findButton(wrapper, '重试')?.trigger('click')
    await flushPromises()
    expect(perfApi.discoverPeriods).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('工程一部')
  })

  it('无可查看周期空态：「当前没有可查看的正式结果历史周期」', async () => {
    grantPermission()
    vi.mocked(perfApi.discoverPeriods).mockResolvedValue({
      code: 0,
      data: { items: [], serverDefault: null }
    } as never)
    const wrapper = await mountView()
    expect(wrapper.text()).toContain('当前没有可查看的正式结果历史周期')
    expect(wrapper.text()).toContain('页面不会按今天自动选期')
    expect(perfApi.getDepartmentResultHistory).not.toHaveBeenCalled()
  })
})

describe('详情抽屉数据装配（旧 :187-261）', () => {
  it('点击详情：抽屉标题、头部卡、互评依据与更正来源六字段', async () => {
    grantPermission()
    const wrapper = await mountView()
    await findButton(wrapper, '详情')?.trigger('click')
    await flushPromises()
    const drawerText = wrapper.text()
    expect(drawerText).toContain('部门正式结果历史 - 工程一部')
    // 头部卡
    expect(drawerText).toContain('deptResultVersion: 3')
    expect(drawerText).toContain('versionNo: 2')
    // 历史版本内容六行
    expect(drawerText).toContain('周期：')
    expect(drawerText).toContain('2026-08 / MONTHLY')
    expect(drawerText).toContain('优秀')
    expect(drawerText).toContain('1.2')
    expect(drawerText).toContain('表现稳定')
    // 互评依据：具名卡片四列 + 缺失来源告警（orgName 缺失回退「部门 33」、不隐藏 staffId）
    expect(drawerText).toContain('只显示与您有关的具名互评')
    expect(drawerText).toContain('工程二部')
    expect(drawerText).toContain('李四')
    expect(drawerText).toContain('存在未提交互评的部门来源')
    expect(drawerText).toContain('部门 33 evaluatorStaffId: 9001 - 未提交互评')
    // 更正来源六字段
    expect(drawerText).toContain('更正等级')
    expect(drawerText).toContain('correctionId：')
    expect(drawerText).toContain('9')
    expect(drawerText).toContain('correctionType：')
    expect(drawerText).toContain('LEVEL')
    expect(drawerText).toContain('processedBy：')
    expect(drawerText).toContain('previousVersionId：')
    expect(drawerText).toContain('createdAt：')
  })

  it('无更正来源：显示「该版本不是更正产生的正式结果」', async () => {
    grantPermission()
    vi.mocked(perfApi.getDepartmentResultHistory).mockResolvedValue({
      items: [
        rawRow({ correction: null, mutualEvidence: { submittedCards: [], missingSources: [] } })
      ],
      pageSize: 20,
      nextCursor: null,
      hasNext: false
    } as never)
    const wrapper = await mountView()
    await findButton(wrapper, '详情')?.trigger('click')
    await flushPromises()
    const drawerText = wrapper.text()
    expect(drawerText).toContain('该版本不是更正产生的正式结果')
    expect(drawerText).toContain('暂无互评依据记录')
  })
})
