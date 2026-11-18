/**
 * T-0066 返工补充单测（Rework C 片）：Jackson null -> "" 空串陷阱防御回归
 *
 * 覆盖（对应外部审查 P1 返工项 2/3/4）：
 * 1. MaterialSuppliersView / MaterialCatalogPanel 分页计数空串归一（pages "" -> 1 页）；
 * 2. MaterialCategoryTreePanel 子级新增：选中节点 categoryId 空串时 upCategoryId 归一为 0；
 * 3. useStoreRecord.onNodeClick：typeId 空串归一为 0；
 * 4. MaterialCatalogPanel 待批改行 checked/notMaterial 空串归一为布尔后提交，
 *    避免后端 MaterialDictionaryController.saveCheckedMaterials 拆箱 NPE。
 *
 * 全部接口经 axios adapter 离线 mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import MaterialCatalogView from '@/modules/drp-material/views/MaterialCatalogView.vue'
import MaterialCategoryTreePanel from '@/modules/drp-material/components/MaterialCategoryTreePanel.vue'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'
import { useStoreRecord } from '@/modules/drp-material/composables/useStoreRecord'

/* ------------------------------------------------------------------ 共享工具 */

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
}

const captured: CapturedRequest[] = []

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

function ok<T>(data: T) {
  return { code: 0, data }
}

function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

const DEFAULT_ROUTES: Record<string, RouteHandler> = {
  '/materialSuppliers/pageList': () => ok(page([])),
  '/materialDictionary/pageList': () => ok(page([])),
  '/materialDictionary/pageUnCheckedMaterials': () => ok(page([])),
  '/materialCategory/cateTree': () =>
    ok({
      categoryId: 0,
      categoryName: '材料类别',
      subCate: [{ categoryId: 11, categoryName: '沥青', isLeaf: 1 }]
    }),
  '/drp/instore/info': () => ok(page([]))
}

function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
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
      url: config.url ?? '',
      method: String(config.method ?? '').toUpperCase(),
      params: config.params,
      body
    })
    const key = Object.keys(merged).find((item) => (config.url ?? '').includes(item))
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

function mountOptions() {
  return { global: { plugins: [ElementPlus] } }
}

/** 按文本查找按钮：弹窗 teleport 至 body，页面按钮在组件实例内 */
function findButtonByText(
  wrapper: ReturnType<typeof mount>,
  text: string
): DOMWrapper<Element> | undefined {
  const inBody = Array.from(document.body.querySelectorAll('button'))
    .filter((item) => (item.textContent ?? '').trim() === text)
    .map((element) => new DOMWrapper(element))
  const inWrapper = wrapper.findAll('button').filter((item) => item.text().trim() === text)
  return [...inBody, ...inWrapper][0]
}

/** 弹窗内首个元素 */
function dialogFind(wrapper: ReturnType<typeof mount>, selector: string) {
  const inBody = Array.from(document.body.querySelectorAll(selector)).map(
    (element) => new DOMWrapper(element)
  )
  return [...inBody, ...wrapper.findAll(selector)][0]
}

/** 点击弹窗 footer 按钮（含取消/确定） */
async function clickDialogButton(wrapper: ReturnType<typeof mount>, text: string) {
  const inBody = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).map(
    (element) => new DOMWrapper(element)
  )
  const btn = [...inBody, ...wrapper.findAll('.el-dialog__footer button')].find(
    (item) => (item.element.textContent ?? '').trim() === text
  )
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await btn.trigger('click')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  captured.length = 0
  httpClient.defaults.adapter = undefined
  setActivePinia(createPinia())
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'warning').mockImplementation(() => ({}) as never)
  vi.spyOn(ElMessage, 'error').mockImplementation(() => ({}) as never)
  installAdapter()
})
afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper, .el-dialog').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

/* ================================================================== 一、分页计数空串 */

describe('T-0066 返工：分页计数空串防御（必查④）', () => {
  it('MaterialSuppliersView：pages 为空串时归一为 1 页，跳转第 1 页放行', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () =>
        ok({
          list: [{ id: 1, companyName: '甲公司' }],
          total: '',
          pages: '',
          pageNum: 1,
          pageNo: 1
        })
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    // 旧实现 Number("" ?? 1) === 0，页码跳转会被错判为非法而禁用
    expect(wrapper.text()).toContain('共 0 条')
    await wrapper.find('input[placeholder="页码"]').setValue('1')
    await flushPromises()
    expect(findButtonByText(wrapper, '跳转')?.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })

  it('MaterialSuppliersView：pages 为数字字符串时正常解析，跳转第 2 页放行并下发 pageNo=2', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () =>
        ok({
          list: [{ id: 1, companyName: '甲公司' }],
          total: '25',
          pages: '3',
          pageNum: 1,
          pageNo: 1
        })
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    expect(wrapper.text()).toContain('共 25 条')
    await wrapper.find('input[placeholder="页码"]').setValue('2')
    await flushPromises()
    await findButtonByText(wrapper, '跳转')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialSuppliers/pageList').at(-1)
    expect((call?.body as Record<string, unknown>).pageNo).toBe(2)
    wrapper.unmount()
  })

  it('MaterialCatalogPanel：pages 为空串时归一为 1 页，跳转第 1 页放行', async () => {
    installAdapter({
      '/materialDictionary/pageList': () =>
        ok({ list: [], total: '', pages: '', pageNum: 1, pageNo: 1 })
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await wrapper.find('input[placeholder="页码"]').setValue('1')
    await flushPromises()
    expect(findButtonByText(wrapper, '跳转')?.attributes('disabled')).toBeUndefined()
    wrapper.unmount()
  })
})

/* ================================================================== 二、树主键空串 */

describe('T-0066 返工：树主键空串防御（必查④）', () => {
  it('MaterialCategoryTreePanel：选中节点 categoryId 为空串时，子级新增 upCategoryId 归一为 0', async () => {
    installAdapter({
      '/materialCategory/cateTree': () =>
        ok({
          categoryId: 0,
          categoryName: '材料类别',
          subCate: [{ categoryId: '', categoryName: '空串叶子', isLeaf: 1 }]
        })
    })
    const wrapper = mount(MaterialCategoryTreePanel, {
      props: { showCheckBox: true },
      ...mountOptions()
    })
    await flushPromises()
    // 复选框模式勾选空串主键节点（check 路径不经 categoryId>0 点击守卫）
    wrapper
      .findComponent({ name: 'ElTree' })
      .vm.$emit('check', { categoryId: '', categoryName: '空串叶子' }, { checkedKeys: [''] })
    await flushPromises()
    await findButtonByText(wrapper, '添加子级')?.trigger('click')
    await flushPromises()
    await dialogFind(wrapper, '.el-dialog input')?.setValue('子类别')
    await clickDialogButton(wrapper, '确定')
    const call = captured.filter((item) => item.url === '/materialCategory/addCate').at(-1)
    // 旧实现 nodeId 返回 ""，后端 Long.valueOf("") 直接抛 NumberFormatException
    expect(call?.body).toEqual({ upCategoryId: 0, categoryName: '子类别' })
    wrapper.unmount()
  })

  it('useStoreRecord.onNodeClick：typeId 为空串时归一为 0，不作为有效主键下发', async () => {
    const { param, onNodeClick } = useStoreRecord()
    onNodeClick({ typeId: '', typeName: '空串节点' })
    await flushPromises()
    expect(param.value.typeId).toBe(0)
    const call = captured.filter((item) => item.url === '/drp/instore/info').at(-1)
    expect((call?.params as Record<string, unknown>).typeId).toBe(0)
  })
})

/* ================================================================== 三、待批改布尔归一 */

describe('T-0066 返工：待批改行 checked/notMaterial 空串归一', () => {
  it('MaterialCatalogPanel：空串形态提交前归一为布尔，避免后端包装类拆箱 NPE', async () => {
    installAdapter({
      '/materialDictionary/pageUnCheckedMaterials': () =>
        ok(page([{ materialName: '初始甲', unit: '吨', checked: '', notMaterial: '' }]))
    })
    const wrapper = mount(MaterialCatalogView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '待批改信息')?.trigger('click')
    await flushPromises()
    // 标记为非材料（无字段校验），使行达到可提交状态
    await findButtonByText(wrapper, '标记为非材料')?.trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '提交')?.trigger('click')
    await flushPromises()
    const call = captured
      .filter((item) => item.url === '/materialDictionary/saveCheckedMaterials')
      .at(-1)
    const row = (call?.body as Array<Record<string, unknown>>)[0]
    // 空串不得原样提交（后端 MaterialDictionaryController.java:130 if (getChecked()) 会 NPE）
    expect(row.checked).toBe(false)
    expect(row.notMaterial).toBe(true)
    wrapper.unmount()
  })
})
