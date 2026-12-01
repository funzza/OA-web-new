import { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type {
  LaborSubcontractDetail,
  LaborSubcontractFormState
} from '@/api/flow/contract-manage/labor-subcontract-types'

import type { OaRequestConfig } from '@/core/http'

const { mockRequest, mockDownloadBlob, mockSaveBlob } = vi.hoisted(() => ({
  mockRequest: vi.fn(),
  mockDownloadBlob: vi.fn(),
  mockSaveBlob: vi.fn()
}))

vi.mock('@/core/http', () => ({ http: { request: mockRequest }, downloadBlob: mockDownloadBlob }))
vi.mock('@/core/platform/file', () => ({ saveBlob: mockSaveBlob }))

import {
  exportLaborSubcontractWordApi,
  getLaborSubcontractInfoApi,
  saveLaborSubcontractApi,
  submitLaborSubcontractApi
} from '@/api/flow/contract-manage/labor-subcontract'
import {
  LABOR_HTJK_OPTIONS,
  LABOR_QUALITY_OPTIONS,
  LABOR_ZFFS_OPTIONS,
  buildLaborSubcontractPayload,
  buildLaborSubcontractTitle,
  buildLaborSubcontractWordParams,
  calculateContractDurationDays,
  calculateLaborPricingTotal,
  calculatePerformanceBondAmount,
  classifyRouteWfInstId,
  convertAmountToChinese,
  createEmptyEquipmentRow,
  createEmptyLaborPricingRow,
  createEmptyPersonnelRow,
  createEmptySuppliedMaterialRow,
  createEmptyTransferredMaterialRow,
  createInitialLaborSubcontractForm,
  isPositiveIdString,
  isValidLaborSubcontractDetail,
  mapInfoToLaborSubcontractForm,
  normalizeIsoDateString,
  resolveLaborSubcontractWordFilename,
  validateLaborSubcontractForm
} from '@/modules/flow/contract-manage/utils/laborSubcontractPure'

function createValidForm(): LaborSubcontractFormState {
  const defaults = Object.fromEntries(
    (
      'wfId=900001|applyMan=1001|applyManName=张三|orgName=工程一部|xmqc=赣州至安远高速公路A1标段|' +
      'htyf=赣州恒达劳务有限公司|gcmc=路基土石方工程|gcdd=江西省赣州市|lwfbzymc=路基填筑劳务分包|' +
      'lwfbzhfw=K10+000~K15+500|lwfbsgbw=主线路基|lwfbnr=土石方开挖与回填|htqdrq=2026-05-08|zzssl=3|' +
      'htjkName=固定综合单价合同|zdhtzj=1250000.5|htqsrq=2026-05-10|htzzrq=2026-11-10|jgyszlpdName=合格|' +
      'jgyspdzlName=优良|qxzrq=2|yqjgwyj=5000|zzaqyrs=2|jzaqyrs=0|zypbaqyrs=3|aqscsgcfxq=7|lsjrgdj=300|' +
      'htydfwwshclj=1.5|cldsshpcj=2|yfgjsbbzwyj=5|lybzjjnqx=10|lybzjzhtzjbl=5|zlbzjzwgjszjbl=3|' +
      'zlbzjzzqjljskbl=3|aqsctrbzjzzqjljskbl=2|aqsgbzjwfybzxq=5|nmggzbzjzzqjljskbl=3|nmggzbzjbzxq=5|' +
      'myzqjsrq=25|zffsName=银行转账|zgzfbl=85|yfycqcwyj=2000|qrwglwsljjjxq=15|bhtqddd=江西南昌|' +
      'yffddbr=李四|yfnsrsbh=91360700MA1234567X|yfyhlb=工商银行|yfkhyh=工商银行赣州分行|' +
      'yfkhhhh=102428000011|yfkhhzh=1510200019200012345|yffrzsd=赣州市章贡区红旗大道1号|' +
      'yftxdz=赣州市章贡区红旗大道1号|yfyzbm=341000|yflxdh=13800138000|xmmc=赣安高速A1标|' +
      'xmdd=赣州市|gcmcjhtd=A1合同段路基工程|lwdw=赣州恒达劳务有限公司'
    )
      .split('|')
      .map((item) => item.split('='))
  ) as Partial<LaborSubcontractFormState>
  return {
    ...createInitialLaborSubcontractForm(),
    ...defaults,
    htjk: '1',
    jgyszlpd: '0',
    jgyspdzl: '1',
    zffs: '0'
  }
}

describe('laborSubcontractPure', () => {
  beforeEach(() => vi.clearAllMocks())

  it('初始态含甲方默认工商信息且每次调用独立重置零残留', () => {
    const first = createInitialLaborSubcontractForm()
    first.xmqc = '脏数据项目'
    first.itemsLwjjqd.push(createEmptyLaborPricingRow(1))

    expect(createInitialLaborSubcontractForm()).toMatchObject({
      xmqc: '',
      itemsLwjjqd: [],
      htjf: '江西省宏发路桥建筑工程有限公司',
      htzzrq: '项目完工止',
      jffddbr: '黎霖',
      jfyzbm: '330006'
    })
    expect(
      [LABOR_HTJK_OPTIONS, LABOR_QUALITY_OPTIONS, LABOR_ZFFS_OPTIONS].map((o) => o.length)
    ).toEqual([3, 2, 5])
  })

  it('5 张明细行工厂初始化全部模板字段（含修复的 jftgjxsbqd_ggxh）', () => {
    expect([
      createEmptyLaborPricingRow(2),
      createEmptySuppliedMaterialRow(3),
      createEmptyTransferredMaterialRow(4),
      createEmptyEquipmentRow(5),
      createEmptyPersonnelRow(6)
    ]).toMatchObject([
      { jjqd_index: 2, jjqd_gcmc: '', jjqd_je: '' },
      { jftgclqd_index: 3, jftgclqd_shxs: '' },
      { jfdbclqd_index: 4, jfdbclqd_pz: '' },
      { jftgjxsbqd_index: 5, jftgjxsbqd_sbmc: '', jftgjxsbqd_ggxh: '' },
      { yftrzyryb_index: 6, yftrzyryb_sfzh: '' }
    ])
  })

  it('标题、安全文件名、日期归一、人民币大写与精度计算全面防御 Jackson null -> ""', () => {
    expect(
      buildLaborSubcontractTitle({ orgName: '工程一部', applyManName: '张三', xmqc: '测试项目' })
    ).toBe('工程一部_张三_测试项目_劳务分包合同')
    expect(resolveLaborSubcontractWordFilename('A/B:C*项目')).toBe('ABC项目_劳务分包合同.doc')
    expect(resolveLaborSubcontractWordFilename('')).toBe('劳务分包合同.doc')

    expect(normalizeIsoDateString('')).toBe('')
    expect(normalizeIsoDateString(null)).toBe('')
    expect(normalizeIsoDateString('2026-5-8')).toBe('2026-05-08')
    expect(normalizeIsoDateString(new Date(2026, 4, 8))).toBe('2026-05-08')
    expect(normalizeIsoDateString('not-a-date')).toBe('')

    expect(convertAmountToChinese('')).toBe('')
    expect(convertAmountToChinese(null)).toBe('')
    expect(convertAmountToChinese('-10')).toBe('')
    expect(convertAmountToChinese('0')).toBe('零元整')
    expect(convertAmountToChinese('10000')).toBe('壹万元整')
    expect(convertAmountToChinese('1250000.5')).toBe('壹佰贰拾伍万元伍角')
    expect(convertAmountToChinese('100.05')).toBe('壹佰元伍分')

    // 防御空串/非法值，且 BigInt 全精度输出 (total * ratio) / 100 仅去尾零（不人为舍入到 2 位小数）
    expect(calculatePerformanceBondAmount('100000', '')).toBe('/')
    expect(calculatePerformanceBondAmount('', '5')).toBe('/')
    expect(calculatePerformanceBondAmount('100000', '/')).toBe('/')
    expect(calculatePerformanceBondAmount('1234.56', '0.1')).toBe('1.23456')
    expect(calculatePerformanceBondAmount('100000000', '0.123456')).toBe('123456')
    expect(calculatePerformanceBondAmount('1250000.5', '5')).toBe('62500.025')
    expect(calculatePerformanceBondAmount('0.1', '20')).toBe('0.02')

    const pricingRows = [
      { ...createEmptyLaborPricingRow(1), jjqd_je: '100.12345' },
      { ...createEmptyLaborPricingRow(2), jjqd_je: '200.54321' },
      { ...createEmptyLaborPricingRow(3), jjqd_je: '' },
      { ...createEmptyLaborPricingRow(4), jjqd_je: '/' }
    ]
    expect(calculateLaborPricingTotal(pricingRows)).toBe('300.66666')
    expect(isPositiveIdString('1577232787046400001')).toBe(true)
    expect(['0', '-1', '0012', '', null, undefined].some((v) => isPositiveIdString(v))).toBe(false)
    expect(classifyRouteWfInstId(undefined)).toEqual({ kind: 'absent', normalizedId: '' })
    for (const v of ['9001', '1577232787046400001', 9001, ['9001']])
      expect(classifyRouteWfInstId(v)).toEqual({ kind: 'valid', normalizedId: String(v) })
    const badStrs = ['', '   ', null, ' 9001 ', '0009001', '0', 0, -1, 1.5, '-1', '+9001', 'abc']
    const badArrs = [[], [null], [''], ['0009001'], ['', '9001'], ['9001', '9002']]
    for (const v of [...badStrs, ...badArrs])
      expect(classifyRouteWfInstId(v)).toEqual({ kind: 'invalid', normalizedId: '' })
    expect(calculateContractDurationDays('2026-05-10', '2026-05-20')).toBe(10)
    expect(calculateContractDurationDays('2026-05-10', '项目完工止')).toBeNull()
    expect(calculateContractDurationDays('', '2026-05-20')).toBeNull()
  })

  it('mapInfoToLaborSubcontractForm 精准回填枚举、gcmcGcmcjhtd、year/month/day 补齐 htqdrq 及还原 "/" 占位', () => {
    const detail: LaborSubcontractDetail = {
      wfBaseMsg: { wfInstId: '888001', wfId: '900001', importance: '2', isHide: '0' },
      laborSubcontractExtend: Object.fromEntries(
        (
          'wfInstId=888001|applyMan=1001|applyManName=张三|orgName=工程一部|applyDate=2026-05-01|' +
          'finishState=0|xmqc=测试高速|year=2026|month=5|day=8|htqdrq=|htqsrq=2026-05-10|' +
          'htjk=①|jgyszlpd=合格|jgyspdzl=优良|zffs=自定义商业承兑|zzssl=/|zzaqyrs=/|' +
          'gcmcGcmcjhtd=A2标段主线桥'
        )
          .split('|')
          .map((p) => p.split('='))
      )
    }

    expect(mapInfoToLaborSubcontractForm(detail)).toMatchObject({
      wfInstId: '888001',
      applyManName: '张三',
      orgName: '工程一部',
      htqdrq: '2026-05-08',
      htjk: '0',
      htjkName: '固定总价合同',
      jgyszlpd: '0',
      jgyspdzl: '1',
      zffs: '4',
      zffsName: '自定义商业承兑',
      gcmcjhtd: 'A2标段主线桥',
      zzssl: '',
      zzaqyrs: ''
    })
    // Jackson null -> "" 兼容与 isValidLaborSubcontractDetail 身份一致性校验
    const badDetails: ReadonlyArray<LaborSubcontractDetail | ''> = [
      '',
      { laborSubcontractExtend: '' },
      { wfBaseMsg: { wfInstId: '101' }, laborSubcontractExtend: {} },
      { laborSubcontractExtend: { wfInstId: '102' } }
    ]
    for (const bad of badDetails) expect(isValidLaborSubcontractDetail(bad, '101')).toBe(false)
    const mismatched: LaborSubcontractDetail = {
      wfBaseMsg: { wfInstId: '1577232787046400000' },
      laborSubcontractExtend: { wfInstId: '1577232787046400001' }
    }
    expect(isValidLaborSubcontractDetail(mismatched, '1577232787046400001')).toBe(false)
    expect(isValidLaborSubcontractDetail(detail, '888001')).toBe(true)
    const mapForm = mapInfoToLaborSubcontractForm
    expect(mapForm({ wfBaseMsg: '', laborSubcontractExtend: '' }).xmqc).toBe('')
    expect(
      mapForm(detail, { preserveSlashPlaceholder: true, routeWfInstId: '1577232787046400001' })
    ).toMatchObject({ zzssl: '/', zzaqyrs: '/', wfInstId: '1577232787046400001' })
    expect(mapForm({}, { routeWfInstId: '1577232787046400001' }).wfInstId).toBe(
      '1577232787046400001'
    )
    expect(
      mapForm({ laborSubcontractExtend: { htjk: '', jgyszlpd: '', jgyspdzl: '', zffs: '' } })
    ).toMatchObject({ htjk: '', jgyszlpd: '', jgyspdzl: '', zffs: '' })
  })

  it('buildLaborSubcontractPayload 正确构造流程信封、剔除 applyDate 并双写 gcmcGcmcjhtd', () => {
    const form = { ...createValidForm(), applyDate: '2026-05-01', lybzjzhtzjbl: '', jfsfdzyjdz: '' }
    const payload = buildLaborSubcontractPayload(form)
    expect(payload.wfBaseMsg.wfTitle).toBe('工程一部_张三_赣州至安远高速公路A1标段_劳务分包合同')
    expect('applyDate' in payload.laborSubcontractExtend).toBe(false)
    expect(payload.laborSubcontractExtend).toMatchObject({
      wfCode: 'laborSubcontract',
      gcmcGcmcjhtd: 'A1合同段路基工程',
      htjk: '②',
      jgyszlpd: '合格',
      jgyspdzl: '优良',
      year: '2026',
      month: '5',
      day: '8',
      jzaqyrs: '/',
      lybzj: '/',
      jfsfdzyjdz: '/',
      zdhtzjcn: '壹佰贰拾伍万元伍角'
    })

    // 精确保证金：1234.56 * 0.1% = 1.23456 与 100000000 * 0.123456% = 123456（保存载荷与 Word 参数完全一致）
    const decForm = { ...createValidForm(), zdhtzj: '1234.56', lybzjzhtzjbl: '0.1' }
    const bigForm = { ...createValidForm(), zdhtzj: '100000000', lybzjzhtzjbl: '0.123456' }
    expect(buildLaborSubcontractPayload(decForm).laborSubcontractExtend.lybzj).toBe('1.23456')
    expect(buildLaborSubcontractWordParams(decForm).lybzj).toBe('1.23456')
    expect(buildLaborSubcontractPayload(bigForm).laborSubcontractExtend.lybzj).toBe('123456')
    expect(buildLaborSubcontractWordParams(bigForm).lybzj).toBe('123456')

    // 空 htqdrq 保存草稿时不抛出 getFullYear 异常；非规范/前导零 wfInstId 严禁写入提交载荷
    form.htqdrq = ''
    expect(buildLaborSubcontractPayload(form).laborSubcontractExtend).toMatchObject({
      year: '',
      htqdrq: ''
    })
    for (const badId of ['0009001', '0', '-1', '+9001', 'abc']) {
      const p = buildLaborSubcontractPayload({ ...createValidForm(), wfInstId: badId })
      expect(p.wfBaseMsg.wfInstId).toBeUndefined()
      expect(p.laborSubcontractExtend.wfInstId).toBeUndefined()
    }
    const okPayload = buildLaborSubcontractPayload({ ...createValidForm(), wfInstId: ' 9001 ' })
    expect(okPayload.wfBaseMsg.wfInstId).toBe('9001')
    expect(okPayload.laborSubcontractExtend.wfInstId).toBe('9001')
  })

  it('buildLaborSubcontractWordParams 过滤空行、空单元格补 "/"、重排索引且绝不原地修改表单数组', () => {
    const form = createValidForm()
    form.itemsLwjjqd = [
      createEmptyLaborPricingRow(1),
      { ...createEmptyLaborPricingRow(2), jjqd_gcmc: '路基挖方', jjqd_je: '500.25' },
      { ...createEmptyLaborPricingRow(3), jjqd_gcmc: '路基填方', jjqd_je: '300.75' }
    ]
    form.itemsJftgjxsbqd = [
      { ...createEmptyEquipmentRow(1), jftgjxsbqd_sbmc: '挖掘机', jftgjxsbqd_ggxh: 'CAT320' }
    ]

    const wordParams = buildLaborSubcontractWordParams(form)
    expect(wordParams.gcmcjhtd).toBe('A1合同段路基工程')
    expect(wordParams.jjqd_hjje).toBe('801')
    expect(wordParams.jjqd).toHaveLength(2)
    expect(wordParams.jjqd[0]).toMatchObject({ jjqd_index: 1, jjqd_gcmc: '路基挖方', jjqd_bz: '/' })
    expect(wordParams.jjqd[1]).toMatchObject({ jjqd_index: 2, jjqd_gcmc: '路基填方', jjqd_dw: '/' })
    expect(wordParams.jftgjxsbqd[0]).toMatchObject({
      jftgjxsbqd_index: 1,
      jftgjxsbqd_sbmc: '挖掘机',
      jftgjxsbqd_ggxh: 'CAT320',
      jftgjxsbqd_bz: '/'
    })
    // 确认原响应式数组未被原地修改或 splice
    expect(form.itemsLwjjqd).toHaveLength(3)
    expect(form.itemsLwjjqd[1].jjqd_bz).toBe('')
  })

  it('validateLaborSubcontractForm 完整覆盖必填、区间与修复后的 htjk/zlbzjzwgjszjbl 校验', () => {
    const chk = (
      patch: Partial<LaborSubcontractFormState>,
      field: keyof LaborSubcontractFormState,
      message: string
    ) =>
      expect(validateLaborSubcontractForm({ ...createValidForm(), ...patch })).toEqual({
        valid: false,
        field,
        message
      })

    expect(validateLaborSubcontractForm(createValidForm())).toEqual({ valid: true, message: '' })
    chk({ xmqc: '   ' }, 'xmqc', '请输入项目全称！')
    chk({ htjk: '2', htjkName: '' }, 'htjkName', '请输入合同价款方式！')
    chk({ zlbzjzwgjszjbl: '120' }, 'zlbzjzwgjszjbl', '请确认质量保证金占完工结算总价比例为有效值！')
    chk({ zffs: '4', zffsName: '' }, 'zffsName', '请输入支付方式！')
    chk({ myzqjsrq: '32' }, 'myzqjsrq', '请确认每月中期结算日期为有效值！')
    expect(
      validateLaborSubcontractForm({
        ...createValidForm(),
        lybzjjnqx: '',
        lybzjzhtzjbl: '',
        zlbzjzwgjszjbl: ''
      }).valid
    ).toBe(true)
  })

  it('防御清空日期/下拉后运行时写入 null/undefined：序列化与校验均不抛 TypeError', () => {
    const dirtyForm = createValidForm()
    for (const k of ['htqdrq', 'htqsrq', 'jgyspdzl', 'zzaqyrs', 'zffsName'])
      Reflect.set(dirtyForm, k, null)
    for (const k of ['jgyszlpd', 'zzssl', 'htjkName']) Reflect.set(dirtyForm, k, undefined)
    dirtyForm.htjk = '2'
    dirtyForm.zffs = '4'

    const payload = buildLaborSubcontractPayload(dirtyForm)
    expect(payload.laborSubcontractExtend).toMatchObject({
      htqdrq: '',
      htqsrq: '',
      jgyszlpd: '',
      zzssl: '/',
      zzaqyrs: '/'
    })
    expect(buildLaborSubcontractWordParams(dirtyForm)).toMatchObject({
      htqsrq: '',
      htjk: '',
      zffs: ''
    })
    expect(validateLaborSubcontractForm(dirtyForm)).toEqual({
      valid: false,
      field: 'zzssl',
      message: '请输入增值税税率！'
    })
    dirtyForm.zzssl = '3'
    expect(validateLaborSubcontractForm(dirtyForm).field).toBe('htjkName')
    dirtyForm.htjkName = '约定单价'
    expect(validateLaborSubcontractForm(dirtyForm).field).toBe('htqsrq')
    dirtyForm.htqsrq = '2026-05-10'
    expect(validateLaborSubcontractForm(dirtyForm).field).toBe('jgyszlpd')
  })

  it('4 个 API 经 transformResponse 保护 19 位雪花 ID 精度并安全导出 Word（支持 autoSave 开关）', async () => {
    const runTransform = (callIndex: number, raw: unknown): unknown => {
      const cfg = mockRequest.mock.calls[callIndex][0] as OaRequestConfig
      const headers = new AxiosHeaders()
      const internalCfg: InternalAxiosRequestConfig = { ...cfg, headers }
      const fns = Array.isArray(cfg.transformResponse) ? cfg.transformResponse : []
      return fns.reduce<unknown>((acc, fn) => fn.call(internalCfg, acc, headers), raw)
    }

    mockRequest.mockResolvedValueOnce('')
    expect(await getLaborSubcontractInfoApi('1577232787046400001')).toEqual({})
    expect(mockRequest.mock.calls[0][0]).toMatchObject({
      method: 'GET',
      url: '/busi/laborSubcontractController/info',
      params: { wfInstId: '1577232787046400001' }
    })
    const detailJson =
      '{"code":0,"data":{"wfBaseMsg":{"wfInstId":1577232787046400001},"laborSubcontractExtend":{"wfInstId":1577232787046400001,"applyMan":1577232787046400009,"xmqc":"合同号1577232787046400001 \\"保留\\""}}}'
    expect(runTransform(0, detailJson)).toEqual({
      code: 0,
      data: {
        wfBaseMsg: { wfInstId: '1577232787046400001' },
        laborSubcontractExtend: {
          wfInstId: '1577232787046400001',
          applyMan: '1577232787046400009',
          xmqc: '合同号1577232787046400001 "保留"'
        }
      }
    })
    expect(runTransform(0, 'invalid-json')).toBe('invalid-json')
    expect(runTransform(0, { already: 1 })).toEqual({ already: 1 })

    const payload = buildLaborSubcontractPayload(createValidForm())
    for (const [idx, fn, path] of [
      [1, saveLaborSubcontractApi, '/busi/laborSubcontractController/save'],
      [2, submitLaborSubcontractApi, '/busi/laborSubcontractController/submit']
    ] as const) {
      mockRequest.mockResolvedValueOnce('1577232787046400001')
      expect(await fn(payload)).toBe('1577232787046400001')
      expect(mockRequest.mock.calls[idx][0]).toMatchObject({
        method: 'POST',
        url: path,
        data: payload
      })
      expect(runTransform(idx, '{"code":0,"data":1577232787046400001}')).toEqual({
        code: 0,
        data: '1577232787046400001'
      })
    }

    const wordParams = buildLaborSubcontractWordParams(createValidForm())
    const blob = new Blob(['word-bytes'], { type: 'application/msword' })
    mockDownloadBlob.mockResolvedValueOnce({ blob, filename: 'document.doc' })
    const res1 = await exportLaborSubcontractWordApi(wordParams)
    expect(mockDownloadBlob).toHaveBeenCalledWith(
      '/contract/generate/laborSubcontract',
      undefined,
      '劳务分包合同.doc',
      { method: 'POST', data: wordParams }
    )
    expect(res1.filename).toBe('劳务分包合同.doc')
    expect(mockSaveBlob).toHaveBeenCalledWith(blob, '劳务分包合同.doc')
    mockSaveBlob.mockClear()
    mockDownloadBlob.mockResolvedValueOnce({ blob, filename: 'document.doc' })
    expect(
      (await exportLaborSubcontractWordApi(wordParams, '测试项目合同', { autoSave: false }))
        .filename
    ).toBe('测试项目合同.doc')
    expect(mockSaveBlob).not.toHaveBeenCalled()
  })
})
