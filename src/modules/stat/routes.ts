/**
 * 统计报表与绩效入口模块路由（任务卡 T-0036）
 * 覆盖 /stat 家族 19 条子路由 + /stat 根重定向 + /achieve 根重定向 + /achieve/index，
 * 共 22 条核对表路由记录（docs/checklists/stat.md 第一节逐行一致）；其中
 * ConstructorLicenceCost / PerformanceOfContract 两条 PascalCase 路径按任务卡 §3
 * 第 19/20 行以记录级 alias 属性同时注册小写别名（同记录双路径）。
 *
 * 对照旧前端（基准 commit 76d3468，只读路径 D:/hf-project/oa/frontend/src/）：
 * - src/router/stat/index.js:26-38（/stat 根：name 'stat'、redirect '/stat/index'）
 * - src/router/achieve/index.js:3-13（/achieve 根：name 'achieve'、redirect '/achieve/index'）
 * - 路由 name/label 原样承接：statindex 全小写、statprojectSealUse 小驼峰、
 *   Administrative / ConstructorLicenceCost / PerformanceOfContract 大驼峰（旧命名不统一，
 *   保持原样不纠正）；旧 meta.label 在新仓以 meta.title 承接。
 *
 * 【小写别名实现方式说明（实测依据见 tests/unit/modules/stat/statRoutes.spec.ts）】
 * createRouter 已配置 sensitive:false（src/app/router.ts，大小写不敏感匹配）。实测：
 * 若为小写形态另建「独立记录」或「redirect 记录」，同分记录以先注册者胜出，后注册的
 * 小写记录会被先注册的 PascalCase 记录永久遮蔽、不可达。故采用 vue-router 记录级
 * alias 属性：同一记录挂双路径，两种拼写均可解析到同一路由（URL 原样保留、不改写），
 * 且不产生任何不可达的死记录。
 *
 * 免授权白名单：22 条路由对旧 Constant.js:44-51 的 46 条 ignoreAuthPage 白名单零命中
 * （核对表 5.9 实测），故本模块一律不标 skipMenuAuth。
 */

import type { RouteRecordRaw } from 'vue-router'

export const statRoutes: RouteRecordRaw[] = [
  {
    // 旧 router/stat/index.js:26-38：根 name 'stat'、redirect '/stat/index'、label「统计分析」
    path: '/stat',
    name: 'stat',
    redirect: '/stat/index',
    meta: { title: '统计分析' },
    children: [
      {
        // 旧 :39-46，name 'statindex'，入口卡片页（单卡片「公章使用统计」）
        path: 'index',
        name: 'statindex',
        component: () => import('@/modules/stat/views/StatIndexView.vue'),
        meta: { title: '统计' }
      },
      {
        // 旧 :47-52，name 'statprojectSealUse'（注意旧 name 中 project 为小写 p）
        path: 'projectsealuse',
        name: 'statprojectSealUse',
        component: () => import('@/modules/stat/views/StatProjectSealUseView.vue'),
        meta: { title: '项目章使用统计' }
      },
      {
        // 旧 :53-59，name 'statsealUse'
        path: 'sealuse',
        name: 'statsealUse',
        component: () => import('@/modules/stat/views/StatSealUseView.vue'),
        meta: { title: '公章使用统计' }
      },
      {
        // 旧 :60-66，name 'statAttenAllege'
        path: 'attenallege',
        name: 'statAttenAllege',
        component: () => import('@/modules/stat/views/StatAttenAllegeView.vue'),
        meta: { title: '考勤异常统计' }
      },
      {
        // 旧 :67-73，name 'statHoliday'
        path: 'holiday',
        name: 'statHoliday',
        component: () => import('@/modules/stat/views/StatHolidayView.vue'),
        meta: { title: '休假统计' }
      },
      {
        // 旧 :74-81，name 'statOvertime'
        path: 'overtime',
        name: 'statOvertime',
        component: () => import('@/modules/stat/views/StatOvertimeView.vue'),
        meta: { title: '加班统计' }
      },
      {
        // 旧 :82-89，name 'statOut'
        path: 'out',
        name: 'statOut',
        component: () => import('@/modules/stat/views/StatOutView.vue'),
        meta: { title: '外出统计' }
      },
      {
        // 旧 :90-97，name 'statBid'
        path: 'bid',
        name: 'statBid',
        component: () => import('@/modules/stat/views/StatBidView.vue'),
        meta: { title: '投标项目统计' }
      },
      {
        // 旧 :98-103，name 'statBidResult'
        path: 'bidresult',
        name: 'statBidResult',
        component: () => import('@/modules/stat/views/StatBidResultView.vue'),
        meta: { title: '中标项目统计' }
      },
      {
        // 旧 :104-111，name 'statDepositPay'
        path: 'depositpay',
        name: 'statDepositPay',
        component: () => import('@/modules/stat/views/StatDepositPayView.vue'),
        meta: { title: '保证金支付统计' }
      },
      {
        // 旧 :112-118，name 'statDepositBack'
        path: 'depositback',
        name: 'statDepositBack',
        component: () => import('@/modules/stat/views/StatDepositBackView.vue'),
        meta: { title: '保证金返还统计' }
      },
      {
        // 旧 :119-125，name 'statLicenceBack'
        path: 'licenceback',
        name: 'statLicenceBack',
        component: () => import('@/modules/stat/views/StatLicenceBackView.vue'),
        meta: { title: '证照返还统计' }
      },
      {
        // 旧 :126-132，name 'statTrip'
        path: 'trip',
        name: 'statTrip',
        component: () => import('@/modules/stat/views/StatTripView.vue'),
        meta: { title: '出差统计' }
      },
      {
        // 旧 :133-139，name 'statBidPay'
        path: 'bidpay',
        name: 'statBidPay',
        component: () => import('@/modules/stat/views/StatBidPayView.vue'),
        meta: { title: '工程款支付统计' }
      },
      {
        // 旧 :140-146，name 'statRollback'
        path: 'rollback',
        name: 'statRollback',
        component: () => import('@/modules/stat/views/StatProcessRollbackView.vue'),
        meta: { title: '流程回退统计' }
      },
      {
        // 旧 :147-153，name 'statTimeout'
        path: 'timeout',
        name: 'statTimeout',
        component: () => import('@/modules/stat/views/StatProcessTimeoutView.vue'),
        meta: { title: '流程超时统计' }
      },
      {
        // 旧 :154-161，name 'Administrative'（name 大写开头、path 小写）
        path: 'administrative',
        name: 'Administrative',
        component: () => import('@/modules/stat/views/StatAdministrativeView.vue'),
        meta: { title: '入退宿统计' }
      },
      {
        // 旧 :162-169，path/name 均为大写驼峰（stat 路由表中仅有的两条非全小写 path 之一）
        path: 'ConstructorLicenceCost',
        // 小写别名（任务卡 §3 第 19 行授权）：同记录双路径，理由见文件头说明
        alias: 'constructorLicenceCost',
        name: 'ConstructorLicenceCost',
        component: () => import('@/modules/stat/views/StatConstructorLicenceCostView.vue'),
        meta: { title: '建造师证照费用统计' }
      },
      {
        // 旧 :170-177，path/name 均为大写驼峰
        path: 'PerformanceOfContract',
        // 小写别名（任务卡 §3 第 20 行授权）：同记录双路径，理由见文件头说明
        alias: 'performanceOfContract',
        name: 'PerformanceOfContract',
        component: () => import('@/modules/stat/views/StatPerformanceOfContractView.vue'),
        meta: { title: '履约出场费用统计' }
      }
    ]
  },
  {
    // 旧 router/achieve/index.js:3-13：根 name 'achieve'、redirect '/achieve/index'、label「绩效管理」
    path: '/achieve',
    name: 'achieve',
    redirect: '/achieve/index',
    meta: { title: '绩效管理' },
    children: [
      {
        // 旧 :14-21，name 'achieveindex'，18 行静态占位页（保留占位并提供 /performance 快捷入口）
        path: 'index',
        name: 'achieveindex',
        component: () => import('@/modules/stat/views/AchieveIndexView.vue'),
        meta: { title: '绩效' }
      }
    ]
  }
]

export default statRoutes
