/**
 * T-0066 返工项 1/2 专项单测（Slice B 独占文件）
 *
 * 覆盖外部审查退回的 2 项 P1 缺陷：
 * 1. 返工项 1（GoodsTypeSettingsView.vue 取消编辑残留脏改名）：
 *    旧实现以可写 computed selectedMenuTypeName 直接原地改写树节点
 *    selectedMenu.typeName（复刻旧前端 GoodsTypeSetting.vue:30
 *    `v-model="selectedMenu && selectedMenu.typeName"` 缺陷），改名后点「取消」
 *    关闭弹窗，树节点与后续重开「编辑 / 添加子级」标题均残留未保存的脏改名；
 *    现统一为 typeNameDraft 草稿 ref（与同卡 MaterialCategoryTreePanel.vue 的
 *    editorName 草稿修复保持全卡一致风格）。
 * 2. 返工项 2（GoodsEditDialog.vue 弹窗重开残留展开态）：
 *    旧代码仅 add 分支调 resetForm()（含 treeVisible=false），edit/check 分支
 *    未重置 treeVisible 且 watch 未加 { immediate: true }；新增态点开类别
 *    下拉树取消后，再点行「编辑」重开时类别树浮层仍残留展开。现打开时先
 *    无条件全量重置再按 edit/check 回填。
 *
 * 全部接口经 axios adapter 离线 mock，不依赖真实后端（D19）。
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, DOMWrapper } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { clearDictCache } from '@/components/dict/useDict'
import type { GoodsTypeNode } from '@/api/drp-material'
import DrpGoodsTypeTreePanel from '@/modules/drp-material/components/DrpGoodsTypeTreePanel.vue'
import GoodsTypeSettingsView from '@/modules/drp-material/views/GoodsTypeSettingsView.vue'
import GoodsEditDialog from '@/modules/drp-material/components/GoodsEditDialog.vue'

/* ------------------------------------------------------------------ 共享工具 */

type RouteHandler = (config: InternalAxiosRequestConfig) => unknown

function ok<T>(data: T) {
  return { code: 0, data }
}

/** 默认路由表：物资类别树 + 仓库字典 + 经办人（与 drp-goods-views.spec.ts 同源） */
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
  '/drp/goodsbase/info': () => ok({ list: [], total: 0, pageNum: 1, pageSize: 10, pages: 1 })
}

function installAdapter(routes: Record<string, RouteHandler> = {}) {
  const merged = { ...DEFAULT_ROUTES, ...routes }
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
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

function findButtonByText(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/** 弹窗内 input 列表（OaDialog 默认 teleport 至 document.body） */
function dialogInputs(): HTMLInputElement[] {
  return Array.from(document.body.querySelectorAll<HTMLInputElement>('.el-dialog input'))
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

/** 树节点标题文本（DrpGoodsTypeTreePanel 渲染 data.title || data.typeName） */
function treeNodeTexts(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll('.tree-node').map((item) => item.text())
}

/**
 * 树数据中指定主键节点的 typeName（el-tree node-click 回传的即树数据对象引用，
 * 旧可写 computed 的原地改写会直接污染该对象；渲染层 title 为加载时快照，
 * 故必须直接断言节点对象字段）
 */
function treeNodeTypeName(wrapper: ReturnType<typeof mount>, typeId: number | string): string {
  const treeData = wrapper.findComponent(DrpGoodsTypeTreePanel).props('treeData') as GoodsTypeNode[]
  const node = treeData.find((item) => String(item.typeId) === String(typeId))
  return node?.typeName ?? ''
}

/** 选中指定名称的树节点（typeId > 0 才可选，旧 treeSel 语义） */
async function selectTreeNode(wrapper: ReturnType<typeof mount>, name: string) {
  const node = wrapper.findAll('.el-tree-node__content').find((item) => item.text().trim() === name)
  if (!node) throw new Error(`未找到树节点: ${name}`)
  await node.trigger('click')
  await flushPromises()
}

/** 打开弹窗：切换 modelValue，确保 watch 的重置/回填逻辑生效 */
async function openDialog(wrapper: ReturnType<typeof mount>, props: Record<string, unknown> = {}) {
  await wrapper.setProps({ modelValue: true, ...props })
  await flushPromises()
}

/** 进入编辑态并写入未保存的脏改名后取消（返工项 1 的共同前置） */
async function dirtyNameThenCancel(wrapper: ReturnType<typeof mount>) {
  await findButtonByText(wrapper, '编辑')?.trigger('click')
  await flushPromises()
  await new DOMWrapper(dialogInputs()[0] as HTMLInputElement).setValue('沥青（脏改名）')
  await flushPromises()
  await clickDialogButton('取消')
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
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

/* ================================================================== 返工项 1 */

describe('T-0066 返工项 1：物资类别编辑弹窗取消不残留脏改名', () => {
  it('编辑态改写名称后点取消，树节点 typeName 不被污染', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await selectTreeNode(wrapper, '沥青')
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    // 编辑态回显真实名称
    expect(dialogInputs()[0]?.value).toBe('沥青')
    await new DOMWrapper(dialogInputs()[0] as HTMLInputElement).setValue('沥青（脏改名）')
    await flushPromises()
    await clickDialogButton('取消')
    await flushPromises()
    // 树节点对象上的 typeName 不得被未保存草稿污染（旧可写 computed 原地改写节点）
    expect(treeNodeTypeName(wrapper, 1)).toBe('沥青')
    // 渲染层同样保持真实名称
    expect(treeNodeTexts(wrapper)).toContain('沥青')
    wrapper.unmount()
  })

  it('取消后重开「编辑」回显真实名称', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await selectTreeNode(wrapper, '沥青')
    await dirtyNameThenCancel(wrapper)
    await findButtonByText(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    expect(dialogInputs()[0]?.value).toBe('沥青')
    wrapper.unmount()
  })

  it('取消后重开「添加子级」名称为空且标题回显真实上级', async () => {
    const wrapper = mount(GoodsTypeSettingsView, mountOptions())
    await flushPromises()
    await selectTreeNode(wrapper, '沥青')
    await dirtyNameThenCancel(wrapper)
    await findButtonByText(wrapper, '添加子级')?.trigger('click')
    await flushPromises()
    expect(dialogInputs()[0]?.value).toBe('')
    const headerText = document.body.querySelector('.el-dialog__header')?.textContent ?? ''
    expect(headerText).toContain('上级类型：沥青')
    // 标题不得残留未保存的脏改名
    expect(headerText).not.toContain('脏改名')
    wrapper.unmount()
  })
})

/* ================================================================== 返工项 2 */

describe('T-0066 返工项 2：GoodsEditDialog 编辑态重开不残留类别树浮层', () => {
  it('新增态点开类别下拉树取消后，编辑态重开浮层不残留展开', async () => {
    const wrapper = mount(GoodsEditDialog, {
      props: { modelValue: false, mode: 'add', row: null },
      ...mountOptions()
    })
    // 新增态打开并点开类别下拉树（浮层展开态残留的旧缺陷前置）
    await openDialog(wrapper)
    await new DOMWrapper(document.body.querySelector('.category-text') as HTMLElement).trigger(
      'click'
    )
    await flushPromises()
    expect(document.body.querySelector('.tree-box')).toBeTruthy()

    // 取消关闭：浮层展开态残留在组件内（旧代码 edit 分支不重置 treeVisible）
    await wrapper.setProps({ modelValue: false })
    await flushPromises()

    // 切编辑态重开：类别字段仍在，但浮层不得残留展开（treeVisible 已无条件复位）
    await openDialog(wrapper, {
      mode: 'edit',
      row: { goodsId: 42, goodsName: '沥青', price: 100, num: 5, unit: '吨', remark: '旧备注' }
    })
    expect(document.body.querySelector('.category-text')).toBeTruthy()
    expect(document.body.querySelector('.tree-box')).toBeFalsy()
    // 全量重置后的 edit 回填不受影响
    expect(dialogInputs().find((item) => item.placeholder === '请输入物资名称')?.value).toBe('沥青')
    wrapper.unmount()
  })
})
