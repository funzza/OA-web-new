/**
 * T-0066 返工补充单测（Rework C 片）：行内取消回滚 / 测试基建 / 弹窗重开重置
 *
 * 覆盖（对应外部审查 P1 返工项 1 与 5）：
 * 1. MaterialSuppliersView 行内取消编辑完整还原编辑前快照（含展开区 notes）；
 * 2. GoodsEditView 挂载注入 createTestRouter，消除 router 注入缺失告警（测试基建）；
 * 3. GoodsEditDialog 重开不残留类别树展开态（跨组件断言，组件归 Rework B）；
 * 4. GoodsTypeSettingsView 改名取消不污染树节点（跨组件断言，组件归 Rework B）。
 *
 * 全部接口经 axios adapter 离线 mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { drpMaterialRoutes } from '@/modules/drp-material/routes'
import GoodsEditDialog from '@/modules/drp-material/components/GoodsEditDialog.vue'
import GoodsEditView from '@/modules/drp-material/views/GoodsEditView.vue'
import GoodsTypeSettingsView from '@/modules/drp-material/views/GoodsTypeSettingsView.vue'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'

/* ------------------------------------------------------------------ 共享工具 */

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

function ok<T>(data: T) {
  return { code: 0, data }
}

function page<T>(list: T[], overrides: Record<string, unknown> = {}) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1, ...overrides }
}

/** 默认路由表：物资类别树 + 仓库字典 + 空供应商分页 */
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
          subTypes: [{ typeId: 11, typeName: '改性沥青' }]
        },
        { typeId: 2, typeName: '水泥', isLeaf: 1 }
      ]
    }),
  '/custom/dict/getDictValByKeyCode': () => ok([{ keyValue: 'A01', valueName: '一号仓库' }]),
  '/materialSuppliers/pageList': () => ok(page([]))
}

function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ''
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

/** 最小内存路由（drp-material 路由表），消除 Vue router 注入缺失告警 */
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
  return { global: { plugins: router ? [ElementPlus, router] : [ElementPlus] } }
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

/** 弹窗内元素集合（OaDialog 默认 teleport 至 document.body） */
function dialogNodes(wrapper: ReturnType<typeof mount>, selector: string): DOMWrapper<Element>[] {
  const inBody = Array.from(document.body.querySelectorAll(selector)).map(
    (element) => new DOMWrapper(element)
  )
  return [...inBody, ...wrapper.findAll(selector)]
}

/** 弹窗内首个元素 */
function dialogFind(wrapper: ReturnType<typeof mount>, selector: string) {
  return dialogNodes(wrapper, selector)[0]
}

/** 弹窗内是否存在某元素 */
function dialogHas(wrapper: ReturnType<typeof mount>, selector: string): boolean {
  return dialogNodes(wrapper, selector).length > 0
}

/** 点击弹窗 footer 按钮（含取消/确定） */
async function clickDialogButton(wrapper: ReturnType<typeof mount>, text: string) {
  const btn = dialogNodes(wrapper, '.el-dialog__footer button').find(
    (item) => (item.element.textContent ?? '').trim() === text
  )
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await btn.trigger('click')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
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

/* ================================================================== 一、行内取消回滚 */

describe('T-0066 返工：MaterialSuppliersView 行内取消编辑回滚', () => {
  it('改值后取消，表格展示完整还原为编辑前快照（含展开区 notes）', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () =>
        ok(page([{ id: 7, companyName: '甲公司', contractName: '张三', notes: '旧备注' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    // 行内字段与展开区备注同时改动（未保存）
    const rowInputs = wrapper.findAll('.el-table__row input')
    await rowInputs[0].setValue('乙公司')
    await rowInputs[1].setValue('李四')
    await flushPromises()
    await wrapper.find('.supplier-expand input').setValue('新备注')
    await flushPromises()
    // 取消编辑：未保存改动不得污染表格展示
    await findButtonByText(wrapper, '取消')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('甲公司')
    expect(wrapper.text()).toContain('张三')
    expect(wrapper.text()).toContain('旧备注')
    expect(wrapper.text()).not.toContain('乙公司')
    expect(wrapper.text()).not.toContain('李四')
    expect(wrapper.text()).not.toContain('新备注')
    // 已退出编辑态：取消按钮收起、编辑按钮放行
    expect(findButtonByText(wrapper, '取消')).toBeUndefined()
    expect(findButtonByText(wrapper, '编辑')).toBeDefined()
    wrapper.unmount()
  })

  it('取消后再次进入编辑态，快照重新缓存并可再次取消还原', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () => ok(page([{ id: 7, companyName: '甲公司' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    // 第一轮：改动后取消
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await wrapper.findAll('.el-table__row input')[0].setValue('乙公司')
    await flushPromises()
    await findButtonByText(wrapper, '取消')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('甲公司')
    // 第二轮：再次改动后取消，仍还原到原始值
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    await wrapper.findAll('.el-table__row input')[0].setValue('丙公司')
    await flushPromises()
    await findButtonByText(wrapper, '取消')?.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('甲公司')
    expect(wrapper.text()).not.toContain('丙公司')
    wrapper.unmount()
  })
})

/* ================================================================== 二、测试基建 */

describe('T-0066 返工：测试基建 —— GoodsEditView 挂载注入内存路由', () => {
  it('注入 createTestRouter 后不再出现 router 注入缺失告警', async () => {
    const warnings: string[] = []
    const spy = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      warnings.push(args.map((item) => String(item)).join(' '))
    })
    try {
      // 基线：不注入路由时 Vue 告警 injection "Symbol(router)" not found
      const bare = mount(GoodsEditView, mountOptions())
      await flushPromises()
      expect(warnings.some((item) => item.includes('Symbol(router)'))).toBe(true)
      bare.unmount()
      warnings.length = 0
      // 修复：注入最小内存路由后不再出现该告警
      const withRouter = mount(GoodsEditView, mountOptions(createTestRouter()))
      await flushPromises()
      expect(warnings.some((item) => item.includes('Symbol(router)'))).toBe(false)
      withRouter.unmount()
    } finally {
      spy.mockRestore()
    }
  })
})

/* ================================================================== 三、弹窗重开重置 */

describe('T-0066 返工：GoodsEditDialog 重开不残留类别树展开态（跨组件断言）', () => {
  it('关闭后重开弹窗，类别树下拉恢复收起', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false, mode: 'add', entrepotList: [] },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    // 展开类别树下拉
    await dialogFind(wrapper, '.el-dialog .category-text')?.trigger('click')
    await flushPromises()
    expect(dialogHas(wrapper, '.el-dialog .tree-box')).toBe(true)
    // 关闭后重新打开：展开态必须全量重置（必查⑤）
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    expect(dialogHas(wrapper, '.el-dialog .tree-box')).toBe(false)
    wrapper.unmount()
  })
})

/* ================================================================== 四、改名取消不污染 */

describe('T-0066 返工：GoodsTypeSettingsView 改名取消不污染树节点（跨组件断言）', () => {
  it('编辑弹窗修改名称后取消，节点 typeName 不残留脏改名', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const nameInput = dialogFind(wrapper, '.el-dialog input')
    expect((nameInput?.element as HTMLInputElement).value).toBe('沥青')
    await nameInput?.setValue('被改坏的名字')
    await flushPromises()
    await clickDialogButton(wrapper, '取消')
    await flushPromises()
    // 渲染文本不残留（注意：树 label 取 title 快照，仅文本断言不足以覆盖节点字段污染）
    expect(wrapper.text()).toContain('沥青')
    expect(wrapper.text()).not.toContain('被改坏的名字')
    // 节点字段层断言①：重开编辑弹窗，草稿须重新取自未污染的节点 typeName
    // （旧可写 computed 直改 selectedMenu.typeName 时，此处会回填脏改名）
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const reopenedInput = dialogFind(wrapper, '.el-dialog input')
    expect((reopenedInput?.element as HTMLInputElement).value).toBe('沥青')
    await clickDialogButton(wrapper, '取消')
    await flushPromises()
    // 节点字段层断言②：添加子级弹窗标题（取 selectedMenu.typeName）同样不得残留脏改名
    await findButtonByText(wrapper, '添加子级')?.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('上级类型：沥青')
    expect(document.body.textContent).not.toContain('被改坏的名字')
    wrapper.unmount()
  })
})
