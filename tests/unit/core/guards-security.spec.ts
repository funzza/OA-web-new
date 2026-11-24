/**
 * 全局守卫免登分段边界安全单测（T-0083 / SEC-022）
 * 验证 src/app/guards.ts 将裸 startsWith('/auth') / startsWith('/notloginonlinefilepreview')
 * 收紧为 isPathSegmentMatched 分段边界匹配，杜绝同前缀业务路由（如 /authorize/list）免登暴露。
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { setupGuards } from '@/app/guards'
import { swStorage } from '@/core/storage'

describe('guards.ts 免登分段边界安全校验 (SEC-022)', () => {
  beforeEach(() => {
    swStorage.clearOwnPrefix()
    setActivePinia(createPinia())
  })

  function createSecurityTestRouter() {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/auth/login', name: 'Login', component: { template: '<div>login</div>' } },
        { path: '/AUTH/login', name: 'LoginUpper', component: { template: '<div>login</div>' } },
        { path: '/auth/noauth', name: 'NoAuth', component: { template: '<div>noauth</div>' } },
        {
          path: '/notLoginOnlineFilePreview/Index',
          name: 'Preview',
          component: { template: '<div>preview</div>' }
        },
        {
          path: '/authorize/list',
          name: 'AuthorizeList',
          component: { template: '<div>authorize</div>' }
        },
        {
          path: '/authEvil',
          name: 'AuthEvil',
          component: { template: '<div>evil</div>' }
        },
        {
          path: '/notLoginOnlineFilePreviewFake',
          name: 'PreviewFake',
          component: { template: '<div>fake</div>' }
        }
      ]
    })
    setupGuards(router)
    return router
  }

  it.each(['/authorize/list', '/authEvil', '/notLoginOnlineFilePreviewFake'])(
    '未登录访问同前缀非免登路由 %s 必须拦截至 /auth/login 并携带 redirect',
    async (targetPath) => {
      const router = createSecurityTestRouter()
      await router.push(targetPath)

      expect(router.currentRoute.value.path).toBe('/auth/login')
      expect(router.currentRoute.value.query.redirect).toBe(targetPath)
    }
  )

  it('合法免登分段路径（含大小写变体 /AUTH/login 与 /notLoginOnlineFilePreview/Index）正常放行', async () => {
    const router = createSecurityTestRouter()

    await router.push('/AUTH/login')
    expect(router.currentRoute.value.path).toBe('/AUTH/login')

    await router.push('/auth/noauth')
    expect(router.currentRoute.value.path).toBe('/auth/noauth')

    await router.push('/notLoginOnlineFilePreview/Index')
    expect(router.currentRoute.value.path).toBe('/notLoginOnlineFilePreview/Index')
  })
})
