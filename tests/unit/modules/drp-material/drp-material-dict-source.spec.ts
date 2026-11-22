/**
 * F-002 分片 B2 回归单测：进销存物资模块 3 处自定义字典源断言
 *
 * 验证下列 3 处 `entrepot` 仓库字典全部走自定义字典 `/custom/dict/getDictValByKeyCode`
 * （`getCustomDictValByKeyCodeApi`），严禁回退为系统字典 `sm`：
 * 1. GoodsEditDialog.vue
 * 2. GoodsBaseAddView.vue
 * 3. GoodsEditView.vue
 */
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import * as dictApi from '@/api/sys/dict'
import * as drpApi from '@/api/drp-material'
import { clearDictCache } from '@/components/dict/useDict'
import GoodsEditDialog from '@/modules/drp-material/components/GoodsEditDialog.vue'
import GoodsBaseAddView from '@/modules/drp-material/views/GoodsBaseAddView.vue'
import GoodsEditView from '@/modules/drp-material/views/GoodsEditView.vue'

let customDictSpy: MockInstance<typeof dictApi.getCustomDictValByKeyCodeApi>
let smDictSpy: MockInstance<typeof dictApi.getSmDictValByKeyCodeApi>

beforeEach(() => {
  clearDictCache()
  customDictSpy = vi
    .spyOn(dictApi, 'getCustomDictValByKeyCodeApi')
    .mockResolvedValue([{ keyValue: 'A01', valueName: '一号仓库' }])
  smDictSpy = vi.spyOn(dictApi, 'getSmDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(drpApi, 'fetchGoodsTypeTreeApi').mockResolvedValue({
    typeId: 0,
    typeName: '物资类别',
    subTypes: []
  })
  vi.spyOn(drpApi, 'fetchInStoreOperatorApi').mockResolvedValue([])
  vi.spyOn(drpApi, 'pageGoodsbaseInfoApi').mockResolvedValue({
    list: [],
    total: 0,
    pageNum: 1,
    pageSize: 10,
    pages: 1
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  clearDictCache()
})

describe('F-002 分片 B2：drp-material 3 处 entrepot 自定义字典源回归断言', () => {
  it('GoodsEditDialog 使用 custom 源拉取 entrepot 字典', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('entrepot')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('GoodsBaseAddView 使用 custom 源拉取 entrepot 字典', async () => {
    const wrapper = mount(GoodsBaseAddView, {
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('entrepot')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('GoodsEditView 使用 custom 源拉取 entrepot 字典', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/drp/goodsEdit', component: GoodsEditView },
        { path: '/drp/goodsbaseadd', component: { template: '<div />' } }
      ]
    })
    await router.push('/drp/goodsEdit')
    await router.isReady()

    const wrapper = mount(GoodsEditView, {
      global: { plugins: [ElementPlus, router] }
    })
    await flushPromises()

    expect(customDictSpy).toHaveBeenCalledWith('entrepot')
    expect(smDictSpy).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
