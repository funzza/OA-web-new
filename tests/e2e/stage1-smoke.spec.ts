import { test, expect } from '@playwright/test'

test.describe('阶段 1 离线冒烟端到端测试 (stage1-smoke.spec.ts)', () => {
  test.beforeEach(async ({ page }) => {
    // 拦截全部 /oa/ 接口请求，实现 100% 零后端依赖的离线 Mock 冒烟
    await page.route('**/oa/**', async (route) => {
      const url = route.request().url()

      if (url.includes('/sm/login')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: {
              token: 'mock-e2e-token-123456',
              jwtToken: 'mock-e2e-jwt-abcdef',
              isTemporary: false,
              days: 0,
              expire: 7200
            }
          })
        })
        return
      }

      if (url.includes('/sm/user/getCurrUser')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: {
              userId: 1001,
              loginCode: 'admin',
              userName: '测试工程师',
              entShortName: '宏发路桥',
              orgName: '工程一部'
            }
          })
        })
        return
      }

      if (url.includes('/sm/menu/nav')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: {
              menus: [
                {
                  menuId: 1,
                  menuName: '工作台首页',
                  menuUrl: '#/index/mfindex',
                  state: 1
                },
                {
                  menuId: 2,
                  menuName: '人事流程',
                  menuUrl: '#',
                  state: 1,
                  subMenus: [
                    {
                      menuId: 21,
                      menuName: '请假申请',
                      menuUrl: '#/flow/holiday',
                      state: 1
                    }
                  ]
                }
              ],
              permissions: ['flow:holiday:add']
            }
          })
        })
        return
      }

      if (url.includes('/sm/user/availablePartTimeJobs')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: []
          })
        })
        return
      }

      if (url.includes('/msg/getNewestMsg')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: null
          })
        })
        return
      }

      if (url.includes('/msg/listUnreadMsg')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: []
          })
        })
        return
      }

      if (url.includes('/sm/dict/getDictValByKeyCode')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: [
              {
                keyCode: 'infoBigCate',
                keyValue: 1,
                valueName: '行业动态'
              }
            ]
          })
        })
        return
      }

      if (url.includes('/busi/index/listInfoByBigCates')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: [
              {
                bigCate: 1,
                bigCateName: '行业动态',
                infos: [
                  {
                    wfInstId: 9001,
                    infoTitle: '交通强国建设试点纪实报道',
                    important: 3,
                    issueDate: '2026-10-29'
                  }
                ]
              }
            ]
          })
        })
        return
      }

      if (url.includes('/process/inst/pageWaitDealTask')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: {
              list: [
                {
                  taskId: 501,
                  wfTitle: '京雄高速二标段施工审批',
                  createMan: '张工',
                  createTime: '2026-10-29 09:00:00',
                  baseUrl: '/flow/holiday',
                  wfInstId: 101,
                  procInstId: 201,
                  tacheCode: 'AUDIT',
                  isH: 0,
                  userId: 1001
                }
              ],
              total: 1
            }
          })
        })
        return
      }

      if (url.includes('/process/inst/pageDealedTask')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: {
              list: [],
              total: 0
            }
          })
        })
        return
      }

      if (url.includes('/busi/index/listSchedule')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: []
          })
        })
        return
      }

      if (url.includes('/busi/index/listContact')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: []
          })
        })
        return
      }

      if (url.includes('/busi/index/filedownList')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: [
              {
                datumId: 801,
                datumName: '施工安全手册2026版.pdf',
                modifyTime: '2026-10-29'
              }
            ]
          })
        })
        return
      }

      if (url.includes('/sm/logout')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 0,
            msg: 'success',
            data: null
          })
        })
        return
      }

      // 默认空返回
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ code: 0, msg: 'success', data: null })
      })
    })
  })

  test('全流程冒烟：登录 -> 存储信封 -> 菜单外壳 -> 公路首页 -> 响应式视口 -> 安全登出', async ({
    page
  }) => {
    // 1. 访问应用根路径，未登录自动重定向至登录页
    await page.goto('/')
    await expect(page).toHaveURL(/.*#\/auth\/login/)
    await expect(page.locator('.brand-title')).toContainText('宏发路桥 · 协同办公平台')

    // 2. 填写账号密码并勾选记住账号
    await page.locator('input[autocomplete="username"]').fill('admin')
    await page.locator('input[autocomplete="current-password"]').fill('123456')
    await page.locator('.el-checkbox').click()

    // 3. 提交登录并核验跳转至工作台首页
    await page.locator('.submit-btn').click()
    await expect(page).toHaveURL(/.*#\/index\/mfindex/)
    await expect(page).toHaveTitle(/宏发路桥OA协同平台/)

    // 4. 验证 localStorage 信封结构（D8/LI-026）
    const tokenRecord = await page.evaluate(() => {
      return localStorage.getItem('_SW_PRODUCTION_token')
    })
    expect(tokenRecord).toBeTruthy()
    expect(tokenRecord).toContain('mock-e2e-token-123456')

    // 5. 验证侧栏用户信息与三级菜单展示
    const sidebar = page.locator('.app-sidebar')
    await expect(sidebar).toBeVisible()
    await expect(sidebar).toContainText('测试工程师')
    await expect(sidebar).toContainText('工程一部')

    // 展开人事流程 -> 点击「请假申请」
    await page.locator('.sidebar-sub-menu').click()
    await page.locator('.sidebar-menu-item', { hasText: '请假申请' }).click()
    await expect(page).toHaveURL(/.*#\/flow\/holiday/)

    // T-0011 起 /flow/holiday 已迁移为真实业务页：进入页面而非「功能模块建设中」占位页，
    // 外壳（侧栏 + 顶栏）照常渲染，文档标题取路由 meta.title（阶段 1 的未迁移断言已过时）
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toHaveCount(0)
    await expect(page).toHaveTitle(/休假流程申请/)
    await expect(sidebar).toBeVisible()
    await expect(page.locator('.app-topbar')).toBeVisible()

    // T-0083 / SEC-028 起免授权白名单收紧为默认精确路径匹配：挂在白名单 /dashboard 前缀之下的
    // 未知深层路径不再被放行到外壳兜底，而是默认拒绝并跳转无权限页（纵深防御，非功能回退）
    await page.goto('/#/dashboard/__e2e_unmigrated_probe__')
    await expect(page).toHaveURL(/.*#\/auth\/noauth/)
    await expect(page.getByRole('heading', { name: '抱歉，暂无访问权限' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '功能模块建设中' })).toHaveCount(0)

    // 6. 返回工作台首页，核验品牌横幅与各核心卡片（对齐 Wave 1/2 澄空工作台重构）
    await page.goto('/#/index/mfindex')
    await expect(page.locator('.hero-greeting')).toContainText('测试工程师')
    await expect(page.locator('.hero-slogan')).toContainText('取精用宏，踔厉奋发')
    await expect(page.locator('.home-hero-banner')).not.toContainText('HONGFA ROAD')

    // 核验四个核心 KPI 统计与快捷入口卡（HomeQuickEntries）
    await expect(page.locator('.kpi-entries-grid')).toContainText('待办事宜')
    await expect(page.locator('.kpi-entries-grid')).toContainText('未读消息')
    await expect(page.locator('.kpi-entries-grid')).toContainText('通知公告')
    await expect(page.locator('.kpi-entries-grid')).toContainText('新建流程大厅')

    // 核验待办列表与行业信息
    await expect(page.locator('.flow-center-card')).toContainText('京雄高速二标段施工审批')
    await expect(page.locator('.information-grid')).toContainText('交通强国建设试点纪实报道')
    await expect(page.locator('.file-card')).toContainText('施工安全手册2026版.pdf')

    // 7. 三档响应式视口测试
    // a. 桌面端 1440x900
    await page.setViewportSize({ width: 1440, height: 900 })
    await expect(sidebar).toBeVisible()

    // b. 平板端 820x1180（抽屉侧栏）
    await page.setViewportSize({ width: 820, height: 1180 })
    const mobileBtn = page.locator('.mobile-menu-btn')
    await expect(mobileBtn).toBeVisible()
    await mobileBtn.click()
    await expect(sidebar).toHaveClass(/drawer-open/)

    // 点击遮罩收起侧栏
    await page.locator('.sidebar-backdrop').click()
    await expect(sidebar).not.toHaveClass(/drawer-open/)

    // c. 手机端 390x844
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.kpi-entries-grid')).toBeVisible()

    // 8. 安全登出测试
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.locator('.user-trigger').click()
    await page.locator('.el-dropdown-menu .danger-item').click()
    await page.locator('.el-message-box__btns .el-button--primary').click()

    await expect(page).toHaveURL(/.*#\/auth\/login/)

    // 核验登出清理：只清 _SW_PRODUCTION_ 登录态，保留记住的账号 (LI-009)
    const postLogoutState = await page.evaluate(() => {
      return {
        token: localStorage.getItem('_SW_PRODUCTION_token'),
        rememberStatus: localStorage.getItem('_SW_PRODUCTION_rememberStatus'),
        loginCode: localStorage.getItem('_SW_PRODUCTION_loginCode')
      }
    })

    expect(postLogoutState.token).toBeNull()
    expect(postLogoutState.rememberStatus).toContain('accepted')
    expect(postLogoutState.loginCode).toContain('admin')
  })
})
