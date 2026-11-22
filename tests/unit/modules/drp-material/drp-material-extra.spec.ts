/**
 * T-0066 分片补充单测：出入库记录与工程材料库加固点回归
 *
 * 覆盖（对应任务卡五大必查）：
 * 1. StoreRecordReturnDialog 弹窗重开全字段重置（必查⑤）
 * 2. 后端 Jackson 全局 null -> "" 空串陷阱防御（必查④）
 * 3. 退货数量角标 0 / '' / 负值语义（旧 StoreRecord.vue:71,87 `returnNum != ''`）
 * 4. MaterialCategoryTreePanel 编辑草稿不残留、新增弹窗重置（必查⑤）
 * 5. MaterialSuppliersView 缺表异常空态降级（LI-172）、保存载荷净化、
 *    编辑态自动展开与展开区备注回写
 *
 * 全部接口经 axios adapter 离线 mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { toCount } from '@/modules/drp-material/composables/useStoreRecord'
import StoreRecordView from '@/modules/drp-material/views/StoreRecordView.vue'
import StoreRecordReturnDialog from '@/modules/drp-material/components/StoreRecordReturnDialog.vue'
import MaterialCategoryView from '@/modules/drp-material/views/MaterialCategoryView.vue'
import MaterialSuppliersView from '@/modules/drp-material/views/MaterialSuppliersView.vue'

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
  '/materialCategory/cateTree': () =>
    ok({
      categoryId: 0,
      categoryName: '材料类别',
      subCate: [
        {
          categoryId: 1,
          categoryName: '路面材料',
          isLeaf: 0,
          subCate: [{ categoryId: 11, categoryName: '沥青' }]
        },
        { categoryId: 2, categoryName: '桥梁材料', isLeaf: 1 }
      ]
    }),
  '/drp/instore/info': () => ok(page([])),
  '/drp/outstore/info': () => ok(page([])),
  '/materialDictionary/pageList': () => ok(page([])),
  '/materialSuppliers/pageList': () => ok(page([]))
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

/** 弹窗内 input 列表（teleport 至 document.body） */
function dialogInputs(): HTMLInputElement[] {
  return Array.from(document.body.querySelectorAll<HTMLInputElement>('.el-dialog input'))
}

async function clickDialogButton(text: string) {
  const btn = Array.from(document.body.querySelectorAll('.el-dialog__footer button')).find(
    (item) => (item.textContent ?? '').trim() === text
  )
  if (!btn) throw new Error(`未找到弹窗按钮: ${text}`)
  await new DOMWrapper(btn).trigger('click')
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
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
  installAdapter()
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper, .el-dialog').forEach((node) => node.remove())
  vi.restoreAllMocks()
})

/* ================================================================== 一、纯函数空串防御 */

describe('T-0066 useStoreRecord.toCount：Jackson null -> "" 空串防御', () => {
  it('空串 / null / undefined / 非数字一律归零，不产生 NaN', () => {
    expect(toCount('')).toBe(0)
    expect(toCount(null)).toBe(0)
    expect(toCount(undefined)).toBe(0)
    expect(toCount('abc')).toBe(0)
  })

  it('数值与数字字符串正常转换，负值保留（退货记录 num 为负）', () => {
    expect(toCount(10)).toBe(10)
    expect(toCount('12')).toBe(12)
    expect(toCount(-3)).toBe(-3)
    expect(toCount('-3')).toBe(-3)
    expect(toCount('3.5')).toBe(3.5)
  })
})

/* ================================================================== 二、退货编辑弹窗 */

describe('T-0066 StoreRecordReturnDialog：全字段重置与空串上限', () => {
  const rowA = {
    inStoreId: 9,
    goodsId: 55,
    goodsName: '沥青',
    num: 10,
    returnNum: 3,
    unit: '吨'
  }
  const rowB = {
    inStoreId: 20,
    goodsId: 66,
    goodsName: '水泥',
    num: 8,
    returnNum: '',
    unit: '袋'
  }

  it('重开弹窗全量重置：换行后不残留上一条记录的数量、备注与主键', async () => {
    const wrapper = mount(StoreRecordReturnDialog, {
      props: { modelValue: false, mode: 'in', row: rowA },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    // 第一条记录：填写退货数量与备注
    await new DOMWrapper(dialogInputs()[1]).setValue('5')
    await new DOMWrapper(dialogInputs()[2]).setValue('第一次退货')
    await flushPromises()

    // 关闭后换一行重新打开
    await wrapper.setProps({ modelValue: false })
    await wrapper.setProps({ row: rowB, modelValue: true })
    await flushPromises()
    const nextInputs = dialogInputs()
    // 商品名称取自行数据，退货数量与备注必须为空
    expect(nextInputs[0].value).toBe('水泥')
    expect(nextInputs[1].value).toBe('')
    expect(nextInputs[2].value).toBe('')
    wrapper.unmount()
  })

  it('returnNum 为空串时可退数量仍按原数量计算（旧 num + "" 会拼出字符串上限）', async () => {
    const wrapper = mount(StoreRecordReturnDialog, {
      props: { modelValue: false, mode: 'in', row: rowB },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    const numInput = dialogInputs()[1]
    // 上限提示为 1~8袋，而非旧实现的字符串拼接结果
    expect(numInput.placeholder).toBe('退货数量应为 1~8袋')
    await new DOMWrapper(numInput).setValue('5')
    await new DOMWrapper(dialogInputs()[2]).setValue('退货说明')
    await clickDialogButton('确定')
    const events = wrapper.emitted('confirm')
    expect(events?.length).toBe(1)
    expect(events?.[0][0]).toMatchObject({
      goodsId: 66,
      inStoreId: 20,
      goodsName: '水泥',
      num: '5',
      remark: '退货说明'
    })
    wrapper.unmount()
  })

  it('原数量为空串时可退上限为 0，任意退货数量均被拦截', async () => {
    const wrapper = mount(StoreRecordReturnDialog, {
      props: {
        modelValue: false,
        mode: 'in',
        row: { inStoreId: 30, goodsName: '砂', num: '', returnNum: '', unit: '方' }
      },
      ...mountOptions()
    })
    await wrapper.setProps({ modelValue: true })
    await flushPromises()
    await new DOMWrapper(dialogInputs()[1]).setValue('1')
    await new DOMWrapper(dialogInputs()[2]).setValue('退货说明')
    await clickDialogButton('确定')
    expect(wrapper.emitted('confirm')).toBeUndefined()
    expect(ElMessage.error).toHaveBeenCalled()
    wrapper.unmount()
  })
})

/* ================================================================== 三、退货数量角标 */

describe('T-0066 StoreRecordView：退货数量角标语义（旧 returnNum != ""）', () => {
  async function mountWithReturnNum(returnNum: number | string) {
    installAdapter({
      '/drp/instore/info': () => ok(page([{ inStoreId: 9, goodsName: '沥青', num: 10, returnNum }]))
    })
    const wrapper = mount(StoreRecordView, mountOptions())
    await flushPromises()
    return wrapper
  }

  it('returnNum 为 0 或空串时不渲染角标、不可点击', async () => {
    for (const value of [0, '']) {
      const wrapper = await mountWithReturnNum(value)
      expect(wrapper.find('.return-link').exists()).toBe(false)
      expect(wrapper.text()).toContain('10')
      wrapper.unmount()
    }
  })

  it('returnNum 为负值（后端退货记录 num 取负）时渲染角标且可点击', async () => {
    const wrapper = await mountWithReturnNum(-3)
    const link = wrapper.find('.return-link')
    expect(link.exists()).toBe(true)
    expect(link.text()).toBe('10(-3)')
    await link.trigger('click')
    await flushPromises()
    expect(captured.some((item) => item.url === '/drp/instore/getReturnInfo')).toBe(true)
    wrapper.unmount()
  })
})

/* ================================================================== 四、材料类别编辑弹窗 */

describe('T-0066 MaterialCategoryTreePanel：编辑草稿不残留', () => {
  it('取消编辑后树节点名称不变，重新打开新增弹窗输入为空', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    // 选中叶子节点后点编辑
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const nameInput = document.body.querySelector('.el-dialog input') as HTMLInputElement
    expect(nameInput.value).toBe('路面材料')
    // 修改名称后取消：不得写回树节点
    await new DOMWrapper(nameInput).setValue('被改坏的名字')
    await flushPromises()
    await clickDialogButton('取消')
    await flushPromises()
    expect(wrapper.text()).toContain('路面材料')
    expect(wrapper.text()).not.toContain('被改坏的名字')

    // 再次打开新增弹窗，输入框必须为空（不继承上一条输入）
    await findButtonByText(wrapper, '添加顶级')?.trigger('click')
    await flushPromises()
    const addInput = document.body.querySelector('.el-dialog input') as HTMLInputElement
    expect(addInput.value).toBe('')
    wrapper.unmount()
  })

  it('编辑确认后按草稿名称调用 updateCate', async () => {
    const wrapper = mount(MaterialCategoryView, mountOptions())
    await flushPromises()
    await wrapper.findAll('.el-tree-node__content')[1].trigger('click')
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const nameInput = document.body.querySelector('.el-dialog input') as HTMLInputElement
    await new DOMWrapper(nameInput).setValue('路面新材料')
    await flushPromises()
    await clickDialogButton('确定')
    const call = captured.filter((item) => item.url === '/materialCategory/updateCate').at(-1)
    expect(call?.body).toEqual({ categoryId: 1, categoryName: '路面新材料' })
    wrapper.unmount()
  })
})

/* ================================================================== 五、供应商目录 */

describe('T-0066 MaterialSuppliersView：空态降级与载荷净化', () => {
  it('LI-172：pageList 抛错（后端缺表）时降级为空态且隐藏分页条不崩溃', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () => {
        throw new Error('BadSqlGrammarException')
      }
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    expect(wrapper.findAll('.el-table__row').length).toBe(0)
    expect(wrapper.text()).toContain('公司名称')
    expect(wrapper.find('.el-pagination').exists()).toBe(false)
    wrapper.unmount()
  })

  it('新增行保存仅提交后端契约字段，剔除 editing / isNew / index*', async () => {
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '添加供应商')?.trigger('click')
    await flushPromises()
    // 编辑态自动展开该行（旧 expandedRowKeys 语义）
    expect(wrapper.find('.el-table__expanded-cell').exists()).toBe(true)
    const companyInput = wrapper.findAll('.el-table__row input')[0]
    await companyInput.setValue('乙公司')
    await flushPromises()
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialSuppliers/editSave').at(-1)
    expect(call?.body).toEqual({
      companyName: '乙公司',
      contractName: '',
      contractTitle: '',
      contractPhone: '',
      province: '',
      city: '',
      detailedAddress: '',
      email: '',
      notes: ''
    })
    wrapper.unmount()
  })

  it('展开区备注编辑后随保存载荷提交（旧 v-model 直改 row 的等价行为）', async () => {
    installAdapter({
      '/materialSuppliers/pageList': () =>
        ok(page([{ id: 7, companyName: '甲公司', notes: '旧备注' }]))
    })
    const wrapper = mount(MaterialSuppliersView, mountOptions())
    await flushPromises()
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const notesInput = wrapper.find('.supplier-expand input')
    expect(notesInput.exists()).toBe(true)
    await notesInput.setValue('新备注')
    await flushPromises()
    await findButtonByText(wrapper, '完成')?.trigger('click')
    await flushPromises()
    const call = captured.filter((item) => item.url === '/materialSuppliers/editSave').at(-1)
    expect(call?.body).toMatchObject({ id: 7, notes: '新备注' })
    wrapper.unmount()
  })
})
