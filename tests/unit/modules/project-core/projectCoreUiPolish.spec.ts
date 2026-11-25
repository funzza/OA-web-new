/**
 * W3-06 分片 A（project-core）P1/P2 修复回归单测
 * 覆盖：
 * - P1-2：formStyles.scss 标签宽度 208px + 日期控件撑满、SubItemBasicInfo 日期控件撑满；
 * - P1-4：7 处实心绿/橙按钮澄空化统一（全模块 0 处 type="success" / type="warning"）；
 * - P1-5：9 处旧分页去除 prev-text/next-text 统一标准箭头分页（无 sizes，保 pageSize 与回调契约）；
 * - P2-3：ProjectDetailView / ProjectEditView 顶部「返回」次按钮与历史栈/兜底跳转。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElPagination } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { httpClient } from '@/core/http'
import { permissionDirective } from '@/core/permission'
import * as projectCoreApi from '@/api/project/core'
import * as dictApi from '@/api/sys/dict'
import * as areaApi from '@/api/system/entConfig'
import { projectCoreRoutes } from '@/modules/project-core/routes'
import ProjectListTable from '@/modules/project-core/components/list/ProjectListTable.vue'
import ProjectDetailView from '@/modules/project-core/views/ProjectDetailView.vue'
import ProjectEditView from '@/modules/project-core/views/ProjectEditView.vue'
import ProjectPersonTable from '@/modules/project-core/components/form/ProjectPersonTable.vue'
import {
  resetPlatformAdaptersForTest,
  setupPlatformTestSpies,
  type PlatformTestSpies
} from '../../../helpers/platformStubs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
function findProjectRoot(start: string): string {
  let current = start
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(current, 'package.json'))) return current
    current = path.dirname(current)
  }
  return start
}
const PROJECT_ROOT = findProjectRoot(HERE)
const MODULE_SRC = path.join(PROJECT_ROOT, 'src/modules/project-core')

function walkFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) result.push(...walkFiles(fullPath))
    else result.push(fullPath)
  }
  return result
}

function installAdapter(): void {
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    const empty = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const response = {
      data: { code: 0, data: { ...empty, pageInfo: empty } },
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
    return response as AxiosResponse
  }
}

function createTestRouter(initial: string): Router {
  const router = createRouter({ history: createMemoryHistory(), routes: projectCoreRoutes })
  router.push(initial)
  return router
}

let platformSpies: PlatformTestSpies

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
  platformSpies = setupPlatformTestSpies()
  vi.spyOn(dictApi, 'getCustomDictValByKeyCodeApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listProvinceApi').mockResolvedValue([])
  vi.spyOn(areaApi, 'listSubAreaApi').mockResolvedValue([])
})

afterEach(() => {
  resetPlatformAdaptersForTest()
  vi.restoreAllMocks()
})

describe('W3-06 project-core P1-2 / P1-4 / P1-5 静态与组件契约回归', () => {
  it('P1-2：表单标签宽度为 208px 且表单/分项日期框撑满列宽', () => {
    const formStyles = fs.readFileSync(
      path.join(MODULE_SRC, 'components/form/formStyles.scss'),
      'utf8'
    )
    expect(formStyles).toContain('flex: 0 0 208px;')
    expect(formStyles).toMatch(/\.project-form-control\s+:deep\(\.el-date-editor\.el-input\)/)
    expect(formStyles).toContain('width: 100%;')

    const subItemBasic = fs.readFileSync(
      path.join(MODULE_SRC, 'components/subitem/SubItemBasicInfo.vue'),
      'utf8'
    )
    expect(subItemBasic).toMatch(/\.subitem-basic-info\s+:deep\(\.el-date-editor\.el-input\)/)
  })

  it('P1-4：project-core 模块零实心绿/橙按钮（type="success" / type="warning"）', () => {
    const vueFiles = walkFiles(MODULE_SRC).filter((file) => file.endsWith('.vue'))
    expect(vueFiles.length).toBeGreaterThan(20)
    for (const file of vueFiles) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${file} 仍残留 type="success"`).not.toContain('type="success"')
      expect(content, `${file} 仍残留 type="warning"`).not.toContain('type="warning"')
    }
  })

  it('P1-5：9 处分页全部去除 prev-text/next-text，统一标准箭头且未擅增 sizes', () => {
    const paginationFiles = [
      'components/list/ProjectListTable.vue',
      'views/ProjectDetailIndexView.vue',
      'components/detail/ProjectDetailContractTable.vue',
      'components/detail/ProjectDetailLedgerTable.vue',
      'components/detail/ProjectDetailSimpleTable.vue',
      'components/detail/MaterialsWindowDialog.vue',
      'components/subitem/SubItemBillOfMaterials.vue',
      'components/subitem/SubItemContract.vue',
      'components/subitem/SubItemCostWorkTable.vue'
    ]
    for (const relPath of paginationFiles) {
      const content = fs.readFileSync(path.join(MODULE_SRC, relPath), 'utf8')
      expect(content, `${relPath} 未设置标准分页 layout`).toContain(
        'layout="total, prev, pager, next, jumper"'
      )
      expect(content, `${relPath} 仍残留 prev-text`).not.toContain('prev-text=')
      expect(content, `${relPath} 仍残留 next-text`).not.toContain('next-text=')
      expect(content, `${relPath} 不应擅增 sizes`).not.toMatch(/layout="[^"]*sizes[^"]*"/)
    }
  })

  it('P1-5：ProjectListTable 标准箭头分页保持 pageSize=10 与 page-change 回调契约', async () => {
    const wrapper = mount(ProjectListTable, {
      props: { list: [], total: 30, pageNo: 1, pageSize: 10 },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const pager = wrapper.findComponent(ElPagination)
    expect(pager.exists()).toBe(true)
    expect(pager.props('layout')).toBe('total, prev, pager, next, jumper')
    expect(pager.props('pageSize')).toBe(10)
    expect(wrapper.text()).not.toContain('上页')
    expect(wrapper.text()).not.toContain('下页')
    pager.vm.$emit('current-change', 2)
    expect(wrapper.emitted('page-change')).toEqual([[2]])
    wrapper.unmount()
  })
})

describe('W3-06 project-core P2-3 顶部返回按钮（平台 navigateBack 收口）', () => {
  it('ProjectDetailView 顶部渲染返回次按钮，点击经 navigateBack 回退并携带项目列表兜底', async () => {
    vi.spyOn(projectCoreApi, 'getProjectApi').mockResolvedValue({
      projectBase: { projectId: '1001', projectName: '返回测试项目' },
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    vi.spyOn(projectCoreApi, 'getProjectFrozenDataApi').mockResolvedValue({
      frozenNum: 0,
      frozenAccount: 0
    })
    vi.spyOn(projectCoreApi, 'getProjectOutputStatApi').mockResolvedValue({
      output: '',
      metering: '',
      realrojectfunds: ''
    })
    const router = createTestRouter('/project/detail?projectId=1001&isScan=1')
    await router.isReady()

    const wrapper = mount(ProjectDetailView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()

    const backBtn = wrapper.findAll('.detail-actions button').find((btn) => btn.text() === '返回')
    expect(backBtn, 'ProjectDetailView 顶部缺少返回按钮').toBeTruthy()
    await backBtn!.trigger('click')
    await flushPromises()
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledTimes(1)
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(router, {
      path: '/project/index',
      query: { type: '1' }
    })
    wrapper.unmount()
  })

  it('ProjectEditView 顶部渲染返回次按钮，点击经 navigateBack 回退并携带项目列表兜底', async () => {
    const router = createTestRouter('/project/edit')
    await router.isReady()

    const wrapper = mount(ProjectEditView, {
      global: { plugins: [ElementPlus, router], directives: { permission: permissionDirective } }
    })
    await flushPromises()

    const backBtn = wrapper
      .findAll('.project-edit-actions button')
      .find((btn) => btn.text() === '返回')
    expect(backBtn, 'ProjectEditView 顶部缺少返回按钮').toBeTruthy()
    await backBtn!.trigger('click')
    await flushPromises()
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledTimes(1)
    expect(platformSpies.navigation.navigateBack).toHaveBeenCalledWith(router, {
      path: '/project/index',
      query: { type: '1' }
    })
    wrapper.unmount()
  })
})

describe('T-0086 SEC-036：ProjectPersonTable 只读 PII 脱敏与编辑态原值保护', () => {
  const sampleRows = [
    {
      personName: '张工',
      relaPhone: '13912345678',
      inTime: '2026-01-01',
      outTime: '',
      receivableSalary: '18000',
      finalSalary: '16500',
      salary: '16500'
    }
  ]

  it('只读态默认脱敏手机号与三类薪资，点击显隐键可切换明文', async () => {
    const wrapper = mount(ProjectPersonTable, {
      props: { modelValue: sampleRows, readonly: true },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    const text = wrapper.text()
    expect(text).toContain('139****5678')
    expect(text).not.toContain('13912345678')
    expect(text).toContain('****')
    expect(text).not.toContain('18000')
    expect(text).not.toContain('16500')

    const toggles = wrapper.findAll('.oa-sensitive-toggle')
    expect(toggles).toHaveLength(4)
    await toggles[0].trigger('click')
    expect(wrapper.text()).toContain('13912345678')
    await toggles[1].trigger('click')
    expect(wrapper.text()).toContain('18000')
    wrapper.unmount()
  })

  it('编辑态维持原值 v-model 直绑，严禁注入任何脱敏掩码', async () => {
    const wrapper = mount(ProjectPersonTable, {
      props: { modelValue: sampleRows, readonly: false },
      global: { plugins: [ElementPlus] }
    })
    await flushPromises()
    expect(wrapper.findAll('.oa-sensitive-text')).toHaveLength(0)
    const values = wrapper
      .findAll('input')
      .map((input) => (input.element as HTMLInputElement).value)
    expect(values).toContain('13912345678')
    expect(values).toContain('18000')
    expect(values).toContain('16500')
    wrapper.unmount()
  })
})
