/**
 * 投标管理与检测业务管理模块纯函数单元测试（任务卡 T-0030）
 * 覆盖：
 * - useBidDetectionPure.ts：字典解析（LI-109③）、项目分类拆分、日期与时间戳、
 *   查询参数与起止联动、编辑校验引擎、提交体组装、交互文案、公章/证照展示
 * - detectionPure.ts：检测域状态文案、查询/导出参数、完结确认文案
 * - useBidProjectPageCache.ts：查询条件与列表数据缓存（旧 projectUtil 等价）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95（逐条见各用例注释）
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { swStorage } from '@/core/storage'
import {
  BID_EDIT_FIELD_ORDER,
  BID_EDIT_FIELD_RULES,
  buildBidManageQuery,
  buildBidUpdatePayload,
  buildSaveErrorMessage,
  buildSealUseNames,
  checkBidBeginDate,
  checkBidEndDate,
  findFirstInvalidBidField,
  formatDateText,
  formatLicenceName,
  isBiddingUrlLinkable,
  needOriginalText,
  parseDictCodeValue,
  resolveOtherProjectCateName,
  shouldWarnCostInWan,
  splitProjectCateValue,
  toDictOptions,
  toTimestamp,
  validateBidFieldValue
} from '@/modules/bid-detection/composables/useBidDetectionPure'
import {
  buildDetectionExportParams,
  buildDetectionListQuery,
  buildDetectionSubjectQuery,
  buildFinishProjectConfirmMessage,
  buildFinishSubjectConfirmMessage,
  buildReportDetailQuery,
  buildReportListQuery,
  detectionContractTypeText,
  detectionDateContractText,
  detectionLeaderText,
  detectionProjectFinishStateText,
  subjectFinishStateText
} from '@/modules/bid-detection/composables/detectionPure'
import {
  mergeBidQueryWithCache,
  readBidPageDataCache,
  readBidQueryCache,
  updateBidPageDataCache,
  updateBidQueryCache
} from '@/modules/bid-detection/composables/useBidProjectPageCache'
import {
  createBidFormModel,
  createBidOutfeeModel,
  createBidWfBaseMsgModel,
  DEFAULT_BID_MANAGE_QUERY,
  DEFAULT_DETECTION_LIST_QUERY,
  type BidFormModel,
  type BidUpdatePayload
} from '@/modules/bid-detection/types'

/**
 * 提交体运行时形状：BidUpdatePayload + 旧 Edit.vue:686-688 逐键展平的保真键。
 * qualiRequest / applyMan / applyManName 后端 BidDto 无同名属性（Jackson 忽略），
 * 类型层不可达；测试以窄联合类型显式断言其存在，避免弱类型映射强转。
 */
type BidPayloadWithLegacyKeys = BidUpdatePayload &
  Pick<BidFormModel, 'isProvince' | 'qualiRequest' | 'applyMan' | 'applyManName'>

/* ------------------------------------------------------------------ */
/* 一、数据字典解析（LI-109③）                                          */
/* ------------------------------------------------------------------ */

describe('字典值编码解析（LI-109③：旧 Manage.vue:22 / Detail.vue:67 / Edit.vue:67 直接用 keyValue）', () => {
  it('取 | 之前段作为编码', () => {
    expect(parseDictCodeValue('1|房建')).toBe('1')
    expect(parseDictCodeValue('9|其他')).toBe('9')
  })

  it('无 | 时原样返回', () => {
    expect(parseDictCodeValue('3')).toBe('3')
    expect(parseDictCodeValue('公开招标')).toBe('公开招标')
  })

  it('空值保护', () => {
    expect(parseDictCodeValue('')).toBe('')
    expect(parseDictCodeValue(null)).toBe('')
    expect(parseDictCodeValue(undefined)).toBe('')
  })

  it('toDictOptions 过滤空项并映射 label', () => {
    expect(
      toDictOptions([
        { keyValue: '1|房建', valueName: '房建' },
        { keyValue: '2|市政', valueName: '市政' },
        null,
        undefined
      ])
    ).toEqual([
      { value: '1', label: '房建' },
      { value: '2', label: '市政' }
    ])
    expect(toDictOptions(undefined)).toEqual([])
    expect(toDictOptions([])).toEqual([])
  })
})

/* ------------------------------------------------------------------ */
/* 二、项目分类拆分（旧 Detail.vue:579-586；Edit.vue 缺失 → 本卡补齐）        */
/* ------------------------------------------------------------------ */

describe('项目分类值拆分（旧 Detail.vue:579-586）', () => {
  it('含 | 时拆分编码与附加名称', () => {
    expect(splitProjectCateValue('9|其他')).toEqual({
      code: '9',
      otherName: '其他',
      isOther: true
    })
  })

  it('多 | 角落：仅取第二段（旧 Detail.vue:581-583 arr[1] 口径，丢弃第三段及以后）', () => {
    expect(splitProjectCateValue('9|甲|乙')).toEqual({ code: '9', otherName: '甲', isOther: true })
    // 真实字典值形态「编码|名称」中 | 仅出现一次，此时与「首段之后全部」等价
    expect(splitProjectCateValue('9|其他')).toEqual({ code: '9', otherName: '其他', isOther: true })
  })

  it('不含 | 时视为普通类别', () => {
    expect(splitProjectCateValue('3')).toEqual({ code: '3', otherName: '', isOther: false })
  })

  it('空值保护', () => {
    expect(splitProjectCateValue(null)).toEqual({ code: '', otherName: '', isOther: false })
    expect(splitProjectCateValue(undefined)).toEqual({ code: '', otherName: '', isOther: false })
  })

  it('其他类别回写名称（旧 Detail.vue:712-715 / Edit.vue:701-704）', () => {
    expect(resolveOtherProjectCateName('公路工程')).toBe('公路工程')
    expect(resolveOtherProjectCateName(null)).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 三、日期与时间戳（复刻旧 util.js:117-141,172-175）                      */
/* ------------------------------------------------------------------ */

describe('日期格式化与时间戳（复刻旧 util.js）', () => {
  it('默认按 YYYY-MM-DD 输出', () => {
    expect(formatDateText('2026-01-02 03:04:05')).toBe('2026-01-02')
    expect(formatDateText('2026-01-02')).toBe('2026-01-02')
    expect(formatDateText(new Date(2026, 0, 2))).toBe('2026-01-02')
  })

  it('空值与非法值返回空串', () => {
    expect(formatDateText('')).toBe('')
    expect(formatDateText(null)).toBe('')
    expect(formatDateText(undefined)).toBe('')
    expect(formatDateText('not-a-date')).toBe('')
  })

  it('支持自定义模式', () => {
    expect(formatDateText('2026-01-02 03:04:05', 'YYYY-MM-DD HH:mm:ss')).toBe('2026-01-02 03:04:05')
  })

  it('时间戳：空值返回空串（旧 formatTimeStamp 行为）', () => {
    expect(toTimestamp('')).toBe('')
    expect(toTimestamp(null)).toBe('')
    expect(toTimestamp('2026-01-02')).toBe(new Date(2026, 0, 2).getTime())
  })
})

/* ------------------------------------------------------------------ */
/* 四、投标项目管理查询与起止联动（旧 Manage.vue:111-121,195-208,240-263）  */
/* ------------------------------------------------------------------ */

describe('投标项目查询参数组装（旧 Manage.vue paramData 恒带 finishState:1）', () => {
  it('完整携带筛选项、分页与常驻 finishState', () => {
    const query = {
      ...DEFAULT_BID_MANAGE_QUERY,
      projectName: '某某公路',
      projectCate: '1',
      startTime: '2026-01-01',
      endTime: '2026-01-31',
      pageNo: 2,
      pageSize: 20
    }
    expect(buildBidManageQuery(query)).toEqual({
      projectName: '某某公路',
      projectCode: '',
      projectCate: '1',
      registrantName: '',
      startTime: '2026-01-01',
      endTime: '2026-01-31',
      finishState: 1,
      pageNo: 2,
      pageSize: 20
    })
  })
})

describe('起止日期联动校验（旧 Manage.vue:195-208 watch）', () => {
  it('开始晚于结束：不通过并提示', () => {
    expect(checkBidBeginDate('2026-01-10', '2026-01-05')).toEqual({
      valid: false,
      message: '开始时间不能晚于结束时间'
    })
  })

  it('结束早于开始：不通过并提示', () => {
    expect(checkBidEndDate('2026-01-10', '2026-01-05')).toEqual({
      valid: false,
      message: '结束时间不能早于开始时间'
    })
  })

  it('对侧为空时不校验', () => {
    expect(checkBidBeginDate('2026-01-10', '')).toEqual({ valid: true, message: '' })
    expect(checkBidEndDate('', '2026-01-05')).toEqual({ valid: true, message: '' })
  })

  it('正常顺序通过', () => {
    expect(checkBidBeginDate('2026-01-01', '2026-01-31').valid).toBe(true)
    expect(checkBidEndDate('2026-01-01', '2026-01-31').valid).toBe(true)
  })
})

/* ------------------------------------------------------------------ */
/* 五、投标编辑校验引擎（复刻旧 validator.js 与 Edit.vue 规则）              */
/* ------------------------------------------------------------------ */

describe('投标编辑字段校验（旧 Edit.vue:350-425 rules/ruleTexts + validator.js:357-412）', () => {
  it('规则表与旧逐字一致', () => {
    expect(BID_EDIT_FIELD_RULES.tenderee).toEqual({
      rules: 'required',
      ruleTexts: '招标人不能为空'
    })
    expect(BID_EDIT_FIELD_RULES.projectCost).toEqual({
      rules: 'required|is_positive|max_length(16)',
      ruleTexts: '工程造价必须为有效数字|工程造价必须为有效数字|工程造价超出范围'
    })
    expect(BID_EDIT_FIELD_RULES.biddingUrl).toEqual({
      rules: 'required|is_url',
      ruleTexts: '链接地址不能为空|请输入正确的链接地址'
    })
  })

  it('LI-114：实际生效的 6 个顶层必填字段与旧 Edit.vue:350-425 逐条一致', () => {
    // 旧 validator.js:478-507 validateForm 仅遍历表单顶层带 rules 的字段：
    // outfee 四条与 wfBaseMsg.wfTitle 为嵌套对象，旧页永不参与校验（死校验，不擅自加严）
    expect(BID_EDIT_FIELD_ORDER).toEqual([
      'tenderee',
      'projectName',
      'projectCost',
      'bidOpenDate',
      'projectOverview',
      'biddingUrl'
    ])
    expect(BID_EDIT_FIELD_RULES.projectName).toEqual({
      rules: 'required',
      ruleTexts: '项目名称不能为空'
    })
    expect(BID_EDIT_FIELD_RULES.bidOpenDate).toEqual({
      rules: 'required',
      ruleTexts: '开标时间不能为空'
    })
    expect(BID_EDIT_FIELD_RULES.projectOverview).toEqual({
      rules: 'required',
      ruleTexts: '项目概况不能为空'
    })
  })

  it('required 规则与文案', () => {
    expect(validateBidFieldValue('tenderee', '')).toBe('招标人不能为空')
    expect(validateBidFieldValue('tenderee', '某招标公司')).toBe('')
    expect(validateBidFieldValue('projectName', '')).toBe('项目名称不能为空')
    expect(validateBidFieldValue('bidOpenDate', '')).toBe('开标时间不能为空')
    expect(validateBidFieldValue('projectOverview', '')).toBe('项目概况不能为空')
  })

  it('projectCost 三段规则分别取对应文案', () => {
    expect(validateBidFieldValue('projectCost', '')).toBe('工程造价必须为有效数字')
    expect(validateBidFieldValue('projectCost', 'abc')).toBe('工程造价必须为有效数字')
    expect(validateBidFieldValue('projectCost', '-1')).toBe('工程造价必须为有效数字')
    expect(validateBidFieldValue('projectCost', '12345678901234567')).toBe('工程造价超出范围')
    expect(validateBidFieldValue('projectCost', '0')).toBe('')
    expect(validateBidFieldValue('projectCost', '12.5')).toBe('')
  })

  it('biddingUrl 的 is_url 规则（旧 validator.js:48 非锚定正则）', () => {
    expect(validateBidFieldValue('biddingUrl', '')).toBe('链接地址不能为空')
    expect(validateBidFieldValue('biddingUrl', 'abc')).toBe('请输入正确的链接地址')
    expect(validateBidFieldValue('biddingUrl', 'http://www.baidu.com')).toBe('')
  })

  it('findFirstInvalidBidField 按旧表单字段顺序返回首个失败字段', () => {
    const empty = createBidFormModel()
    expect(findFirstInvalidBidField(empty)).toEqual({
      field: 'tenderee',
      message: '招标人不能为空'
    })

    const filled = {
      ...empty,
      tenderee: '某招标公司',
      projectName: '某某公路',
      projectCost: '12.5',
      bidOpenDate: '2026-01-02',
      projectOverview: '项目概况',
      biddingUrl: 'http://www.baidu.com'
    }
    expect(findFirstInvalidBidField(filled)).toBeNull()
  })

  it('outfee 子字段不参与顶层校验（旧 validateForm 仅遍历顶层，死校验不擅自加严）', () => {
    const model = {
      tenderee: '某招标公司',
      projectName: '某某公路',
      projectCost: '12.5',
      bidOpenDate: '2026-01-02',
      projectOverview: '项目概况',
      biddingUrl: 'http://www.baidu.com'
    }
    expect(findFirstInvalidBidField(model)).toBeNull()
  })
})

/* ------------------------------------------------------------------ */
/* 六、提交体组装与交互文案（旧 Edit.vue:679-720）                        */
/* ------------------------------------------------------------------ */

describe('提交体组装（旧 Edit.vue:679-710 getUploadData）', () => {
  const baseParams = () => ({
    form: { ...createBidFormModel(), bidOpenDate: '2026-01-02' },
    outfee: { ...createBidOutfeeModel(), ohterFee: '100', costIncome: '200' },
    wfBaseMsg: { ...createBidWfBaseMsgModel(), wfTitle: '某某公路投标' },
    attachs: [{ fileId: 1, fileName: '公告.png' }],
    isOtherProject: false,
    otherProjectCate: ''
  })

  it('展平表单 + 嵌套 outfee/wfBaseMsg + 开标时间转时间戳', () => {
    const result = buildBidUpdatePayload(baseParams())
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const payload = result.payload as BidPayloadWithLegacyKeys
    expect(payload.tenderee).toBe('')
    expect(payload.outfee).toMatchObject({ ohterFee: '100', costIncome: '200' })
    expect(payload.wfBaseMsg).toMatchObject({ importance: '1', wfTitle: '某某公路投标' })
    expect(payload.attachs).toEqual([{ fileId: 1, fileName: '公告.png' }])
    expect(payload.bidOpenDate).toBe(new Date(2026, 0, 2).getTime())
    expect(payload.projectCateName).toBe('')
  })

  it('「其他」类别回写 projectCateName', () => {
    const result = buildBidUpdatePayload({
      ...baseParams(),
      isOtherProject: true,
      otherProjectCate: '公路工程'
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.payload.projectCateName).toBe('公路工程')
  })

  it('「其他」类别名称为空时返回旧错误文案', () => {
    const result = buildBidUpdatePayload({
      ...baseParams(),
      isOtherProject: true,
      otherProjectCate: ''
    })
    expect(result).toEqual({ ok: false, message: '您选择的其他工程，请填写项目类别' })
  })

  it('载荷保真：携带旧提交体同形键 qualiRequest/isProvince/applyMan（旧 Edit.vue:686-688 展平）', () => {
    const result = buildBidUpdatePayload({
      ...baseParams(),
      form: {
        ...createBidFormModel(),
        bidOpenDate: '2026-01-02',
        isProvince: 1,
        applyMan: 5,
        applyManName: '张三'
      }
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const payload = result.payload as BidPayloadWithLegacyKeys
    // 后端 StmBid/BidDto 无 qualiRequest 列（quali_request 仅 StmDepositPay.java:45-46），
    // 旧提交体恒携空串，新前端原样携带维持载荷形状；未知键由 Jackson 忽略
    expect(payload.qualiRequest).toBe('')
    expect(payload.isProvince).toBe(1)
    expect(payload.applyMan).toBe(5)
    expect(payload.applyManName).toBe('张三')
  })

  it('空串防御：报价/开标时间/外付金额空串不转 0（Jackson null→""）', () => {
    const result = buildBidUpdatePayload({
      ...baseParams(),
      form: { ...createBidFormModel() },
      outfee: { ...createBidOutfeeModel() }
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const payload = result.payload as BidPayloadWithLegacyKeys
    expect(payload.projectCost).toBe('')
    // 空开标时间提交空串而非 Number('')→0 / new Date('')→NaN（旧 Edit.vue:707-708 隐患）
    expect(payload.bidOpenDate).toBe('')
    expect(payload.outfee).toEqual({
      ohterFee: '',
      costIncome: '',
      partnerUnit: '',
      partnerRela: ''
    })
  })
})

describe('交互文案（旧 Edit.vue:716-718 / Detail.vue:488-496）', () => {
  it('保存失败提示时长按 12 字分界', () => {
    expect(buildSaveErrorMessage('')).toBe(3000)
    expect(buildSaveErrorMessage('一二三四五六七八九十十一')).toBe(3000)
    expect(buildSaveErrorMessage('一二三四五六七八九十十一十二')).toBe(6000)
  })

  it('工程造价万元提示：长度≥5 且无流程实例', () => {
    expect(shouldWarnCostInWan('12345', '')).toBe(true)
    expect(shouldWarnCostInWan('12345', '99')).toBe(false)
    expect(shouldWarnCostInWan('123', '')).toBe(false)
    expect(shouldWarnCostInWan(null, '')).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 七、链接与公章/证照展示（旧 Detail.vue:138,266-267,513-522,589-594）     */
/* ------------------------------------------------------------------ */

describe('招标公告链接与明细展示', () => {
  it('链接可访问判断（SEC-016：仅放行 http/https，拒绝 ftp:/javascript:）', () => {
    expect(isBiddingUrlLinkable('http://www.baidu.com')).toBe(true)
    expect(isBiddingUrlLinkable('https://oa.example.com/a?b=1')).toBe(true)
    expect(isBiddingUrlLinkable('ftp://files.example.com/bid.pdf')).toBe(false)
    expect(isBiddingUrlLinkable('ftps://files.example.com/bid.pdf')).toBe(false)
    expect(isBiddingUrlLinkable('javascript:alert(1)')).toBe(false)
    expect(isBiddingUrlLinkable('abc')).toBe(false)
    expect(isBiddingUrlLinkable('')).toBe(false)
    expect(isBiddingUrlLinkable(null)).toBe(false)
  })

  it('公章名称以两个空格拼接（旧 Detail.vue:589-594）', () => {
    expect(buildSealUseNames({ sealDescsName: ['公章A', '公章B'] })).toBe('公章A  公章B')
    expect(buildSealUseNames({ sealDescsName: [] })).toBe('')
    expect(buildSealUseNames(null)).toBe('')
    expect(buildSealUseNames({})).toBe('')
  })

  it('证照名称与是否需要原件（旧 Detail.vue:266-267）', () => {
    expect(
      formatLicenceName({ ownerName: '张某', professionalName: '建造师', cateName: '注册类' })
    ).toBe('张某_建造师_注册类')
    expect(formatLicenceName(null)).toBe('')
    expect(needOriginalText(1)).toBe('是')
    expect(needOriginalText(0)).toBe('否')
    expect(needOriginalText(undefined)).toBe('否')
  })

  it('证照子表数值空串防御：数量/备注空串原样展示，needOriginal 空串判「否」', () => {
    // Number('') === 0：若裸写 Number(val)===1 之外的宽松判等需防空串误判；
    // 本端口显式判等，空串/空值一律「否」，与旧 Detail.vue:267 宽松相等结果一致
    expect(needOriginalText('')).toBe('否')
    expect(needOriginalText(null)).toBe('否')
    expect(needOriginalText('0')).toBe('否')
    expect(needOriginalText('1')).toBe('是')
    // 三段拼接空串不产生 NaN/0，仅保留旧有的 '_' 分隔符
    expect(formatLicenceName({ ownerName: '', professionalName: '', cateName: '' })).toBe('__')
  })
})

/* ------------------------------------------------------------------ */
/* 七之二、表单模型重置基线（AGENTS.md 铁律5：createBidFormModel 全字段）        */
/* ------------------------------------------------------------------ */

describe('投标表单模型重置基线（铁律5：同路由 bidId 切换前全字段重置的依据）', () => {
  it('createBidFormModel 全字段初始值（含保真键 qualiRequest/isProvince 为空串）', () => {
    expect(createBidFormModel()).toEqual({
      bidId: '',
      wfInstId: '',
      isProvince: '',
      province: '',
      city: '',
      projectCate: '',
      projectCateName: '',
      tenderMethod: '',
      tenderee: '',
      projectCode: '',
      projectName: '',
      projectCost: '',
      bidOpenDate: '',
      qualiRequest: '',
      otherRequest: '',
      projectOverview: '',
      biddingUrl: '',
      applyMan: '',
      applyManName: ''
    })
  })

  it('createBidOutfeeModel / createBidWfBaseMsgModel 初始值（外付与流程信息重置基线）', () => {
    expect(createBidOutfeeModel()).toEqual({
      ohterFee: '',
      costIncome: '',
      partnerUnit: '',
      partnerRela: ''
    })
    expect(createBidWfBaseMsgModel()).toEqual({ importance: '1', wfTitle: '', wfId: '' })
  })
})

/* ------------------------------------------------------------------ */
/* 八、检测域纯函数（旧 index.vue:80-100,279-286；detail.vue:118-130,396-407） */
/* ------------------------------------------------------------------ */

describe('检测业务状态文案', () => {
  it('合同类别（旧 index.vue:92-96）', () => {
    expect(detectionContractTypeText('')).toBe('/')
    expect(detectionContractTypeText(0)).toBe('合同')
    expect(detectionContractTypeText(1)).toBe('委托单')
  })

  it('业务状态与空值占位（旧 index.vue:80-87,97-100）', () => {
    expect(detectionProjectFinishStateText(0)).toBe('进行中')
    expect(detectionProjectFinishStateText(1)).toBe('已结束')
    expect(detectionProjectFinishStateText('')).toBe('')
    expect(detectionLeaderText('')).toBe('/')
    expect(detectionLeaderText('李某')).toBe('李某')
    expect(detectionDateContractText('')).toBe('/')
  })

  it('检测科目状态（旧 detail.vue:118-121）', () => {
    expect(subjectFinishStateText(0)).toBe('进行中')
    expect(subjectFinishStateText(1)).toBe('已结束')
  })
})

describe('检测业务查询与导出参数组装', () => {
  it('列表查询参数键与旧 paramDate 一致（旧 index.vue:135-144）', () => {
    expect(
      buildDetectionListQuery({
        ...DEFAULT_DETECTION_LIST_QUERY,
        projectName: '某工程',
        contractType: '0',
        projectFinishState: '1',
        dateContractBegin: '2026-01-01',
        dateContractEnd: '2026-01-31',
        pageNo: 2,
        pageSize: 20
      })
    ).toEqual({
      projectName: '某工程',
      projectLeader: '',
      contractType: '0',
      projectFinishState: '1',
      dateContractBegin: '2026-01-01',
      dateContractEnd: '2026-01-31',
      pageNo: 2,
      pageSize: 20
    })
  })

  it('导出参数与列表查询同键（旧 index.vue:279-286 obj2String(param)）', () => {
    const query = { ...DEFAULT_DETECTION_LIST_QUERY, projectName: '某工程' }
    expect(buildDetectionExportParams(query)).toEqual(buildDetectionListQuery(query))
  })

  it('科目/报告查询参数保持旧传参特征（projectId 实传 wfInstId，不带分页）', () => {
    expect(buildDetectionSubjectQuery(777)).toEqual({ projectId: 777 })
    expect(buildReportDetailQuery(777)).toEqual({ projectId: 777 })
    expect(buildReportListQuery(555)).toEqual({ subjectId: 555 })
  })
})

describe('检测完结确认文案（旧 index.vue:272；detail.vue:398-399）', () => {
  it('结束项目文案', () => {
    expect(buildFinishProjectConfirmMessage()).toBe('结束后将无法继续提交该项目下检测合同审批流程')
  })

  it('结束科目文案按 reportState 二选一', () => {
    expect(buildFinishSubjectConfirmMessage(0)).toContain('该类别下没有已通过审核的检测报告')
    expect(buildFinishSubjectConfirmMessage(1)).toBe(
      '结束后将无法继续提交该项目下该类别检测合同审批流程，请确认是否结束该检测服务'
    )
  })
})

/* ------------------------------------------------------------------ */
/* 九、查询条件与列表数据缓存（旧 projectUtil.js:1-38）                    */
/* ------------------------------------------------------------------ */

describe('投标项目管理缓存（旧 projectUtil.js 的 manage 逻辑键）', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('合并缓存查询条件与默认值', () => {
    expect(mergeBidQueryWithCache()).toEqual(DEFAULT_BID_MANAGE_QUERY)
    updateBidQueryCache({ ...DEFAULT_BID_MANAGE_QUERY, projectName: '某某公路', pageNo: 3 })
    const merged = mergeBidQueryWithCache()
    expect(merged.projectName).toBe('某某公路')
    expect(merged.pageNo).toBe(3)
    expect(merged.pageSize).toBe(10)
    expect(readBidQueryCache().projectName).toBe('某某公路')
  })

  it('列表数据缓存读写（旧 getProjectPageDataCache 无缓存返回空列表）', () => {
    expect(readBidPageDataCache()).toEqual([])
    updateBidPageDataCache([{ bidId: 1, projectName: '某某公路' }])
    expect(readBidPageDataCache()).toEqual([{ bidId: 1, projectName: '某某公路' }])
  })

  it('查询缓存逐键合并：本次查询键覆盖缓存旧键，历史遗留额外键原样保留（旧 Manage.vue:244-247）', () => {
    window.localStorage.setItem(
      `${swStorage.prefix}projectSearchParams_manage`,
      JSON.stringify({
        value: { projectName: '旧缓存', registrantName: '张三', pageNo: 3, legacyExtra: '旧值' },
        expires: 86400000,
        time: Date.now()
      })
    )
    updateBidQueryCache({ ...DEFAULT_BID_MANAGE_QUERY, projectName: '新查询', pageNo: 1 })
    const merged = mergeBidQueryWithCache()
    // 本次查询携带的全量键（含空串筛选项）覆盖缓存旧值，等价旧逐键写入
    expect(merged.projectName).toBe('新查询')
    expect(merged.pageNo).toBe(1)
    expect(merged.registrantName).toBe('')
    // 历史版本遗留、不在本次查询键集内的额外键原样保留（旧合并语义）
    // 注意：swStorage.get 入参为逻辑键（内部自动附加 _SW_<ENV>_ 前缀）
    const cachedExtra = swStorage.get<{ legacyExtra?: string }>('projectSearchParams_manage')
    expect(cachedExtra?.legacyExtra).toBe('旧值')
  })
})
