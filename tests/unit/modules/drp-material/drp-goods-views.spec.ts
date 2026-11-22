/**
 * T-0066 分片视图单测：物资进销存视图加固点回归（Slice B 独占文件）
 *
 * 覆盖（对应任务卡五大必查与 LI-102/106 保真）：
 * 1. 内联弹窗清零：OaDialog 移除 :append-to-body="false" 后 teleport 至 document.body
 * 2. 弹窗重开全字段重置（必查⑤）：新增/编辑切换不残留主键、名称、单价、附件
 * 3. 盘点 update 4 字段契约（LI-106：goodsId/price/num/physical）
 * 4. 经办人列表 value/text 契约（后端 GoodsOperator.java 与 selectOperatorList 真实字段）
 * 5. 余量空串标红与分页计数空串防御（必查④：Jackson null -> ""）
 * 6. /drp/goodsEdit 快捷导航至 /drp/goodsbaseadd（LI-106）
 *
 * 全部接口经 axios adapter 离线 mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { clearDictCache } from '@/components/dict/useDict'
import GoodsEditDialog from '@/modules/drp-material/components/GoodsEditDialog.vue'
import GoodsEditView from '@/modules/drp-material/views/GoodsEditView.vue'
import GoodsMaintainView from '@/modules/drp-material/views/GoodsMaintainView.vue'
import GoodsBaseAddView from '@/modules/drp-material/views/GoodsBaseAddView.vue'
import GoodsTypeSettingsView from '@/modules/drp-material/views/GoodsTypeSettingsView.vue'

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

function page<T>(list: T[]) {
  return { list, total: list.length, pageNum: 1, pageNo: 1, pageSize: 10, pages: 1 }
}

/** 默认路由表：物资类别树 + 经办人 + 仓库字典 + 空分页 */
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
  '/custom/dict/getDictValByKeyCode': () => ok([{ keyValue: 'A01', valueName: '一号仓库' }]),
  '/drp/instore/getOperatorList': () => ok([{ value: 1001, text: '张三' }]),
  '/drp/goodsbase/info': () => ok(page([]))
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

/** 带内存路由的挂载选项（GoodsEditView 经 useRouter 提供 LI-106 快捷导航） */
function mountOptionsWithRouter() {
  const router = createRouter({
    history: createMemoryHistory('/drp/goodsEdit'),
    routes: [
      { path: '/drp/goodsEdit', name: 'DrpGoodsEdit', component: { render: () => null } },
      { path: '/drp/goodsbaseadd', name: 'DrpGoodsBaseAdd', component: { render: () => null } },
      { path: '/:pathMatch(.*)*', name: 'NotFound', component: { render: () => null } }
    ]
  })
  return { global: { plugins: [ElementPlus, router] } }
}

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 弹窗内 input 列表（teleport 至 document.body） */
function dialogInputs(): HTMLInputElement[] {
  return Array.from(document.body.querySelectorAll<HTMLInputElement>('.el-dialog input'))
}

function findDialogInput(placeholder: string): HTMLInputElement | undefined {
  return dialogInputs().find((item) => item.placeholder === placeholder)
}

/** 按 el-form-item 标签查找弹窗内 input（备注等无 placeholder 的字段） */
function findDialogInputByLabel(label: string): HTMLInputElement | undefined {
  const items = Array.from(document.body.querySelectorAll('.el-dialog .el-form-item'))
  const item = items.find((element) =>
    (element.querySelector('.el-form-item__label')?.textContent ?? '').includes(label)
  )
  return item?.querySelector<HTMLInputElement>('input') ?? undefined
}

/** 打开弹窗：挂载后切换 modelValue，确保 GoodsEditDialog 的 watch 回填/重置逻辑生效 */
async function openDialog(wrapper: ReturnType<typeof mount>, props: Record<string, unknown> = {}) {
  await wrapper.setProps({ modelValue: true, ...props })
  await flushPromises()
}

/** 弹窗 footer 按钮（teleport 至 document.body） */
async function clickDialogButton(text: string) {
  const btn = Array.from(
    document.body.querySelectorAll<HTMLButtonElement>('.el-dialog__footer button')
  ).find((item) => (item.textContent ?? '').trim() === text)
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await new DOMWrapper(btn).trigger('click')
  await flushPromises()
}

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

/* ================================================================== 一、内联弹窗清零与 teleport */

describe('T-0066 内联弹窗清零：OaDialog 默认 teleport 至 document.body', () => {
  it('物资类别设置弹窗渲染在 document.body 而非组件实例内', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    // teleport 后 wrapper 内无 .el-dialog，body 内存在
    expect(wrapper.find('.el-dialog').exists()).toBe(false)
    expect(document.body.querySelector('.el-dialog')).toBeTruthy()
    wrapper.unmount()
  })

  it('添加顶级类别调用 GET /drp/goodstype/save 且 upTypeId=0（空串上级 ID 归一）', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    const nameInput = dialogInputs()[0]
    expect(nameInput).toBeTruthy()
    await new DOMWrapper(nameInput).setValue('新增顶级类别')
    await clickDialogButton('确定')
    const call = captured.filter((item) => item.url === '/drp/goodstype/save').at(-1)
    expect(call?.params).toEqual({ upTypeId: 0, typeName: '新增顶级类别' })
    wrapper.unmount()
  })

  it('名称为空时拦截且不调用 save（旧 onEditOk:167-171）', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')
    expect(captured.some((item) => item.url === '/drp/goodstype/save')).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ================================================================== 二、弹窗重开全字段重置（必查⑤） */

describe('T-0066 必查⑤：GoodsEditDialog 新增/编辑切换全字段重置', () => {
  it('编辑态写入后关闭，切新增态重开不残留主键/名称/单价/单位/备注', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false, mode: 'add', row: null },
      ...mountOptions()
    })
    // 先以编辑态打开（回填行数据）
    await wrapper.setProps({
      modelValue: true,
      mode: 'edit',
      row: { goodsId: 42, goodsName: '沥青', price: 100, num: 5, unit: '吨', remark: '旧备注' }
    })
    await flushPromises()
    expect(findDialogInput('请输入物资名称')?.value).toBe('沥青')
    expect(findDialogInput('请输入单位')?.value).toBe('吨')

    // 关闭后切新增态重开：必须全量重置
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ mode: 'add', row: null, modelValue: true })
    await flushPromises()
    expect(findDialogInput('请输入物资名称')?.value).toBe('')
    expect(findDialogInput('请输入单价')?.value).toBe('')
    expect(findDialogInput('请输入单位')?.value).toBe('')
    expect(findDialogInput('请输入首次录入数量')?.value).toBe('')
    expect(findDialogInputByLabel('备注')?.value).toBe('')
    wrapper.unmount()
  })

  it('盘点态仅展示盘点数量，且回填行数据后盘点数量清空待填', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false, mode: 'check', row: null },
      ...mountOptions()
    })
    await openDialog(wrapper, {
      mode: 'check',
      row: { goodsId: 42, goodsName: '沥青', price: 100, num: 5, unit: '吨', allNum: 20 }
    })
    expect(findDialogInput('请输入盘点数量')?.value).toBe('')
    // 盘点态隐藏类别/单价/首次录入数量（旧 GoodShopEdit.vue:10-57）
    expect(findDialogInput('请输入单价')).toBeUndefined()
    expect(findDialogInput('请输入首次录入数量')).toBeUndefined()
    // 名称与单位只读
    expect(findDialogInput('请输入物资名称')?.value).toBe('沥青')
    expect(findDialogInput('请输入单位')?.readOnly).toBe(true)
    wrapper.unmount()
  })

  it('新增确认载荷显式收敛，空值归一为空串（旧 onOk:541-548 全量字段）', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false, mode: 'add', row: null },
      ...mountOptions()
    })
    await openDialog(wrapper)
    // 仅填名称即确认（类别未选应被拦截）
    await new DOMWrapper(findDialogInput('请输入物资名称') as HTMLInputElement).setValue('新物资')
    await clickDialogButton('确定')
    expect(wrapper.emitted('confirm')).toBeFalsy()
    expect(ElMessage.warning).toHaveBeenCalled()

    // 选类别 + 填单价后确认
    await new DOMWrapper(document.body.querySelector('.category-text') as HTMLElement).trigger(
      'click'
    )
    await flushPromises()
    const nodes = document.body.querySelectorAll('.el-dialog .el-tree-node__content')
    expect(nodes.length).toBeGreaterThan(1)
    await new DOMWrapper(nodes[1] as HTMLElement).trigger('click')
    await flushPromises()
    await new DOMWrapper(findDialogInput('请输入单价') as HTMLInputElement).setValue('88')
    await clickDialogButton('确定')
    const payload = wrapper.emitted('confirm')?.[0]?.[0] as Record<string, unknown>
    expect(payload).toBeTruthy()
    expect(payload.goodsId).toBe('')
    expect(payload.goodsName).toBe('新物资')
    // 弹窗内类别树无根节点：nodes[0]=沥青(1)、nodes[1]=改性沥青(11)
    expect(payload.typeId).toBe(11)
    expect(payload.typeName).toBe('改性沥青')
    expect(payload.remark).toBe('')
    wrapper.unmount()
  })
})

/* ================================================================== 三、盘点 update 4 字段契约（LI-106） */

describe('T-0066 LI-106：物资盘点仅提交 goodsId/price/num/physical 四字段', () => {
  it('盘点确认后 POST /drp/goodsbase/update 请求体恰为 4 字段', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 42, goodsName: '沥青', price: 100, num: 5, allNum: 20 }]))
    })
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '物资盘点')?.trigger('click')
    await flushPromises()
    await new DOMWrapper(findDialogInput('请输入盘点数量') as HTMLInputElement).setValue('18')
    await clickDialogButton('确定')
    const call = captured.filter((item) => item.url === '/drp/goodsbase/update').at(-1)
    expect(call?.method).toBe('POST')
    expect(call?.body).toEqual({ goodsId: 42, price: 100, num: 5, physical: '18' })
    expect(Object.keys(call?.body as Record<string, unknown>)).toHaveLength(4)
    wrapper.unmount()
  })

  it('盘点数量为空时拦截且不调用 update', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(page([{ goodsId: 42, goodsName: '沥青', price: 100, num: 5, allNum: 20 }]))
    })
    const wrapper = mount(GoodsMaintainView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '物资盘点')?.trigger('click')
    await flushPromises()
    await clickDialogButton('确定')
    expect(captured.some((item) => item.url === '/drp/goodsbase/update')).toBe(false)
    expect(ElMessage.warning).toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ================================================================== 四、经办人 value/text 契约 */

describe('T-0066 契约修正：经办人下拉绑定后端 value/text 字段', () => {
  it('getOperatorList 返回 value/text 时下拉正确渲染姓名与取值', async () => {
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/getOperatorList')).toBe(true)

    const operatorItem = wrapper
      .findAll('.filter-item')
      .find((item) => item.text().includes('入库人'))
    expect(operatorItem).toBeTruthy()
    await operatorItem!.find('.el-select').trigger('click')
    await flushPromises()
    const options = Array.from(document.body.querySelectorAll('.el-select-dropdown__item'))
    expect(options.length).toBeGreaterThan(0)
    expect(options.map((item) => (item.textContent ?? '').trim())).toContain('张三')
    wrapper.unmount()
  })
})

/* ================================================================== 五、空串陷阱防御（必查④） */

describe('T-0066 必查④：余量与分页计数的空串防御', () => {
  it('余量为空串（后端 null 序列化）时按 0 标红，正数不标红', async () => {
    installAdapter({
      '/drp/goodsbase/info': () =>
        ok(
          page([
            { goodsId: 1, goodsName: '甲', allNum: '' },
            { goodsId: 2, goodsName: '乙', allNum: 5 }
          ])
        )
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    const rows = wrapper.findAll('.el-table__row')
    expect(rows).toHaveLength(2)
    expect(rows[0].find('.num-danger').exists()).toBe(true)
    expect(rows[1].find('.num-danger').exists()).toBe(false)
    wrapper.unmount()
  })

  it('total/pages 为空串时分页归为 0 并隐藏分页条且不抛 NaN', async () => {
    installAdapter({
      '/drp/goodsbase/info': () => ok({ list: [], total: '', pageNum: '', pageSize: '', pages: '' })
    })
    const wrapper = mount(GoodsBaseAddView, mountOptions())
    await flushPromises()
    expect(wrapper.find('.el-pagination').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('NaN')
    wrapper.unmount()
  })
})

/* ================================================================== 六、LI-106 快捷导航 */

describe('T-0066 LI-106：/drp/goodsEdit 保留旧契约并提供 /drp/goodsbaseadd 快捷入口', () => {
  it('页面渲染快捷导航链接（数组体契约缺陷的替代入口）', async () => {
    const wrapper = mount(GoodsEditView, mountOptionsWithRouter())
    await flushPromises()
    expect(wrapper.text()).toContain('/drp/goodsbaseadd')
    const link = wrapper.find('.el-link')
    expect(link.exists()).toBe(true)
    expect(link.text()).toContain('物资入库')
    wrapper.unmount()
  })

  it('添加入队后保存为数组体（旧 GoodsEdit.vue:170-179 契约零改动）', async () => {
    const wrapper = mount(GoodsEditView, mountOptionsWithRouter())
    await flushPromises()
    await findButtonByText(wrapper, '添加')?.trigger('click')
    await flushPromises()
    await new DOMWrapper(document.body.querySelector('.category-text') as HTMLElement).trigger(
      'click'
    )
    await flushPromises()
    const nodes = document.body.querySelectorAll('.el-dialog .el-tree-node__content')
    expect(nodes.length).toBeGreaterThan(1)
    await new DOMWrapper(nodes[1] as HTMLElement).trigger('click')
    await flushPromises()
    await new DOMWrapper(findDialogInput('请输入物资名称') as HTMLInputElement).setValue(
      '沥青混合料'
    )
    await new DOMWrapper(findDialogInput('请输入单价') as HTMLInputElement).setValue('120')
    await clickDialogButton('确定')
    await flushPromises()
    expect(wrapper.text()).toContain('沥青混合料')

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
})
