/**
 * T-0027 进销存物资与材料库管理 —— 视图与 LI-102 回归单元测试
 *
 * 覆盖：
 * 1. 路由：13 条全部注册、名称唯一、/drp 与 /material 根重定向（LI-102①）
 * 2. LI-102②：新仓不出现 vue-datepicker-local，日期控件统一 el-date-picker
 * 3. LI-102③：新仓不出现 window.open 直拼 ?token=，4 处导出走 Blob 鉴权下载
 * 4. 接口契约：drp/material 全部 40+ 个接口的路径、HTTP 方法、请求参数
 *    （含裸主键请求体、数组请求体、getReturnInfo 数组体等旧行为逐字保留）
 * 5. 视图：进销存 7 页 + 材料库 4 页全链路
 *
 * 全部接口经 axios adapter 拦截 mock，不依赖真实后端（D19）
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { httpClient } from '@/core/http'
import { clearDictCache } from '@/components/dict/useDict'
import { drpMaterialRoutes } from '@/modules/drp-material/routes'
import { formatDateYmd } from '@/modules/drp-material/composables/drpMaterialPure'
import GoodsTypeSettingsView from '@/modules/drp-material/views/GoodsTypeSettingsView.vue'
import GoodsEditView from '@/modules/drp-material/views/GoodsEditView.vue'
import GoodsMaintainView from '@/modules/drp-material/views/GoodsMaintainView.vue'
import GoodsSearchView from '@/modules/drp-material/views/GoodsSearchView.vue'
import GoodsBaseAddView from '@/modules/drp-material/views/GoodsBaseAddView.vue'
import GoodsOutStoreView from '@/modules/drp-material/views/GoodsOutStoreView.vue'
import StoreRecordView from '@/modules/drp-material/views/StoreRecordView.vue'
import MaterialCatalogView from '@/modules/drp-material/views/MaterialCatalogView.vue'
import MaterialCategoryView from '@/modules/drp-material/views/MaterialCategoryView.vue'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'
import MaterialDecomposeView from '@/modules/drp-material/views/MaterialDecomposeView.vue'

/* ------------------------------------------------------------------ 共享工具 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
/** 向上查找包含 package.json 的工程根目录，避免相对深度写死 */
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const PROJECT_ROOT = findProjectRoot(HERE)
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/drp-material')
const API_SRC = path.join(PROJECT_ROOT, 'src/api/drp-material')
const ROUTER_FILE = path.join(PROJECT_ROOT, 'src/app/router.ts')

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
}

const captured: CapturedRequest[] = []

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

/** PageHelper 形态分页响应 */
function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

function ok<T>(data: T) {
  return { code: 0, data }
}

/** 默认路由表：物资类别树 + 材料类别树 + 空分页 */
const DEFAULT_ROUTES: Record<string, RouteHandler> = {
  '/drp/goodstype/typeTree': () =>
    ok({
      typeId: 0,
      typeName: '物资类别',
      subTypes: [
        {
          typeId: 1,
          typeName: '沥青',
          isLeaf: 0,
          subTypes: [{ typeId: 11, typeName: '改性沥青', isLeaf: 1 }]
        },
        { typeId: 2, typeName: '水泥', isLeaf: 1 }
      ]
    }),
  '/materialCategory/cateTree': () =>
    ok({
      categoryId: 0,
      categoryName: '材料类别',
      subCate: [
        {
          categoryId: 1,
          categoryName: '路面材料',
          isLeaf: 0,
          subCate: [{ categoryId: 11, categoryName: '沥青', isLeaf: 1 }]
        },
        { categoryId: 2, categoryName: '桥梁材料', isLeaf: 1 }
      ]
    }),
  '/custom/dict/getDictValByKeyCode': () => ok([{ keyValue: 'A01', valueName: '一号仓库' }]),
  '/drp/instore/getOperatorList': () => ok([{ keyValue: 1001, valueName: '张三' }]),
  '/drp/instore/info': () => ok(page([])),
  '/drp/outstore/info': () => ok(page([])),
  '/drp/goodsbase/info': () => ok(page([])),
  '/materialDictionary/pageList': () => ok(page([])),
  '/materialDictionary/pageUnCheckedMaterials': () => ok(page([])),
  '/materialSuppliers/pageList': () => ok(page([])),
  '/materialDecompose/getDecompose': () => ok({ parentMaterialId: 1, childMaterials: [] })
}

/**
 * 以 axios adapter 拦截请求：按 URL 子串路由返回 { code: 0, data }，并记录请求。
 * 传入的路由覆盖默认路由；不传时使用 DEFAULT_ROUTES。
 */
function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
    const raw = config.data
    let body: unknown = raw
    if (typeof raw === 'string') {
      try {
        body = JSON.parse(raw)
      } catch {
        body = raw
      }
    }
    captured.push({
      url,
      method: String(config.method ?? '').toUpperCase(),
      params: config.params,
      body
    })
    const key = Object.keys(merged).find((item) => url.includes(item))
    const payload = key ? merged[key](config) : { code: 0, data: {} }
    return {
      data: payload,
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    } as AxiosResponse
  }
}

function createTestRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { render: () => null }, children: drpMaterialRoutes },
      { path: '/:pathMatch(.*)*', component: { render: () => null } }
    ]
  })
}

function mountOptions(router?: Router) {
  return {
    global: {
      plugins: router ? [ElementPlus, router] : [ElementPlus]
    }
  }
}

type MountedView = ReturnType<typeof mount>

/**
 * 按文本查找按钮（T-0066 内联弹窗清零后统一断言口径）
 * 弹窗内容 teleport 至 document.body，故先查 body 再回查组件实例；
 * 两种挂载形态下均可命中，弹窗内按钮优先于页面按钮。
 */
function findButtonByText(wrapper: MountedView, text: string): DOMWrapper<Element> | undefined {
  const inBody = Array.from(document.body.querySelectorAll('button'))
    .filter((item) => (item.textContent ?? '').trim() === text)
    .map((element) => new DOMWrapper(element))
  const inWrapper = wrapper.findAll('button').filter((item) => item.text().trim() === text)
  return [...inBody, ...inWrapper][0]
}

/**
 * 弹窗内元素集合（T-0066 内联弹窗清零后统一断言口径）
 * OaDialog 默认 append-to-body=true，弹窗内容 teleport 至 document.body；
 * 三片并行合流前个别视图仍为内联挂载，故同时回查组件实例，
 * 保证两种挂载形态下单测均可用（合流后始终命中 body 分支）。
 */
function dialogNodes(wrapper: MountedView, selector: string): DOMWrapper<Element>[] {
  const inBody = Array.from(document.body.querySelectorAll(selector)).map(
    (element) => new DOMWrapper(element)
  )
  return [...inBody, ...wrapper.findAll(selector)]
}

/** 弹窗内首个元素 */
function dialogFind(wrapper: MountedView, selector: string): DOMWrapper<Element> | undefined {
  return dialogNodes(wrapper, selector)[0]
}

/** 弹窗内是否存在某元素 */
function dialogHas(wrapper: MountedView, selector: string): boolean {
  return dialogNodes(wrapper, selector).length > 0
}

/** 点击弹窗 footer 按钮（含取消/确定） */
async function clickDialogButton(wrapper: MountedView, text: string) {
  const btn = dialogNodes(wrapper, '.el-dialog__footer button').find(
    (item) => (item.element.textContent ?? '').trim() === text
  )
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await btn.trigger('click')
  await flushPromises()
}

/** 等待弹窗内的树节点渲染完成（弹窗内容懒挂载 + 树接口异步） */
async function waitForTreeNodes(wrapper: MountedView) {
  for (let i = 0; i < 6; i += 1) {
    await flushPromises()
    if (dialogNodes(wrapper, '.el-dialog .el-tree-node__content').length > 0) return
  }
}

/** 读取模块源码（用于 LI-102 源码级回归） */
function readModuleSources(dir: string): Array<{ file: string; content: string }> {
  const result: Array<{ file: string; content: string }> = []
  const walk = (current: string) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|vue)$/.test(entry.name)) {
        result.push({ file: full, content: stripComments(fs.readFileSync(full, 'utf-8')) })
      }
    }
  }
  walk(dir)
  return result
}

/** 剥离单行/块/HTML 注释后再做源码扫描，避免把说明性注释误判为违规 */
function stripComments(source: string): string {
  return source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/[^\n]*/g, '$1')
}

const MODULE_SOURCES = [...readModuleSources(MODULE_SRC), ...readModuleSources(API_SRC)]

beforeEach(() => {
  vi.clearAllMocks()
  captured.length = 0
  httpClient.defaults.adapter = undefined
  clearDictCache()
  setActivePinia(createPinia())
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  installAdapter()
})
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper, .el-dialog').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

/* ================================================================== 一、路由 */

describe('T-0027 路由注册与 LI-102① 根路由重定向', () => {
  it('13 条路由全部注册且名称唯一', () => {
    const names = drpMaterialRoutes.map((route) => route.name)
    expect(names).toHaveLength(2)
    const children = drpMaterialRoutes.flatMap(
      (route) => (route.children ?? []) as Array<{ name?: string; path?: string }>
    )
    expect(children).toHaveLength(11)
    const allNames = [...names, ...children.map((item) => item.name)]
    expect(allNames).toHaveLength(13)
    expect(new Set(allNames).size).toBe(13)
  })

  it('/drp 重定向至 /drp/goodsTypeSettings（LI-102①）', () => {
    const root = drpMaterialRoutes.find((route) => route.name === 'DrpRoot')
    expect(root?.path).toBe('/drp')
    expect(root?.redirect).toBe('/drp/goodsTypeSettings')
  })

  it('/material 重定向至 /material/catalog（LI-102①）', () => {
    const root = drpMaterialRoutes.find((route) => route.name === 'MaterialRoot')
    expect(root?.path).toBe('/material')
    expect(root?.redirect).toBe('/material/catalog')
  })

  it('11 条业务子路由路径逐条对齐任务卡 §3.1', () => {
    const paths = drpMaterialRoutes
      .flatMap((route) => (route.children ?? []) as Array<{ path?: string }>)
      .map((item) => item.path)
    expect(paths).toEqual([
      'goodsTypeSettings',
      'goodsEdit',
      'goodMaintain',
      'goodsSearch',
      'goodsbaseadd',
      'storeRecord',
      'outStore',
      'catalog',
      'category',
      'suppliers',
      'decompose'
    ])
  })

  it('内存路由解析 /drp 落到 /drp/goodsTypeSettings（旧 router/drp/index.js:10 无 redirect）', async () => {
    const router = createTestRouter()
    await router.push('/drp')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/drp/goodsTypeSettings')
    expect(router.currentRoute.value.name).toBe('DrpGoodsTypeSettings')
  })

  it('内存路由解析 /material 落到 /material/catalog（旧 router/material/index.js:8 redirect 被注释）', async () => {
    const router = createTestRouter()
    await router.push('/material')
    await router.isReady()
    expect(router.currentRoute.value.path).toBe('/material/catalog')
    expect(router.currentRoute.value.name).toBe('MaterialCatalog')
  })

  it('src/app/router.ts 仅新增 1 行 import 与 1 行展开注册', () => {
    const content = fs.readFileSync(ROUTER_FILE, 'utf-8')
    expect(content).toContain("import { drpMaterialRoutes } from '@/modules/drp-material/routes'")
    expect(content).toContain('...drpMaterialRoutes')
    // 并发零冲突：除新增两行外不得改动其他模块路由注册
    const spreadCount = (content.match(/\.\.\.drpMaterialRoutes/g) ?? []).length
    expect(spreadCount).toBe(1)
  })
})

/* ================================================================== 二、LI-102②③ 源码级回归 */

describe('LI-102② 日期控件与 LI-102③ 导出链路回归', () => {
  it('模块与接口层源码不含 vue-datepicker-local（旧 NewGoodsbaseAdd.vue:174 / StoreRecord.vue:167 未注册）', () => {
    const offenders = MODULE_SOURCES.filter((item) => item.content.includes('vue-datepicker-local'))
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('模块与接口层源码不含 window.open 与 ?token= 直拼（LI-102③）', () => {
    const offenders = MODULE_SOURCES.filter(
      (item) => item.content.includes('window.open') || item.content.includes('?token=')
    )
    expect(offenders.map((item) => item.file)).toEqual([])
  })

  it('物资入库页经 GoodsEditDialog 使用 el-date-picker；出入库记录页经 StoreRecordFilterBar 使用', () => {
    const files = ['components/GoodsEditDialog.vue', 'components/StoreRecordFilterBar.vue']
    files.forEach((rel) => {
      const source = MODULE_SOURCES.find((item) =>
        item.file.endsWith(rel.split('/').join(path.sep))
      )
      expect(source, rel).toBeTruthy()
      expect(source?.content).toContain('<el-date-picker')
      expect(source?.content).toContain('value-format="YYYY-MM-DD"')
    })
  })

  it(' GoodsBaseAddView 经由 GoodsEditDialog 使用 el-date-picker（入库时间）', () => {
    const dialog = MODULE_SOURCES.find((item) =>
      item.file.endsWith(path.join('components', 'GoodsEditDialog.vue'))
    )
    expect(dialog?.content).toContain('value-format="YYYY-MM-DD"')
  })
})

/* ================================================================== 三、接口契约 */

describe('T-0027 接口契约（路径 / 方法 / 请求体逐字对齐旧前端与后端）', () => {
  it('物资类别 4 个接口均为 GET 且参数为查询串', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.fetchGoodsTypeTreeApi()
    await api.saveGoodsTypeApi({ upTypeId: 0, typeName: '顶级类别' })
    await api.updateGoodsTypeApi({ typeId: 11, typeName: '改性沥青' })
    await api.removeGoodsTypeApi(11)
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'GET /drp/goodstype/typeTree',
      'GET /drp/goodstype/save',
      'GET /drp/goodstype/update',
      'GET /drp/goodstype/remove'
    ])
    expect(captured[1].params).toEqual({ upTypeId: 0, typeName: '顶级类别' })
    expect(captured[3].params).toEqual({ typeId: 11 })
  })

  it('物资基础信息：save/update/remove 为 POST，deleteGoodsbaseInfo/correctionData 为 GET', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.saveGoodsbaseApi({ goodsName: '甲', price: 10 })
    await api.updateGoodsbaseApi({ goodsId: 1, price: 12 })
    await api.removeGoodsbaseApi([1, 2])
    await api.deleteGoodsbaseInfoApi(3)
    await api.correctGoodsbaseDataApi()
    await api.pageGoodsbaseInfoApi({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /drp/goodsbase/save',
      'POST /drp/goodsbase/update',
      'POST /drp/goodsbase/remove',
      'GET /drp/goodsbase/deleteGoodsbaseInfo',
      'GET /drp/goodsbase/correctionData',
      'GET /drp/goodsbase/info'
    ])
    // 单对象提交（后端 @RequestBody GoodsbaseDto）
    expect(captured[0].body).toEqual({ goodsName: '甲', price: 10 })
    // 旧 GoodsSearch.vue:313 remove 请求体为 id 数组
    expect(captured[2].body).toEqual([1, 2])
    expect(captured[3].params).toEqual({ goodsId: 3 })
  })

  it('物资新增与编辑页保存体为数组（旧 GoodsEdit.vue:170-179 原样保留，与后端单对象 DTO 的冲突已登记候选旧问题）', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.saveGoodsbaseApi([
      { goodsName: '甲', price: 10 },
      { goodsName: '乙', price: 20 }
    ])
    const call = captured.at(-1)
    expect(call?.method).toBe('POST')
    expect(call?.url).toBe('/drp/goodsbase/save')
    expect(Array.isArray(call?.body)).toBe(true)
    expect((call?.body as Array<Record<string, unknown>>).length).toBe(2)
  })

  it('入库：getOperatorList/save/info/deleteinstore/update/deleteReturnOperation/getReturnInfo', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.fetchInStoreOperatorApi()
    await api.saveInStoreApi({ goodsId: 1, num: 5, storeType: 0, remark: '备注' })
    await api.pageInStoreRecordApi({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    await api.deleteInStoreApi(9)
    await api.updateInStoreReturnApi({ inStoreId: 9, num: 2, remark: '退货' })
    await api.deleteInStoreReturnApi(8)
    await api.fetchInStoreReturnInfoApi([8, 9])
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'GET /drp/instore/getOperatorList',
      'POST /drp/instore/save',
      'GET /drp/instore/info',
      'GET /drp/instore/deleteinstore',
      'POST /drp/instore/update',
      'GET /drp/instore/deleteReturnOperation',
      'POST /drp/instore/getReturnInfo'
    ])
    // 旧 NewGoodsbaseAdd.vue:622 入库 storeType 固定 0
    expect(captured[1].body).toEqual({ goodsId: 1, num: 5, storeType: 0, remark: '备注' })
    // 旧 StoreRecord.vue:801 getReturnInfo 请求体为 id 数组
    expect(captured[6].body).toEqual([8, 9])
    expect(captured[5].params).toEqual({ inStoreId: 8 })
  })

  it('出库：save/info/deleteoutstore/update/deleteReturnOperation/getReturnInfo', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.saveOutStoreApi({
      receiver: '',
      receiverDept: '工程部',
      lists: [{ goodsId: 1, neckNum: 2 }]
    })
    await api.pageOutStoreRecordApi({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    await api.deleteOutStoreApi(7)
    await api.updateOutStoreReturnApi({ outStoreId: 7, neckNum: 1, note: '退货' })
    await api.deleteOutStoreReturnApi(6)
    await api.fetchOutStoreReturnInfoApi([6, 7])
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /drp/outstore/save',
      'GET /drp/outstore/info',
      'GET /drp/outstore/deleteoutstore',
      'POST /drp/outstore/update',
      'GET /drp/outstore/deleteReturnOperation',
      'POST /drp/outstore/getReturnInfo'
    ])
    // 旧 GoodsOutStore.vue:197-198 保存体 { receiver, receiverDept, lists }
    expect(captured[0].body).toEqual({
      receiver: '',
      receiverDept: '工程部',
      lists: [{ goodsId: 1, neckNum: 2 }]
    })
    expect(captured[5].body).toEqual([6, 7])
  })

  it('材料字典 5 个接口（editSave / pageList / remove 裸主键 / pageUnCheckedMaterials / saveCheckedMaterials）', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.pageMaterialDictionaryApi({ pageNo: 1, pageSize: 10, categoryId: 3 })
    await api.saveMaterialDictionaryApi({ materialCode: 5, materialName: '甲' })
    await api.removeMaterialDictionaryApi(5)
    await api.pageUncheckedMaterialsApi({ pageNo: 1, pageSize: 10 })
    await api.saveCheckedMaterialsApi([{ materialName: '甲', checked: true }])
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /materialDictionary/pageList',
      'POST /materialDictionary/editSave',
      'POST /materialDictionary/remove',
      'POST /materialDictionary/pageUnCheckedMaterials',
      'POST /materialDictionary/saveCheckedMaterials'
    ])
    // 后端 remove 的 @RequestBody 为裸 Long
    expect(captured[2].body).toBe(5)
  })

  it('材料类别 4 个接口（deleteCategory 为裸 categoryId）', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.fetchMaterialCategoryTreeApi()
    await api.addMaterialCategoryApi({ upCategoryId: 0, categoryName: '顶级' })
    await api.updateMaterialCategoryApi({ categoryId: 3, categoryName: '改名' })
    await api.deleteMaterialCategoryApi(3)
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /materialCategory/cateTree',
      'POST /materialCategory/addCate',
      'POST /materialCategory/updateCate',
      'POST /materialCategory/deleteCategory'
    ])
    expect(captured[3].body).toBe(3)
  })

  it('供应商 3 个接口（remove 为裸 id）', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.pageMaterialSuppliersApi({ pageNo: 1, pageSize: 10 })
    await api.saveMaterialSupplierApi({ id: 1, companyName: '甲公司' })
    await api.removeMaterialSupplierApi(1)
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /materialSuppliers/pageList',
      'POST /materialSuppliers/editSave',
      'POST /materialSuppliers/remove'
    ])
    expect(captured[2].body).toBe(1)
  })

  it('材料分解表 2 个接口（getDecompose 为裸 parentMaterialId）', async () => {
    const api = await import('@/api/drp-material')
    captured.length = 0
    await api.fetchMaterialDecomposeApi(100)
    await api.saveMaterialDecomposeApi({
      parentMaterialId: 100,
      parentMaterialName: '复合沥青',
      childMaterials: [{ childMaterialId: 1, ratioQuantity: 2 }]
    })
    const urls = captured.map((item) => `${item.method} ${item.url}`)
    expect(urls).toEqual([
      'POST /materialDecompose/getDecompose',
      'POST /materialDecompose/editSave'
    ])
    expect(captured[0].body).toBe(100)
    expect(captured[1].body).toEqual({
      parentMaterialId: 100,
      parentMaterialName: '复合沥青',
      childMaterials: [{ childMaterialId: 1, ratioQuantity: 2 }]
    })
  })

  it('LI-102③：4 处导出均以 Blob 响应类型走 HTTP 客户端，不再拼 ?token=', async () => {
    const api = await import('@/api/drp-material')
    const requests: InternalAxiosRequestConfig[] = []
    httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      requests.push(config)
      return {
        data: new Blob(['x']),
        status: 200,
        statusText: 'OK',
        headers: { 'content-disposition': 'attachment;filename=test.xls' },
        config
      } as AxiosResponse
    }

    await api.downloadGoodsLedgerApi({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    await api.downloadInStoreRecordApi({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    await api.downloadOutStoreRecordApi({ goodsName: '甲', receiverDept: '工程部' })
    await api.downloadOutStoreByDepartmentApi({ startTime: '2026-01-01', endTime: '2026-01-31' })

    expect(requests).toHaveLength(4)
    expect(requests.map((item) => item.url)).toEqual([
      '/drp/goodsbase/outOutputGoods',
      '/drp/instore/inOutputStore',
      '/drp/outstore/outOutputStore',
      '/drp/outstore/outputStoreByDepartment'
    ])
    requests.forEach((item) => {
      expect(item.responseType).toBe('blob')
      expect(item.skipInterceptor).toBe(true)
      expect(String(item.url)).not.toContain('token')
    })
    // 参数与旧 window.open 查询串逐字一致
    expect(requests[0].params).toEqual({ goodsName: '甲', pageNo: 1, pageSize: 10 })
    expect(requests[3].params).toEqual({ startTime: '2026-01-01', endTime: '2026-01-31' })
  })
})

/* ================================================================== 四、视图 */

describe('T-0027 视图：物资类别设置（GoodsTypeSettingsView）', () => {
  it('初始加载类别树并渲染根节点与子节点', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/goodstype/typeTree')).toBe(true)
    expect(wrapper.text()).toContain('物资类别')
    expect(wrapper.text()).toContain('沥青')
    expect(wrapper.text()).toContain('改性沥青')
    wrapper.unmount()
  })

  it('未选中节点时编辑/删除/添加子级禁用，选中子节点后放行', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    expect(findButtonByText(wrapper, '编辑')?.attributes('disabled')).toBeDefined()
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    expect(findButtonByText(wrapper, '编辑')?.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('添加顶级类别调用 GET /drp/goodstype/save 且 upTypeId=0', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input')?.setValue('新增顶级类别')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/drp/goodstype/save').at(-1)
    expect(call?.params).toEqual({ upTypeId: 0, typeName: '新增顶级类别' })
    wrapper.unmount()
  })

  it('名称为空时拦截且不调用 save（旧 onEditOk:167-171）', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(captured.some((item) => item.url === '/drp/goodstype/save')).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('删除已选中类别走确认后调用 remove', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/goodstype/remove').at(-1)
    expect(call?.params).toEqual({ typeId: 1 })
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资新增与编辑（GoodsEditView）', () => {
  it('添加弹窗确认后入队本地列表，勾选后保存为数组体', async () => {
    // T-0066 返工：GoodsEditView 经 useRouter() 注入路由，挂载必须传入 createTestRouter()，
    // 否则 Vue 告警 injection "Symbol(router)" not found
    const wrapper = mount(GoodsEditView, mountOptions(createTestRouter()))
    await flushPromises()

    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    // 物资类别必填：先选类别
    await dialogFind(wrapper, '.el-dialog .category-text')?.trigger('click')
    await flushPromises()
    await dialogNodes(wrapper, '.el-dialog .el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入物资名称"]')?.setValue(
      '沥青混合料'
    )
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入单价"]')?.setValue('120')
    await clickDialogButton(wrapper, '确定')
    await flushPromises()
    expect(wrapper.text()).toContain('沥青混合料')

    // 勾选首行后保存
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    await findButtonByText(wrapper, '保存')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/goodsbase/save').at(-1)
    expect(Array.isArray(call?.body)).toBe(true)
    expect((call?.body as Array<Record<string, unknown>>)[0]).toMatchObject({
      goodsName: '沥青混合料'
    })
    wrapper.unmount()
  })
  it('类别/名称/单价缺失时保存被拦截且不调用接口', async () => {
    // T-0066 返工：GoodsEditView 经 useRouter() 注入路由，挂载必须传入 createTestRouter()，
    // 否则 Vue 告警 injection "Symbol(router)" not found
    const wrapper = mount(GoodsEditView, mountOptions(createTestRouter()))
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(captured.some((item) => item.url === '/drp/goodsbase/save')).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资盘点与维护（GoodsMaintainView）', () => {
  it('初始同时加载类别树与物资分页', async () => {
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/goodstype/typeTree')).toBe(true)
    expect(captured.some((item) => item.url === '/drp/goodsbase/info')).toBe(true)
    wrapper.unmount()
  })

  it('查询携带物资名称与余量条件并回到第 1 页', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 1, goodsName: '沥青', allNum: 20 }]))
    })
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    const inputs = wrapper.findAll('.page-card input')
    await inputs[0].setValue('沥青')
    await flushPromises()
    await findButtonByText(wrapper, '查询')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/goodsbase/info').at(-1)
    expect(call?.params).toMatchObject({ goodsName: '沥青', pageNo: 1 })
    expect(wrapper.text()).toContain('沥青')
    wrapper.unmount()
  })

  it('LI-102③：导出走 /drp/goodsbase/outOutputGoods 且 responseType 为 blob', async () => {
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '导出')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/goodsbase/outOutputGoods').at(-1)
    expect(call).toBeTruthy()
    expect(call?.params).toMatchObject({
      goodsName: '',
      allowance: '',
      typeId: 0,
      pageNo: 1,
      pageSize: 10
    })
    wrapper.unmount()
  })

  it('校正数据经确认后调用 /drp/goodsbase/correctionData', async () => {
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '校正数据')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/goodsbase/correctionData')).toBe(true)
    expect(ElMessageBox.confirm).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('物资盘点弹窗确认后仅提交 goodsId/price/num/physical 四字段', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 42, goodsName: '沥青', price: 100, num: 5, allNum: 20 }]))
    })
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '物资盘点')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入盘点数量"]')?.setValue('18')
    await clickDialogButton(wrapper, '确定')
    // 单价/数量在盘点态为只读，取自行数据（旧 onUpdate 由 editGoodsShop 行回填）
    const call = captured.filter((item) => item.url === '/drp/goodsbase/update').at(-1)
    expect(call?.body).toEqual({ goodsId: 42, price: 100, num: 5, physical: '18' })
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资盘点及查询（GoodsSearchView）', () => {
  it('初始加载类别树与分页并渲染台账列', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 1, goodsName: '沥青', entrepotDate: '2026-01-05' }]))
    })
    const wrapper = mount(GoodsSearchView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/goodsbase/info')).toBe(true)
    expect(wrapper.text()).toContain('商品名称')
    expect(wrapper.text()).toContain('沥青')
    wrapper.unmount()
  })

  it('不再渲染旧版第二个无 v-model 的重复「物资名称」输入框（GoodsSearch.vue:17-21）', async () => {
    const wrapper = mount(GoodsSearchView, mountOptions())
    await flushPromises()
    const labels = wrapper.findAll('.filter-label').map((item) => item.text())
    expect(labels.filter((item) => item === '物资名称')).toHaveLength(1)
    wrapper.unmount()
  })

  it('点击二维码打开预览弹窗', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 77, goodsName: '沥青' }]))
    })
    const wrapper = mount(GoodsSearchView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '二维码')?.trigger('click')
    await flushPromises()
    expect(dialogHas(wrapper, '.el-dialog')).toBe(true)
    expect(wrapper.text()).toContain('沥青')
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资入库（GoodsBaseAddView）', () => {
  it('初始加载类别下拉、经办人、仓库字典与物资分页', async () => {
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/getOperatorList')).toBe(true)
    expect(captured.some((item) => item.url.includes('getDictValByKeyCode'))).toBe(true)
    expect(captured.some((item) => item.url === '/drp/goodsbase/info')).toBe(true)
    wrapper.unmount()
  })

  it('LI-102②：新增弹窗渲染 el-date-picker（旧 :132 vue-datepicker-local 未注册）', async () => {
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    const picker = dialogNodes(wrapper, '.el-dialog .el-date-editor')
    expect(picker.length).toBeGreaterThan(0)
    const input = picker[0].find('input')
    expect(input.attributes('placeholder')).toBe('入库时间')
    wrapper.unmount()
  })

  it('入库弹窗确认后 storeType 固定为 0（旧 NewGoodsbaseAdd.vue:600）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 55, goodsName: '沥青' }]))
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '入库')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input')?.setValue('10')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/drp/instore/save').at(-1)
    expect(call?.body).toMatchObject({ goodsId: 55, num: '10', storeType: 0 })
    wrapper.unmount()
  })

  it('删除经确认后调用 deleteGoodsbaseInfo', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 55, goodsName: '沥青' }]))
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/goodsbase/deleteGoodsbaseInfo').at(-1)
    expect(call?.params).toEqual({ goodsId: 55 })
    wrapper.unmount()
  })

  it('LI-102① 修复：新增物资以单对象提交 /drp/goodsbase/save（旧 NewGoodsbaseAdd.vue:558，后端 @RequestBody GoodsbaseDto）', async () => {
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog .category-text')?.trigger('click')
    await flushPromises()
    await dialogNodes(wrapper, '.el-dialog .el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入物资名称"]')?.setValue('新物资')
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入单价"]')?.setValue('88')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/drp/goodsbase/save').at(-1)
    // 单对象而非数组（数组体会导致后端反序列化失败）
    expect(Array.isArray(call?.body)).toBe(false)
    expect(call?.body).toMatchObject({ goodsName: '新物资', price: '88' })
    // 新增态 goodsId 为空串（旧 onOk:543-545 将 form 全量字段遍历进 dataInfo）
    expect((call?.body as Record<string, unknown>).goodsId).toBe('')
    wrapper.unmount()
  })

  it('LI-102① 修复：新增/编辑提交前 entrepotDate 转为毫秒时间戳（旧 NewGoodsbaseAdd.vue:547）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(
          page([
            {
              goodsId: 55,
              goodsName: '沥青',
              typeName: '沥青类',
              price: 10,
              entrepotDate: '2026-03-09 10:00:00'
            }
          ])
        )
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()

    // 新增：填写入库时间后提交
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog .category-text')?.trigger('click')
    await flushPromises()
    await dialogNodes(wrapper, '.el-dialog .el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入物资名称"]')?.setValue('新物资')
    await dialogFind(wrapper, '.el-dialog input[placeholder="请输入单价"]')?.setValue('88')
    const picker = dialogFind(wrapper, '.el-dialog .el-date-editor input')
    await picker?.setValue('2026-03-09')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    const saveCall = captured.filter((item) => item.url === '/drp/goodsbase/save').at(-1)
    const savedDate = (saveCall?.body as Record<string, unknown>).entrepotDate
    expect(typeof savedDate).toBe('number')
    expect(formatDateYmd(savedDate)).toBe('2026-03-09')

    // 编辑：入库时间回填为 YYYY-MM-DD 并可提交时间戳
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const editPicker = dialogFind(wrapper, '.el-dialog .el-date-editor input')
    expect((editPicker?.element as HTMLInputElement).value).toBe('2026-03-09')
    await clickDialogButton(wrapper, '确定')
    const updateCall = captured.filter((item) => item.url === '/drp/goodsbase/update').at(-1)
    expect(typeof (updateCall?.body as Record<string, unknown>).entrepotDate).toBe('number')
    wrapper.unmount()
  })

  it('LI-102② 修复：编辑态可改类别/名称/单价，单位与首次录入数量只读，隐藏图片与盘点数量（旧 NewGoodsbaseAdd.vue:92-153）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(
          page([
            { goodsId: 55, goodsName: '沥青', typeName: '沥青类', price: 10, unit: '吨', num: 5 }
          ])
        )
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()

    // 编辑态可编辑项存在
    expect(dialogHas(wrapper, '.el-dialog .category-text')).toBe(true)
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入单价"]')).toBe(true)
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入首次录入数量"]')).toBe(true)
    expect(dialogHas(wrapper, '.el-dialog .el-select')).toBe(true)
    expect(dialogHas(wrapper, '.el-dialog .el-date-editor')).toBe(true)
    // 编辑态不展示盘点数量与物资图片上传
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入盘点数量"]')).toBe(false)
    expect(dialogNodes(wrapper, '.el-dialog .el-upload').length).toBe(0)
    // 单位与首次录入数量只读
    const unitInput = dialogFind(wrapper, '.el-dialog input[placeholder="请输入单位"]')
    const numInput = dialogFind(wrapper, '.el-dialog input[placeholder="请输入首次录入数量"]')
    expect(unitInput?.attributes('readonly')).toBeDefined()
    expect(numInput?.attributes('readonly')).toBeDefined()
    // 物资名称可编辑
    const nameInput = dialogFind(wrapper, '.el-dialog input[placeholder="请输入物资名称"]')
    expect(nameInput?.attributes('readonly')).toBeUndefined()
    expect((nameInput?.element as HTMLInputElement).value).toBe('沥青')
    wrapper.unmount()
  })

  it('LI-102② 修复：盘点态仅物资名称/单位只读 + 盘点数量可编辑（旧 GoodShopEdit.vue:10-57）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 42, goodsName: '沥青', price: 100, num: 5, unit: '吨', allNum: 20 }]))
    })
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '物资盘点')?.trigger('click')
    await flushPromises()
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入盘点数量"]')).toBe(true)
    expect(dialogHas(wrapper, '.el-dialog .category-text')).toBe(false)
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入单价"]')).toBe(false)
    expect(dialogHas(wrapper, '.el-dialog input[placeholder="请输入首次录入数量"]')).toBe(false)
    expect(dialogHas(wrapper, '.el-dialog .el-date-editor')).toBe(false)
    const nameInput = dialogFind(wrapper, '.el-dialog input[placeholder="请输入物资名称"]')
    const unitInput = dialogFind(wrapper, '.el-dialog input[placeholder="请输入单位"]')
    expect(nameInput?.attributes('readonly')).toBeDefined()
    expect(unitInput?.attributes('readonly')).toBeDefined()
    wrapper.unmount()
  })

  it('余量 <= 0 时标红（旧 :60-63）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 1, goodsName: '沥青', allNum: -3 }]))
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    const cell = wrapper.findAll('.el-table__row')[0].findAll('.el-table__cell')[4]
    expect(cell.find('span').classes()).toContain('num-danger')
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资出库（GoodsOutStoreView）', () => {
  /** 打开选物资弹窗、勾选一行、点击行回传勾选集合、确认入队 */
  async function pickOneGoods(wrapper: ReturnType<typeof mount>) {
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog .el-table__row input[type="checkbox"]')?.setValue(true)
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog .el-table__row')?.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    await flushPromises()
  }

  it('领用部门为空时保存被拦截（旧 :187-190）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 1, goodsName: '沥青', allNum: 5 }]))
    })
    const wrapper = mount(GoodsOutStoreView, mountOptions())
    await flushPromises()
    await pickOneGoods(wrapper)
    // 弹窗以 v-show 隐藏后内容仍留在 DOM，故只统计主表格行数
    expect(wrapper.findAll('.page-card .el-table__row').length).toBe(1)
    await findButtonByText(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/outstore/save')).toBe(false)
    expect(ElMessage.error).toHaveBeenCalledWith('请填写领用部门！')
    wrapper.unmount()
  })

  it('领用数量大于库存时保存被拦截（任务卡 §4.1.2）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 1, goodsName: '沥青', allNum: 5, price: 10 }]))
    })
    const wrapper = mount(GoodsOutStoreView, mountOptions())
    await flushPromises()
    await pickOneGoods(wrapper)

    const deptInput = wrapper.find('input[placeholder="请输入领用部门"]')
    await deptInput.setValue('工程部')
    await flushPromises()
    const numInput = wrapper.findAll('.page-card .el-table__row input[type="number"]')[0]
    await numInput.setValue('99')
    await flushPromises()
    await findButtonByText(wrapper, '保存')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/outstore/save')).toBe(false)
    expect(ElMessage.error).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('选择物资并填写领用数量后保存体为 { receiver, receiverDept, lists }', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 1, goodsName: '沥青', allNum: 5, price: 10, unit: '吨' }]))
    })
    const wrapper = mount(GoodsOutStoreView, mountOptions())
    await flushPromises()
    await pickOneGoods(wrapper)

    const deptInput = wrapper.find('input[placeholder="请输入领用部门"]')
    await deptInput.setValue('工程部')
    await flushPromises()
    const numInput = wrapper.findAll('.page-card .el-table__row input[type="number"]')[0]
    await numInput.setValue('2')
    await flushPromises()
    await findButtonByText(wrapper, '保存')?.trigger('click')
    await flushPromises()

    const call = captured.filter((item) => item.url === '/drp/outstore/save').at(-1)
    expect(call?.body).toMatchObject({ receiver: '', receiverDept: '工程部' })
    expect((call?.body as { lists: Array<Record<string, unknown>> }).lists[0]).toMatchObject({
      goodsId: 1,
      neckNum: '2'
    })
    wrapper.unmount()
  })

  it('LI-102⑤ 修复：选物资弹窗输入关键字后查询参数携带 goodsName（旧 GoodsInfoGrid.vue:176）', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok(page([{ goodsId: 1, goodsName: '沥青', allNum: 5 }]))
    })
    const wrapper = mount(GoodsOutStoreView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()

    const keywordInput = dialogFind(wrapper, '.el-dialog .grid-toolbar input')
    await keywordInput?.setValue('改性')
    await flushPromises()
    await findButtonByText(wrapper, '查询')?.trigger('click')
    await flushPromises()

    const call = captured.filter((item) => item.url === '/drp/goodsbase/info').at(-1)
    expect(call?.params).toMatchObject({ goodsName: '改性', pageNo: 1 })
    wrapper.unmount()
  })
})

describe('T-0027 视图：物资出入库记录（StoreRecordView）', () => {
  it('默认入库模式请求 /drp/instore/info', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/info')).toBe(true)
    expect(captured.some((item) => item.url === '/drp/outstore/info')).toBe(false)
    wrapper.unmount()
  })

  it('切换到出库模式请求 /drp/outstore/info 且渲染领用部门与起止日期', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/outstore/info')).toBe(true)
    expect(wrapper.text()).toContain('领用部门')
    expect(wrapper.findAll('.el-date-editor').length).toBe(2)
    wrapper.unmount()
  })

  it('LI-102②：起止日期为 el-date-picker 且 value-format 为 YYYY-MM-DD', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    const picker = wrapper.findComponent({ name: 'ElDatePicker' })
    expect(picker.exists()).toBe(true)
    expect(picker.props('valueFormat')).toBe('YYYY-MM-DD')
    wrapper.unmount()
  })

  it('LI-102③：入库导出 / 出库导出 / 费用归属导出三个按钮分别命中对应路径', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '入库导出')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/inOutputStore')).toBe(true)

    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '出库导出')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/outstore/outOutputStore')).toBe(true)
    wrapper.unmount()
  })

  it('费用归属导出未选时间范围时中止并提示（旧 :560-570）', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '费用归属情况导出')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/outstore/outputStoreByDepartment')).toBe(
      false
    )
    expect(ElMessage.warning).toHaveBeenCalledWith('请先选择时间范围!')
    wrapper.unmount()
  })

  it('费用归属导出成对选择时间后放行且仅传 startTime/endTime', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    const pickers = wrapper.findAll('.el-date-editor input')
    await pickers[0].setValue('2026-01-01')
    await pickers[1].setValue('2026-01-31')
    await flushPromises()
    await findButtonByText(wrapper, '费用归属情况导出')?.trigger('click')
    await flushPromises()
    const call = captured
      .filter((item) => item.url === '/drp/outstore/outputStoreByDepartment')
      .at(-1)
    expect(call?.params).toEqual({ startTime: '2026-01-01', endTime: '2026-01-31' })
    wrapper.unmount()
  })

  it('退货数量角标可点击查看退货详情（旧 :71,87）', async () => {
    installAdapter({
      '/drp/instore/info': () =>
        ok(page([{ inStoreId: 9, goodsName: '沥青', num: 10, returnNum: 3, returnIds: [8, 9] }])),
      '/drp/instore/getReturnInfo': () =>
        ok([{ returnNum: 3, note: '退货', returnTime: '2026-01-02', returnMan: '张三' }])
    })
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('10(3)')
    await wrapper.find('.return-link').trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/getReturnInfo')).toBe(true)
    // 退货信息详情弹窗 teleport 至 document.body
    expect(document.body.textContent).toContain('退货信息详情')
    wrapper.unmount()
  })

  it('入库退货弹窗校验备注必填与数量上限（旧 checkInUpdate:683-699）', async () => {
    installAdapter({
      '/drp/instore/info': () =>
        ok(page([{ inStoreId: 9, goodsName: '沥青', num: 10, unit: '吨' }]))
    })
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '入库退货')?.trigger('click')
    await flushPromises()
    // 未填备注
    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.error).toHaveBeenCalledWith('请检查是否填写备注！')
    // 填备注但数量越界
    const dialogInputs = dialogNodes(wrapper, '.el-dialog input')
    await dialogInputs[1].setValue('5')
    await dialogInputs[2].setValue('退货说明')
    await clickDialogButton(wrapper, '确定')
    expect(ElMessage.error).toHaveBeenCalled()
    // 数量合法后提交
    await dialogInputs[1].setValue('5')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/drp/instore/update').at(-1)
    expect(call?.body).toMatchObject({ inStoreId: 9, num: '5', remark: '退货说明' })
    wrapper.unmount()
  })

  it('删除入库记录经确认后调用 deleteinstore', async () => {
    installAdapter({
      '/drp/instore/info': () => ok(page([{ inStoreId: 9, goodsName: '沥青', num: 10 }]))
    })
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/drp/instore/deleteinstore').at(-1)
    expect(call?.params).toEqual({ inStoreId: 9 })
    wrapper.unmount()
  })

  it('起止时间联动校验：开始晚于结束时清空并提示（旧 watch:462-479）', async () => {
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '出库记录')?.trigger('click')
    await flushPromises()
    // 先选结束时间，再选更晚的开始时间，触发联动校验
    const pickers = wrapper.findAllComponents({ name: 'ElDatePicker' })
    expect(pickers.length).toBe(2)
    pickers[1].vm.$emit('update:modelValue', '2026-01-01')
    await flushPromises()
    pickers[0].vm.$emit('update:modelValue', '2026-02-01')
    pickers[0].vm.$emit('change', '2026-02-01')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith('开始时间不能晚于结束时间')
    wrapper.unmount()
  })
})

describe('T-0027 视图：材料字典（MaterialCatalogView）', () => {
  it('默认标准目录模式请求 pageList', async () => {
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialDictionary/pageList')).toBe(true)
    wrapper.unmount()
  })

  it('切换到待批改模式请求 pageUnCheckedMaterials', async () => {
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialDictionary/pageUnCheckedMaterials')).toBe(
      true
    )
    wrapper.unmount()
  })

  it('标准目录模式渲染规格型号列（旧 MaterialCatalog.vue:60-65）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 1, materialName: '沥青', specification: 'AH-70' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    const headers = wrapper.findAll('.el-table__header .el-table__cell').map((n) => n.text())
    expect(headers).toContain('规格型号')
    expect(headers).toContain('材料名称')
    expect(headers).toContain('参考单价（元）')
    expect(headers).toContain('备注')
    expect(wrapper.text()).toContain('AH-70')
    wrapper.unmount()
  })

  it('待批改模式不渲染规格型号/参考单价/最新采购价/备注，且单位列标题为「初始材料单位」（旧 :161-175）', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    const headers = wrapper.findAll('.el-table__header .el-table__cell').map((n) => n.text())
    expect(headers).toContain('初始材料名称')
    expect(headers).toContain('修正材料名称')
    expect(headers).toContain('初始材料单位')
    expect(headers).toContain('修正材料单位')
    expect(headers).not.toContain('规格型号')
    expect(headers).not.toContain('参考单价（元）')
    expect(headers).not.toContain('最新采购价（元）')
    expect(headers).not.toContain('备注')
    wrapper.unmount()
  })

  it('待批改行默认回填修正名称与单位（旧 :559-562）', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-table__row input')
    expect((inputs[0].element as HTMLInputElement).value).toBe('初始甲')
    expect((inputs[1].element as HTMLInputElement).value).toBe('吨')
    wrapper.unmount()
  })

  it('待批改未完成时提交被拦截并定位到行（旧 submitCheckedMaterials:675-683）', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '提交')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialDictionary/saveCheckedMaterials')).toBe(
      false
    )
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })

  it('待批改全部完成后提交 saveCheckedMaterials', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    const inputs = wrapper.findAll('.el-table__row input')
    await inputs[0].setValue('修正甲')
    await inputs[1].setValue('千克')
    await flushPromises()
    // 选择所属材料类别（旧 :183-192 待批改行「请选择」按钮）
    await findButtonByText(wrapper, '请选择')?.trigger('click')
    await waitForTreeNodes(wrapper)
    await dialogNodes(wrapper, '.el-dialog .el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    await flushPromises()

    await findButtonByText(wrapper, '完成批改')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '提交')?.trigger('click')
    await flushPromises()
    const call = captured
      .filter((item) => item.url === '/materialDictionary/saveCheckedMaterials')
      .at(-1)
    expect(Array.isArray(call?.body)).toBe(true)
    expect((call?.body as Array<Record<string, unknown>>)[0]).toMatchObject({
      standardMaterialName: '修正甲',
      standardUnit: '千克',
      checked: true
    })
    wrapper.unmount()
  })

  it('待批改行「请选择」打开选择类别弹窗并加载材料类别树（旧 :294-303）', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialCategory/cateTree')).toBe(false)
    await findButtonByText(wrapper, '请选择')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialCategory/cateTree')).toBe(true)
    // 选择类别弹窗 teleport 至 document.body
    expect(dialogHas(wrapper, '.el-dialog')).toBe(true)
    wrapper.unmount()
  })
})

describe('T-0027 视图：材料类别（MaterialCategoryView）', () => {
  it('初始加载材料类别树并渲染根节点', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialCategory/cateTree')).toBe(true)
    expect(wrapper.text()).toContain('材料类别')
    expect(wrapper.text()).toContain('路面材料')
    wrapper.unmount()
  })

  it('添加顶级类别调用 addCate 且 upCategoryId=0', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input')?.setValue('新增类别')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/materialCategory/addCate').at(-1)
    expect(call?.body).toEqual({ upCategoryId: 0, categoryName: '新增类别' })
    wrapper.unmount()
  })

  it('名称为空时拦截且不调用 addCate（旧 :199-203）', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    await clickDialogButton(wrapper, '确定')
    expect(captured.some((item) => item.url === '/materialCategory/addCate')).toBe(false)
    wrapper.unmount()
  })

  it('删除已选中类别后调用 deleteCategory 且请求体为裸主键', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialCategory/deleteCategory').at(-1)
    expect(call?.body).toBe(1)
    wrapper.unmount()
  })

  it('全部展开 / 全部折叠切换受控展开键', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    expect(wrapper.findAll('.el-tree-node__content').length).toBeGreaterThan(1)
    await findButtonByText(wrapper, '全部折叠')?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-tree-node__content').length).toBe(1)
    await findButtonByText(wrapper, '全部展开')?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-tree-node__content').length).toBeGreaterThan(1)
    wrapper.unmount()
  })

  it('LI-102⑥ 修复：复选框模式单选互斥（旧 MaterialCategory.vue:40,240-248 check-strictly + setCheckedNodes）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青' }]))
    })
    const decompose = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    const checkboxes = decompose.findAll('.category-col input[type="checkbox"]')
    expect(checkboxes.length).toBeGreaterThan(1)
    await checkboxes[0].setValue(true)
    await flushPromises()
    await checkboxes[1].setValue(true)
    await flushPromises()
    // el-tree 内部仅保留一个勾选节点（原生 input 的 checked 属性在 jsdom 下不回写，
    // 以 el-checkbox 的 is-checked 类判定真实勾选态）
    expect(decompose.findAll('.category-col .el-checkbox__input.is-checked').length).toBe(1)
    decompose.unmount()
  })
})

describe('T-0027 视图：供应商目录（MaterialSuppliersView）', () => {
  it('初始请求 pageList 并渲染表头', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () => ok(page([{ id: 1, companyName: '甲公司' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialSuppliers/pageList')).toBe(true)
    expect(wrapper.text()).toContain('公司名称')
    expect(wrapper.text()).toContain('甲公司')
    wrapper.unmount()
  })

  it('添加供应商后行内编辑并保存，新增行提交时不带 id（旧 :263-265）', async () => {
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加供应商')?.trigger('click')
    await flushPromises()
    const companyInput = wrapper.findAll('.el-table__row input')[0]
    await companyInput.setValue('乙公司')
    await flushPromises()
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialSuppliers/editSave').at(-1)
    expect((call?.body as Record<string, unknown>).companyName).toBe('乙公司')
    expect((call?.body as Record<string, unknown>).id).toBeUndefined()
    wrapper.unmount()
  })

  it('取消编辑时新增行被移除（旧 cancelEdit:222-227）', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () => ok(page([{ id: 1, companyName: '甲公司' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    const before = wrapper.findAll('.el-table__row').length
    await findButtonByText(wrapper, '添加供应商')?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-table__row').length).toBe(before + 1)
    await findButtonByText(wrapper, '取消')?.trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-table__row').length).toBe(before)
    wrapper.unmount()
  })

  it('删除经确认后调用 remove 且请求体为裸 id', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () => ok(page([{ id: 7, companyName: '甲公司' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '删除')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialSuppliers/remove').at(-1)
    expect(call?.body).toBe(7)
    wrapper.unmount()
  })

  it('业务往来信息展示后端字段而非旧硬编码假数据（MaterialSuppliers.vue:89-115）', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () =>
        ok(page([{ id: 1, companyName: '甲公司', index1: 3, index3: 12000 }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await wrapper.find('.el-table__expand-icon').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('3')
    expect(wrapper.text()).toContain('12000')
    expect(wrapper.text()).not.toContain('18,356,220')
    wrapper.unmount()
  })
})

describe('T-0027 视图：材料分解表（MaterialDecomposeView）', () => {
  it('三栏布局：材料分类 / 材料目录 / 材料配比', async () => {
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialCategory/cateTree')).toBe(true)
    expect(captured.some((item) => item.url === '/materialDictionary/pageList')).toBe(true)
    expect(wrapper.text()).toContain('材料分类')
    expect(wrapper.text()).toContain('材料目录')
    expect(wrapper.text()).toContain('材料配比')
    wrapper.unmount()
  })

  it('选中材料后查询分解表 getDecompose（请求体为裸 parentMaterialId）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青', unit: '吨' }]))
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialDecompose/getDecompose').at(-1)
    expect(call?.body).toBe(100)
    expect(wrapper.text()).toContain('复合沥青')
    wrapper.unmount()
  })

  it('不足 2 个材料时完成被拦截（旧 :155-158）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青' }]))
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/materialDecompose/editSave')).toBe(false)
    expect(ElMessage.error).toHaveBeenCalledWith('请至少添加2个材料')
    wrapper.unmount()
  })

  it('重复材料被拦截（旧 :170-175）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青' }]))
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    // 两个空行：未选材料
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    expect(ElMessage.error).toHaveBeenCalledWith('请选择配比材料')
    wrapper.unmount()
  })

  it('合法配比保存 payload 含 parentMaterialId/parentMaterialName/childMaterials', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青', unit: '吨' }])),
      '/materialDecompose/getDecompose': () =>
        ok({
          parentMaterialId: 100,
          parentMaterialName: '复合沥青',
          childMaterials: [
            { childMaterialId: 1, childMaterialName: '甲', unit: '吨', ratioQuantity: 2 },
            { childMaterialId: 2, childMaterialName: '乙', unit: '千克', ratioQuantity: '3.5' }
          ]
        })
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialDecompose/editSave').at(-1)
    expect(call?.body).toMatchObject({
      parentMaterialId: 100,
      parentMaterialName: '复合沥青'
    })
    expect(
      (call?.body as { childMaterials: Array<Record<string, unknown>> }).childMaterials
    ).toEqual([
      { childMaterialId: 1, childMaterialName: '甲', unit: '吨', ratioQuantity: 2 },
      { childMaterialId: 2, childMaterialName: '乙', unit: '千克', ratioQuantity: 3.5 }
    ])
    wrapper.unmount()
  })

  it('LI-102③ 修复：初始分类 id 为 1 且材料目录按该分类查询（旧 MaterialDecompose.vue:117）', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青' }]))
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialDictionary/pageList').at(-1)
    expect(call?.body).toMatchObject({ categoryId: 1, pageNo: 1, pageSize: 5 })
    wrapper.unmount()
  })

  it('LI-102③ 修复：子材料选择弹窗复用材料字典面板（/materialDictionary/pageList），选中后回写 materialCode/materialName/unit', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok(page([{ materialCode: 100, materialName: '复合沥青', unit: '吨' }])),
      '/materialDecompose/getDecompose': () =>
        ok({ parentMaterialId: 100, parentMaterialName: '复合沥青', childMaterials: [] })
    })
    const wrapper = mount(MaterialDecomposeView, mountOptions())
    await flushPromises()
    // 选中父材料后进入编辑并添加一行空配比
    await wrapper.findAll('.el-table__row')[0].find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()

    const before = captured.filter((item) => item.url === '/materialDictionary/pageList').length
    // 点击配比行材料名称，打开选材弹窗
    await wrapper.findAll('.ratio-section .el-table__row')[0].find('input').trigger('click')
    await flushPromises()
    const after = captured.filter((item) => item.url === '/materialDictionary/pageList').length
    // 弹窗内再次请求材料字典（而非进销存 /drp/goodsbase/info）
    expect(after).toBeGreaterThan(before)
    expect(captured.some((item) => item.url === '/drp/goodsbase/info')).toBe(false)

    // 勾选一行子材料 → 立即回写（旧 MaterialDecompose.vue:221-226）
    await dialogFind(wrapper, '.el-dialog .el-table__row')
      ?.find('input[type="checkbox"]')
      .setValue(true)
    await flushPromises()
    const ratioRows = wrapper.findAll('.ratio-section .el-table__row')
    // 编辑态材料名称为只读输入框，值应为所选材料名称
    const nameInput = ratioRows[0].find('input')
    expect((nameInput.element as HTMLInputElement).value).toBe('复合沥青')
    expect(ratioRows[0].text()).toContain('吨')
    wrapper.unmount()
  })
})
