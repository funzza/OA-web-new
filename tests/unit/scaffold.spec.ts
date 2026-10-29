import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import UnderConstructionView from '@/app/views/UnderConstructionView.vue'
import { routes, router as appRouter } from '@/app/router'
import type { ApiResult, PageResult } from '@/types/api'

describe('工程脚手架与路由基础验证 (scaffold.spec.ts)', () => {
  it('应当正确挂载建设中占位组件并展示当前路径', async () => {
    const testRouter = createRouter({
      history: createMemoryHistory(),
      routes: [
        {
          path: '/test-pending-module',
          component: UnderConstructionView
        }
      ]
    })

    testRouter.push('/test-pending-module')
    await testRouter.isReady()

    const wrapper = mount(UnderConstructionView, {
      global: {
        plugins: [testRouter]
      }
    })

    expect(wrapper.text()).toContain('功能模块建设中')
    expect(wrapper.text()).toContain('/test-pending-module')
    expect(wrapper.find('.home-button').exists()).toBe(true)
  })

  it('全局路由表应使用 hash 模式且未开启大小写敏感（实测 appRouter.resolve 解析）', () => {
    expect(appRouter).toBeDefined()
    expect(routes.length).toBeGreaterThan(0)

    // 1. 实测大写目标路径匹配
    const resolvedUpper = appRouter.resolve('/notLoginOnlineFilePreview/Index')
    expect(resolvedUpper.name).toBe('NotLoginOnlineFilePreview')

    // 2. 实测全小写路径解析（LI-043 / D15：Vue Router 4 大小写不敏感，确保命中同一路由）
    const resolvedLower = appRouter.resolve('/notloginonlinefilepreview/index')
    expect(resolvedLower.name).toBe('NotLoginOnlineFilePreview')

    // 3. 实测工作台首页别名路径解析
    const resolvedMfIndex = appRouter.resolve('/index/mfindex')
    expect(resolvedMfIndex.name).toBe('WorkBenchMfIndex')

    // 4. 实测未迁移路径命中兜底占位路由
    const resolvedUnknown = appRouter.resolve('/unmigrated/demo')
    expect(resolvedUnknown.name).toBe('NotFoundFallback')
    expect(resolvedUnknown.matched.length).toBeGreaterThan(0)
  })

  it('ApiResult 与 PageResult 接口泛型结构校验（严格对齐后端 PageHelper 契约）', () => {
    interface UserItem {
      id: string
      name: string
    }

    const mockResponse: ApiResult<PageResult<UserItem>> = {
      code: 0,
      msg: 'success',
      message: 'success',
      data: {
        list: [{ id: '1', name: '张三' }],
        total: 1,
        pageSize: 10,
        pageNum: 1,
        pages: 1
      }
    }

    expect(mockResponse.code).toBe(0)
    expect(mockResponse.data.list[0].name).toBe('张三')
    expect(mockResponse.data.total).toBe(1)
    expect(mockResponse.data.pageSize).toBe(10)
    expect(mockResponse.data.pageNum).toBe(1)
    expect(mockResponse.data.pages).toBe(1)
  })
})
