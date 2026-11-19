/**
 * T-0034 项目合同台账 —— 纯函数单元测试（中篇：查询参数组装与表单工厂）
 * 覆盖 contractQueryPure.ts：项目/合同（V1·V2）/付款/开票/归档的查询与导出参数组装、
 * cleanQueryParams 空值清洗，以及 createInitialForm 系列表单工厂全字段重置（铁律 5）。
 * 合同基础纯函数见同目录 useProjectContractPure.spec.ts；
 * 保存载荷与行装饰见同目录 contractPayloadPure.spec.ts。
 */

import { describe, it, expect } from 'vitest'
import { cleanQueryParams } from '@/modules/project-contract/composables/useProjectContractPure'
import {
  buildArchiveQueryParams,
  buildConbookQueryParams,
  buildContractExportParams,
  buildContractQueryParams,
  buildInvoiceQueryParams,
  buildProjectExportParams,
  buildProjectQueryParams,
  buildTakeQueryParams,
  createConbookEditForm,
  createContractEditForm,
  createInvoiceEditForm,
  createProjectIndexForm,
  createTakeEditForm
} from '@/modules/project-contract/composables/contractQueryPure'
import type { ConbookQueryParams, ContractExportParams } from '@/api/project/contract'

describe('查询参数组装与清洗', () => {
  it('项目查询：类别逗号拼接、去年字、日期格式化', () => {
    const form = {
      ...createProjectIndexForm(),
      projectCates: '1,2',
      bidDate: '2026年',
      startTime: '2026-01-01',
      endTime: '2026-02-01',
      projectState: '1'
    }
    const params = buildProjectQueryParams(form, 2, 20)
    expect(params).toMatchObject({
      projectCates: '1,2',
      bidDate: '2026',
      startTime: '2026-01-01',
      endTime: '2026-02-01',
      projectState: '1',
      pageNo: 2,
      pageSize: 20
    })
    const exportParams = buildProjectExportParams(form)
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams).not.toHaveProperty('pageSize')
  })

  it('V1 查询沿用路由 projectId/projectName', () => {
    const params = buildConbookQueryParams(
      { conbookId: '1', contractName: 'A', contractor: 'B' },
      1,
      10,
      { projectId: '9', projectName: '项目' }
    )
    expect(params).toMatchObject({ conbookId: '1', projectId: '9', projectName: '项目' })
  })

  it('V2 查询与导出参数', () => {
    const form = {
      projectName: '项目',
      contractNo: 'HT-1',
      contractName: '合同',
      signatory: '甲',
      contractState: '1',
      contractBigCategory: '2',
      contractCategory: '21'
    }
    expect(buildContractQueryParams(form, 1, 10)).toMatchObject({
      projectName: '项目',
      contractBigCategory: '2',
      contractCategory: '21'
    })
    const exportParams = buildContractExportParams(form)
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams.signatory).toBe('甲')
  })

  it('付款/开票查询日期转时间戳', () => {
    const take = buildTakeQueryParams(
      { payAccount: '', payPeople: '', payee: '', payDateFrom: '2026-01-01', payDateTo: '' },
      '5'
    )
    expect(take.conbookId).toBe('5')
    expect(take.payDateFrom).toBe(new Date('2026-01-01').getTime())
    expect(take.payDateTo).toBeUndefined()
    const invoice = buildInvoiceQueryParams(
      { goodsDesc: 'A', invoiceUnit: '', invoiceCate: '', invoiceDateFrom: '', invoiceDateTo: '' },
      '6'
    )
    expect(invoice.conbookId).toBe('6')
    expect(invoice.goodsDesc).toBe('A')
  })

  it('归档 state=0 必须保留', () => {
    expect(buildArchiveQueryParams(0, 1, 10)).toEqual({ state: 0, pageNo: 1, pageSize: 10 })
    expect(cleanQueryParams({ state: 0, pageNo: 1, empty: '' })).toEqual({
      state: 0,
      pageNo: 1
    })
  })

  it('cleanQueryParams 泛型化后支持具名 interface 且不返回索引签名形态（T-0068）', () => {
    const params: ConbookQueryParams = {
      conbookId: '',
      projectId: 9,
      projectName: '项目',
      pageNo: 1,
      pageSize: 10
    }
    const cleaned = cleanQueryParams(params)
    // Partial<T>：仅保留非空键，且键集合受具名 interface 约束
    expect(cleaned).toEqual({ projectId: 9, projectName: '项目', pageNo: 1, pageSize: 10 })
    expect(Object.keys(cleaned).sort()).toEqual(['pageNo', 'pageSize', 'projectId', 'projectName'])
  })

  it('V2 导出参数剔除分页且仅含后端可识别 filter', () => {
    const exportParams: ContractExportParams = buildContractExportParams({
      projectName: '项目',
      contractNo: 'HT-1',
      contractName: '合同',
      signatory: '甲',
      contractState: '1',
      contractBigCategory: '2',
      contractCategory: '21'
    })
    expect(exportParams).toEqual({
      projectName: '项目',
      contractNo: 'HT-1',
      contractName: '合同',
      signatory: '甲',
      contractState: '1',
      contractBigCategory: '2',
      contractCategory: '21'
    })
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams).not.toHaveProperty('pageSize')
    expect(exportParams).not.toHaveProperty('projectId')
  })

  it('项目导出参数同样剔除分页', () => {
    const form = { ...createProjectIndexForm(), projectName: '甲项目' }
    const exportParams = buildProjectExportParams(form)
    expect(exportParams.projectName).toBe('甲项目')
    expect(exportParams).not.toHaveProperty('pageNo')
    expect(exportParams).not.toHaveProperty('pageSize')
  })
})

describe('createInitialForm 全字段重置（弹窗重开防脏状态，铁律 5）', () => {
  const expectedContractFormKeys = [
    'contractId',
    'projectId',
    'projectName',
    'registerName',
    'contractDate',
    'modifyByName',
    'modifyTime',
    'contractBigCategory',
    'contractCategory',
    'contractName',
    'contractNo',
    'signatory',
    'signatoryPrincipal',
    'signatoryPhone',
    'taxTax',
    'contractPrice',
    'contractAppoint',
    'numTentative',
    'contractSingnDate',
    'contractOperantDate',
    'contractPeriod',
    'receiveInvoice',
    'receiveAccount',
    'receiveCount',
    'contractEnd',
    'contractRelieve',
    'confirmationLetter',
    'listingCount',
    'contractState',
    'remark'
  ]

  it('V2 表单工厂返回全部字段且均为空串', () => {
    const form = createContractEditForm()
    expect(Object.keys(form).sort()).toEqual([...expectedContractFormKeys].sort())
    Object.values(form).forEach((value) => expect(value).toBe(''))
  })

  it('V2 表单工厂每次返回全新对象（严禁返回共享引用导致跨弹窗污染）', () => {
    const first = createContractEditForm()
    first.contractName = '脏数据'
    expect(createContractEditForm().contractName).toBe('')
  })

  it('V1/付款/开票/项目表单工厂字段齐全且全空', () => {
    expect(Object.keys(createConbookEditForm()).sort()).toEqual(
      [
        'conbookId',
        'projectId',
        'projectName',
        'contractName',
        'contractNo',
        'contractPrice',
        'contractDate',
        'contractDuration',
        'contractPlace',
        'contractor',
        'payment',
        'settlePrice',
        'remark'
      ].sort()
    )
    expect(Object.values(createConbookEditForm()).every((value) => value === '')).toBe(true)
    expect(Object.values(createTakeEditForm()).every((value) => value === '')).toBe(true)
    expect(Object.values(createInvoiceEditForm()).every((value) => value === '')).toBe(true)
    expect(Object.values(createProjectIndexForm()).every((value) => value === '')).toBe(true)
  })
})
