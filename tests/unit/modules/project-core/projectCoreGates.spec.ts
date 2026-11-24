/**
 * T-0032/T-0067 在建项目核心接口契约与静态回归门禁单元测试
 * 覆盖：/project/build/*、财务/台账、基本信息、成本工作表、材料清单、子页签合同的
 * HTTP 方法/路径/请求参数与请求体；LI-111③ 主材弹窗 typeName -> metericalType 映射；
 * LI-024 旧组件/明文 token/手写 Blob 回归；D18 单文件 ≤400 行门禁。
 * 全部接口经 mock，不依赖真实后端（D19）。
 * 说明：本文件自 projectCoreViews.spec.ts 迁出「纯接口契约 + 静态回归门禁」用例，
 * 使视图行为单测（挂载/重置/空串防御）与门禁用例各自满足单文件 ≤400 行要求。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { httpClient } from '@/core/http'
import { createPinia, setActivePinia } from 'pinia'
import * as projectCoreApi from '@/api/project/core'
import type { ProjectMaterialWindowRequest } from '@/api/project/core'
import type { ProjectBillMaterialQuery } from '@/api/project/coreTypes'
import { asDirtyBackendPayload } from '../../../helpers/api-mocks'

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
const API_PROJECT_SRC = path.join(PROJECT_ROOT, 'src/api/project')

interface CapturedRequest {
  url: string
  method: string
  params: unknown
  body: unknown
}
const captured: CapturedRequest[] = []

function ok<T>(data: T) {
  return { code: 0, data }
}
function parseBody(raw: unknown): unknown {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      return raw
    }
  }
  return raw
}
function installAdapter(): void {
  captured.length = 0
  httpClient.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
    captured.push({
      url: config.url ?? '',
      method: (config.method ?? 'get').toUpperCase(),
      params: config.params,
      body: parseBody(config.data)
    })
    const empty = { list: [], total: 0, pageNo: 1, pageSize: 10, pages: 0 }
    const response = {
      data: ok({ ...empty, pageInfo: empty }),
      status: 200,
      statusText: 'OK',
      headers: {},
      config
    }
    return response as AxiosResponse
  }
}
function lastRequest(): CapturedRequest {
  return captured[captured.length - 1]
}

beforeEach(() => {
  setActivePinia(createPinia())
  installAdapter()
})
afterEach(() => {
  vi.restoreAllMocks()
})

describe('T-0067 接口契约', () => {
  it('在建项目核心接口方法与路径', async () => {
    await projectCoreApi.getProjectApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/get',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.saveProjectApi({
      projectBase: {},
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    expect(lastRequest()).toMatchObject({ url: '/project/build/save', method: 'POST' })
    await projectCoreApi.updateProjectApi({
      projectBase: {},
      projectManagePersons: [],
      projectPriceChanges: [],
      outputLists: [],
      materialCostLists: [],
      atts: []
    })
    expect(lastRequest()).toMatchObject({ url: '/project/build/update', method: 'POST' })
    await projectCoreApi.removeProjectApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/remove',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.removeBatchProjectApi([1001, 1002])
    expect(lastRequest()).toMatchObject({
      url: '/project/build/removeBatch',
      method: 'POST',
      body: [1001, 1002]
    })
    await projectCoreApi.getProjectFrozenDataApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getFrozenData',
      method: 'GET',
      params: { projectId: '1001' }
    })
    await projectCoreApi.getProjectOutputStatApi({ projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/build/getOutputStat', method: 'GET' })
    await projectCoreApi.getProjectAllDataApi({ pageNo: 1, pageSize: 5, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/build/getProjectAllData', method: 'POST' })
    await projectCoreApi.getProjectWindowDataApi({ projectId: '1001', contractBigCategory: 1 })
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getWindowData',
      method: 'POST',
      body: { projectId: '1001', contractBigCategory: 1 }
    })
    await projectCoreApi.listProjectRecApi('1001')
    expect(lastRequest()).toMatchObject({ url: '/project/build/listProjectRec', method: 'GET' })
    await projectCoreApi.getProjectRecApi('2002')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getProjectRec',
      method: 'POST',
      params: { seqId: '2002' }
    })
    await projectCoreApi.listProjectProcApi('1001')
    expect(lastRequest()).toMatchObject({
      url: '/project/build/listBidProc',
      method: 'GET',
      params: { projectId: '1001' }
    })
  })

  it('LI-111③：材料弹窗 typeName 映射为后端 metericalType', async () => {
    await projectCoreApi.getProjectMaterialWindowApi({
      projectId: '1001',
      typeName: '沥青',
      pageNo: 1,
      pageSize: 5
    })
    expect(lastRequest()).toMatchObject({
      url: '/project/build/getMaterialWindow',
      method: 'POST',
      body: { projectId: '1001', metericalType: '沥青', pageNo: 1, pageSize: 5 }
    })
    // 真实请求体类型收口（ProjectMaterialWindowRequest）：typeName 已被 API 层映射掉，
    // 严禁再用弱类型字典/索引签名断言蒙混编译器
    const body = lastRequest().body as ProjectMaterialWindowRequest
    expect(Reflect.get(body, 'typeName')).toBeUndefined()
  })

  it('财务/台账/基本信息/成本/材料/合同接口契约', async () => {
    await projectCoreApi.pageProjectDepositApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/finance/pageDeposit', method: 'POST' })
    await projectCoreApi.pageProjectAccountApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/finance/pageAccount', method: 'POST' })
    await projectCoreApi.pageProjectContractApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/contract/pageContract', method: 'POST' })
    await projectCoreApi.pageProjectInvoiceApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/invoice/getInvoice', method: 'POST' })
    await projectCoreApi.pageProjectGoodsPurApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/project/goosPur/pageGoodsPur', method: 'POST' })
    await projectCoreApi.getProjectFormInfoApi('1001')
    expect(lastRequest()).toMatchObject({ url: '/project/detail/get/formInfo', method: 'GET' })
    await projectCoreApi.updateProjectFormInfoApi({ projectId: '1001', projectName: '测试' })
    expect(lastRequest()).toMatchObject({ url: '/project/detail/update/formInfo', method: 'POST' })
    await projectCoreApi.pageProjectCostWorkApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/billOfCostExcel/pageList', method: 'POST' })
    await projectCoreApi.saveProjectCostRowApi({ seqId: '', projectId: '1001' })
    expect(lastRequest()).toMatchObject({ url: '/billOfCostExcel/addRow', method: 'POST' })
    await projectCoreApi.deleteProjectCostRowApi('3003')
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/deleteRow',
      method: 'POST',
      body: 3003
    })
    await projectCoreApi.pageProjectBillMaterialApi({ pageNo: 1, pageSize: 10, projectId: '1001' })
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/billOfMaterialPageList',
      method: 'POST'
    })
    await projectCoreApi.pageProjectBillMaterialGroupApi({
      pageNo: 1,
      pageSize: 10,
      projectId: '1001'
    })
    expect(lastRequest()).toMatchObject({
      url: '/billOfCostExcel/billOfMaterialGroup',
      method: 'POST'
    })
    await projectCoreApi.pageProjectSubItemContractApi({
      pageNo: 1,
      pageSize: 10,
      projectId: '1001'
    })
    expect(lastRequest()).toMatchObject({ url: '/busi/pccrecord/getContractList', method: 'POST' })
  })

  it('SEC-400：材料清单 sortBy/sortOrder 严格枚举白名单校验与非法注入拦截', async () => {
    await projectCoreApi.pageProjectBillMaterialApi({
      pageNo: 1,
      pageSize: 10,
      projectId: '1001',
      sortBy: 'quantityMaterial',
      sortOrder: 'DESC'
    })
    expect(lastRequest().body).toMatchObject({
      sortBy: 'quantityMaterial',
      sortOrder: 'DESC'
    })

    const prevCount = captured.length
    expect(() =>
      projectCoreApi.pageProjectBillMaterialApi(
        asDirtyBackendPayload<ProjectBillMaterialQuery>({
          pageNo: 1,
          pageSize: 10,
          projectId: '1001',
          sortBy: 'quantityMaterial',
          sortOrder: 'DESC; DROP TABLE project_work_items'
        })
      )
    ).toThrow(/sortOrder/)
    expect(() =>
      projectCoreApi.pageProjectBillMaterialGroupApi(
        asDirtyBackendPayload<ProjectBillMaterialQuery>({
          pageNo: 1,
          pageSize: 10,
          projectId: '1001',
          sortBy: 'invalidCol',
          sortOrder: 'ASC'
        })
      )
    ).toThrow(/sortBy/)
    expect(captured.length).toBe(prevCount)
  })
})

describe('T-0067 LI-024 / LI-111 回归与 D18 行数门禁', () => {
  function walkFiles(dir: string): string[] {
    const result: string[] = []
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name)
      if (entry.isDirectory()) result.push(...walkFiles(fullPath))
      else result.push(fullPath)
    }
    return result
  }

  it('全模块无 vue-datepicker-local、无 window.open 明文 token、无视图手写 Blob', () => {
    const files = walkFiles(MODULE_SRC).filter((file) => /\.(vue|ts)$/.test(file))
    expect(files.length).toBeGreaterThan(20)
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8')
      expect(content, `${file} 仍使用 vue-datepicker-local`).not.toContain('vue-datepicker-local')
      expect(content, `${file} 存在 window.open 明文 token`).not.toMatch(
        /window\.open\([^)]*token=/
      )
      expect(content, `${file} 视图手写 new Blob`).not.toContain('new Blob(')
    }
  })

  it('材料弹窗绑定 typeName，API 层映射 metericalType', () => {
    const dialog = fs.readFileSync(
      path.join(MODULE_SRC, 'components/detail/MaterialsWindowDialog.vue'),
      'utf8'
    )
    expect(dialog).toContain('v-model="param.typeName"')
    expect(dialog).toContain('typeName: param.typeName')
    const api = fs.readFileSync(path.join(API_PROJECT_SRC, 'core.ts'), 'utf8')
    expect(api).toContain('payload.metericalType = params.typeName')
  })

  it('src/modules/project-core 与 src/api/project/core*.ts 全部文件去空行/注释 ≤400 行', () => {
    const files = [
      ...walkFiles(MODULE_SRC),
      ...fs.readdirSync(API_PROJECT_SRC).map((name) => path.join(API_PROJECT_SRC, name))
    ].filter((file) => /\.(vue|ts)$/.test(file))
    for (const file of files) {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
      let effective = 0
      let inBlock = false
      for (const line of lines) {
        const trimmed = line.trim()
        if (inBlock) {
          if (trimmed.includes('*/')) inBlock = false
          continue
        }
        if (trimmed.startsWith('/*')) {
          if (!trimmed.includes('*/')) inBlock = true
          continue
        }
        if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('<!--')) continue
        effective += 1
      }
      expect(effective, `${file} 有效行数 ${effective} > 400`).toBeLessThanOrEqual(400)
    }
  })
})
