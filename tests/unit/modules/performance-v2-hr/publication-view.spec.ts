/**
 * T-0040 结果待发布视图挂载单测
 *
 * 覆盖：无权限整页块（旧 Publication.vue:24-30,600-605，无读权限不发周期发现）、
 * 有权限装配（HANDLING 周期发现 → 组候选自动加载单组默认选中 → 显式点击
 * 「加载就绪结果」渲染就绪面板：就绪人数/员工编号/发布方式标签/发布预览按钮）。
 * 全部接口经 vi.spyOn mock，不依赖真实后端（D19）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import ElementPlus from 'element-plus'
import { configurePermissionAccessor } from '@/core/permission'
import * as publicationApi from '@/api/performance-v2-hr/publication'
import PublicationView from '@/modules/performance-v2-hr/views/PublicationView.vue'

/* ---------------- 测试基础设施 ---------------- */

const DISCOVER = {
  code: 0,
  message: 'success',
  data: {
    items: [{ periodType: 'MONTHLY', periodKey: '2026-10', periodStatus: 'OPEN' }],
    serverDefault: { periodType: 'MONTHLY', periodKey: '2026-10' }
  }
}

const CANDIDATES = {
  code: 0,
  message: 'success',
  data: {
    schemaVersion: 'publisher-publication-group-candidates.v1',
    period: { periodType: 'MONTHLY', periodKey: '2026-10' },
    items: [{ publisherGroupId: 7, publisherGroupName: '本人发布组' }]
  }
}

const READY_SET = {
  code: 0,
  message: 'success',
  data: {
    publisherGroupId: 7,
    publisherGroupVersion: 3,
    publishGroupRootVersion: 11,
    readySetVersion: 21,
    readySetHash: 'hash-21',
    publicationContractVersion: 'simple-publication.v1',
    publicationEnabled: true,
    items: [
      { resultId: 101, staffId: 1001, resultRowVersion: 5, publicationMode: 'NORMAL' },
      { resultId: 102, staffId: 1002, resultRowVersion: 6, publicationMode: 'ABNORMAL' }
    ]
  }
}

async function mountView(permissions: string[]): Promise<{
  wrapper: ReturnType<typeof mount>
  router: Router
}> {
  configurePermissionAccessor({
    getPermissions: () => permissions,
    getMenuList: () => []
  })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/performance/results/publication', component: PublicationView },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
  router.push('/performance/results/publication')
  await router.isReady()
  const wrapper = mount(PublicationView, {
    global: { plugins: [router, ElementPlus] }
  })
  await flushPromises()
  return { wrapper, router }
}

describe('T-0040 PublicationView 挂载', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  afterEach(() => {
    document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
  })

  it('无读权限：整页无访问权限块且不发任何请求（旧 :24-30,600-605）', async () => {
    const discoverSpy = vi.spyOn(publicationApi, 'discoverPublicationPeriods')
    const candidatesSpy = vi.spyOn(publicationApi, 'getPublicationGroupCandidates')
    const readySpy = vi.spyOn(publicationApi, 'getPublicationReadySet')
    const { wrapper } = await mountView([])
    expect(wrapper.text()).toContain('无访问权限')
    expect(wrapper.text()).toContain('您没有结果待发布页面的访问权限')
    expect(discoverSpy).not.toHaveBeenCalled()
    expect(candidatesSpy).not.toHaveBeenCalled()
    expect(readySpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('有权限：HANDLING 发现→组候选自动加载单组默认选中→显式加载渲染就绪面板', async () => {
    const discoverSpy = vi
      .spyOn(publicationApi, 'discoverPublicationPeriods')
      .mockResolvedValue(DISCOVER)
    const candidatesSpy = vi
      .spyOn(publicationApi, 'getPublicationGroupCandidates')
      .mockResolvedValue(CANDIDATES)
    const readySpy = vi.spyOn(publicationApi, 'getPublicationReadySet').mockResolvedValue(READY_SET)

    const { wrapper } = await mountView(['perf:publication:read', 'perf:publication:publish'])
    const text = wrapper.text()
    expect(text).toContain('结果待发布')
    // entryClass=HANDLING：命中路由表精确项（旧 periodDiscoveryEntryClass.js:40）
    expect(discoverSpy).toHaveBeenCalledWith({ entryClass: 'HANDLING' })
    // 周期选中回调自动拉组候选；单组自动默认选中但 ready-set 等显式点击
    expect(candidatesSpy).toHaveBeenCalledWith({
      periodType: 'MONTHLY',
      periodKey: '2026-10'
    })
    expect(text).toContain('发布组（本人当期发布组）')
    expect(text).toContain('请选择您的发布组并加载就绪结果')
    expect(readySpy).not.toHaveBeenCalled()

    // 显式点击「加载就绪结果」渲染就绪面板（旧 :135-140 等显式加载）
    const loadButton = wrapper.findAll('button').find((b) => b.text().includes('加载就绪结果'))
    expect(loadButton).toBeDefined()
    await loadButton!.trigger('click')
    await flushPromises()
    expect(readySpy).toHaveBeenCalledWith({ periodType: 'MONTHLY', periodKey: '2026-10' }, 7)
    const loaded = wrapper.text()
    expect(loaded).toContain('就绪人数')
    expect(loaded).toContain('2')
    expect(loaded).toContain('1001')
    expect(loaded).toContain('正常发布')
    expect(loaded).toContain('异常发布（需填写原因）')
    expect(loaded).toContain('选择发布范围')
    expect(loaded).toContain('发布预览')
    wrapper.unmount()
  })
})
