/**
 * 进销存物资与材料库管理模块路由（任务卡 T-0027）
 * 本卡共 13 条路由（/drp 根重定向 + 7 条业务页 + /material 根重定向 + 4 条业务页），
 * 统一在此导出，由 src/app/router.ts 在 AppShell 子路由下展开注册。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/router/drp/index.js:9-77（/drp 下 7 条子路由，根路径无 redirect）
 * - src/router/material/index.js:5-50（/material 下 4 条子路由，redirect 被注释）
 *
 * LI-102 修复①：旧 /drp 与 /material 根路由仅配置 router-view 容器、未设 redirect，
 * 直接访问根路径渲染空白外壳。新仓分别补齐 redirect:
 * - /drp     -> /drp/goodsTypeSettings（物资类别设置）
 * - /material -> /material/catalog（材料字典）
 */

import type { RouteRecordRaw } from 'vue-router'

export const drpMaterialRoutes: RouteRecordRaw[] = [
  {
    // /drp 父路由：重定向至物资类别设置（LI-102 修复①）
    path: '/drp',
    name: 'DrpRoot',
    redirect: '/drp/goodsTypeSettings',
    meta: { title: '进销存管理' },
    children: [
      {
        path: 'goodsTypeSettings',
        name: 'DrpGoodsTypeSettings',
        component: () => import('@/modules/drp-material/views/GoodsTypeSettingsView.vue'),
        meta: { title: '物资类别设置' }
      },
      {
        path: 'goodsEdit',
        name: 'DrpGoodsEdit',
        component: () => import('@/modules/drp-material/views/GoodsEditView.vue'),
        meta: { title: '物资新增与编辑' }
      },
      {
        path: 'goodMaintain',
        name: 'DrpGoodsMaintain',
        component: () => import('@/modules/drp-material/views/GoodsMaintainView.vue'),
        meta: { title: '物资盘点与维护' }
      },
      {
        path: 'goodsSearch',
        name: 'DrpGoodsSearch',
        component: () => import('@/modules/drp-material/views/GoodsSearchView.vue'),
        meta: { title: '物资盘点及查询' }
      },
      {
        path: 'goodsbaseadd',
        name: 'DrpGoodsBaseAdd',
        component: () => import('@/modules/drp-material/views/GoodsBaseAddView.vue'),
        meta: { title: '物资入库' }
      },
      {
        path: 'storeRecord',
        name: 'DrpStoreRecord',
        component: () => import('@/modules/drp-material/views/StoreRecordView.vue'),
        meta: { title: '物资出入库记录' }
      },
      {
        path: 'outStore',
        name: 'DrpGoodsOutStore',
        component: () => import('@/modules/drp-material/views/GoodsOutStoreView.vue'),
        meta: { title: '物资出库' }
      }
    ]
  },
  {
    // /material 父路由：重定向至材料字典（LI-102 修复①）
    path: '/material',
    name: 'MaterialRoot',
    redirect: '/material/catalog',
    meta: { title: '材料库' },
    children: [
      {
        path: 'catalog',
        name: 'MaterialCatalog',
        component: () => import('@/modules/drp-material/views/MaterialCatalogView.vue'),
        meta: { title: '材料字典' }
      },
      {
        path: 'category',
        name: 'MaterialCategory',
        component: () => import('@/modules/drp-material/views/MaterialCategoryView.vue'),
        meta: { title: '材料类别' }
      },
      {
        path: 'suppliers',
        name: 'MaterialSuppliers',
        component: () => import('@/modules/drp-material/views/MaterialSuppliersView.vue'),
        meta: { title: '供应商目录' }
      },
      {
        path: 'decompose',
        name: 'MaterialDecompose',
        component: () => import('@/modules/drp-material/views/MaterialDecomposeView.vue'),
        meta: { title: '材料分解表' }
      }
    ]
  }
]

export default drpMaterialRoutes
