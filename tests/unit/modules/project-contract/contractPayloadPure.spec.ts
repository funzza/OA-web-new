/**
 * T-0034 项目合同台账 —— 纯函数单元测试（下篇：保存载荷与行装饰）
 * 覆盖 contractPayloadPure.ts：四套保存载荷组装（日期转时间戳、fileIds 与品种回传）、
 * 合同登记载荷与附件 ID 提取、V1/V2 行装饰（名称/√/序号/品种拼接）、归档流程路径。
 * 合同基础纯函数见同目录 useProjectContractPure.spec.ts；
 * 查询参数组装与表单工厂见同目录 contractQueryPure.spec.ts。
 */

import { describe, it, expect } from 'vitest'
import {
  createConbookEditForm,
  createContractEditForm,
  createInvoiceEditForm,
  createTakeEditForm
} from '@/modules/project-contract/composables/contractQueryPure'
import {
  buildConbookSavePayload,
  buildContractSavePayload,
  buildInvoiceSavePayload,
  buildRegisterAttachPayload,
  buildRegisterContractPayload,
  buildTakeSavePayload,
  decorateConbookRows,
  decorateContractRows,
  getFileIdsFromAttachs,
  resolveArchiveFlowPath
} from '@/modules/project-contract/composables/contractPayloadPure'
import type { ContractItem } from '@/api/project/contract'

describe('保存载荷与行装饰', () => {
  it('V1 保存载荷组装 fileIds 与品种', () => {
    const form = { ...createConbookEditForm(), contractName: ' 合同A ', contractNo: ' HT-1 ' }
    const payload = buildConbookSavePayload(
      form,
      [{ fileId: 1, fileName: 'a.pdf' }],
      [{ species: '螺纹钢', unitPrice: '10', num: '2' }]
    )
    expect(payload.contractName).toBe('合同A')
    expect(payload.contractNo).toBe('HT-1')
    expect(payload.fileIds).toEqual([1])
    expect(payload.species).toHaveLength(1)
  })

  it('V1 保存载荷 contractDate 转毫秒时间戳（后端 ConbookDto.contractDate 为 Date，禁传 YYYY-MM-DD）', () => {
    const dated = buildConbookSavePayload(
      {
        ...createConbookEditForm(),
        contractName: '合同A',
        contractNo: 'HT-1',
        contractDate: '2026-01-01'
      },
      [],
      []
    )
    // el-date-picker 的 "YYYY-MM-DD" 会触发后端 Jackson InvalidFormatException 400，必须转毫秒时间戳
    expect(dated.contractDate).toBe(new Date('2026-01-01').getTime())
    // 空值保持空串（toTimestamp 口径同 payDate/invoiceDate）
    const empty = buildConbookSavePayload(
      { ...createConbookEditForm(), contractName: '合同A', contractNo: 'HT-1', contractDate: '' },
      [],
      []
    )
    expect(empty.contractDate).toBe('')
  })

  it('V2 保存载荷日期转时间戳', () => {
    const form = {
      ...createContractEditForm(),
      contractName: '合同',
      contractNo: 'HT',
      contractSingnDate: '2026-01-01',
      contractOperantDate: '2026-02-01'
    }
    const payload = buildContractSavePayload(form, [{ fileId: 2, fileName: 'b.pdf' }])
    expect(payload.contractSingnDate).toBe(new Date('2026-01-01').getTime())
    expect(payload.contractOperantDate).toBe(new Date('2026-02-01').getTime())
    expect(payload.fileIds).toEqual([2])
  })

  it('V2 保存载荷原样回传已收票/结算金额/结算份数（旧 ContractTest.vue:2160-2163 全量提交口径）', () => {
    const form = {
      ...createContractEditForm(),
      contractName: '合同',
      contractNo: 'HT',
      receiveInvoice: '100',
      receiveAccount: '80',
      receiveCount: '2'
    }
    const payload = buildContractSavePayload(form, [])
    expect(payload.receiveInvoice).toBe('100')
    expect(payload.receiveAccount).toBe('80')
    expect(payload.receiveCount).toBe('2')
  })

  it('付款/开票保存载荷', () => {
    const take = buildTakeSavePayload(
      { ...createTakeEditForm(), payDate: '2026-01-01', payAccount: 'A' },
      [],
      '8'
    )
    expect(take.conbookId).toBe('8')
    expect(take.payDate).toBe(new Date('2026-01-01').getTime())
    const invoice = buildInvoiceSavePayload(
      { ...createInvoiceEditForm(), invoiceDate: '2026-01-02', goodsDesc: '货' },
      '9'
    )
    expect(invoice.conbookId).toBe('9')
    expect(invoice.invoiceDate).toBe(new Date('2026-01-02').getTime())
  })

  it('合同登记载荷与附件 ID 提取', () => {
    expect(buildRegisterContractPayload('1', '2', '合同', [])).toEqual({
      projectId: '1',
      type: '2',
      contractName: '合同',
      fileInfos: []
    })
    expect(buildRegisterAttachPayload('10', '20')).toEqual({ contractId: '10', attachId: '20' })
    expect(
      getFileIdsFromAttachs([
        { fileId: 3, fileName: 'x' },
        { fileId: '', fileName: 'y' }
      ])
    ).toEqual([3])
  })

  it('V2 行装饰生成名称/√/序号', () => {
    const [row] = decorateContractRows(
      [
        {
          contractId: 1,
          contractBigCategory: 1,
          contractEnd: 1,
          contractRelieve: 2,
          contractState: 3,
          numTentative: 1
        }
      ],
      2,
      10
    )
    expect(row).toMatchObject({
      orderNum: 11,
      contractBigCategoryName: '工费',
      contractEndName: '√',
      contractRelieveName: '',
      contractStateName: '已终止',
      numTentativeName: '是'
    })
  })

  it('V2 行装饰入参为具名 ContractItem 且不依赖索引签名（T-0068）', () => {
    const source: ContractItem[] = [{ contractId: 'A1', contractPrice: '' }]
    const [row] = decorateContractRows(source, 1, 10)
    expect(row.contractId).toBe('A1')
    expect(row.orderNum).toBe(1)
  })

  it('V1 行装饰拼接品种并生成序号', () => {
    const [row] = decorateConbookRows(
      [{ conbookId: 1, species: [{ species: 'A', unitPrice: '1', num: '2' }] }],
      1,
      10
    )
    expect(row.orderNum).toBe(1)
    expect(row.speciesText).toBe('A')
    expect(row.unitPriceText).toBe('1')
    expect(row.numText).toBe('2')
  })

  it('归档流程路径', () => {
    expect(resolveArchiveFlowPath(123)).toBe('/flow/contractCachetApplyNew?wfInstId=123')
  })
})
