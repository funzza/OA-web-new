/**
 * 证照办理与证照管理模块纯函数单元测试（任务卡 T-0028）
 * 覆盖：证照类别树组装与过滤、身份证与日期、证照录入校验与组装、
 * 持有人变更组装、V2 编辑（licencePure.ts）；
 * 归还预警校验与载荷（licenceWarnPure.ts）；
 * 费用登记/台账/账单计算与参数组装（licenceCostPure.ts）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95（逐条见各用例注释）
 */

import { describe, it, expect } from 'vitest'
import {
  buildCateTreeLabel,
  buildHolderSummary,
  buildLicenceEditLicencePayload,
  buildLicenceInputPayload,
  buildLicencePageQuery,
  buildUpdateHolderPayload,
  createLicenceEditLicence,
  createLicenceInputForm,
  createLicencePageQuery,
  fillLicenceInputForm,
  filterCateTreeByKeyword,
  formatCateTreeNodes,
  formatDateText,
  formatDateTimeText,
  formatTypeSettingTreeNodes,
  isIdCardChecksumValid,
  isIdCardFormatValid,
  isPositiveNumber,
  resolveGenderText,
  resolveSexValue,
  setCateTreeExpanded,
  toTimestamp,
  validateLicenceEditLicence,
  validateLicenceInputForm
} from '@/modules/licence/composables/licencePure'
import {
  buildAccountFlowUrl,
  buildAccountQuery,
  buildAccountSavePayload,
  buildBillFlowUrl,
  buildCateCostSavePayload,
  canLaunchAccountFlow,
  createLicenceAccountQuery,
  createLicenceBillQuery,
  createLicenceExpenseQuery,
  fillAccountEditModel,
  normalizeAccountRow,
  parseStandardValue,
  toPercent,
  validateStandardValue
} from '@/modules/licence/composables/licenceCostPure'
import {
  buildLicenceWarnPayload,
  createLicenceWarnForm,
  fillLicenceWarnForm,
  isNonNegativeInteger,
  resolveLicenceWarnErrorMessage,
  validateLicenceWarnForm
} from '@/modules/licence/composables/licenceWarnPure'
import type { LicenceCateNode } from '@/api/licence'

/* ------------------------------------------------------------------ */
/* 一、证照类别树                                                       */
/* ------------------------------------------------------------------ */

describe('证照类别树组装（旧 Search.vue:392-409 formtTreeData）', () => {
  const tree: LicenceCateNode[] = [
    {
      cateId: 1,
      cateName: '注册类',
      subCates: [{ cateId: 11, cateName: '建造师', subCates: [] }]
    },
    { cateId: 2, cateName: '职称类', subCates: [] }
  ]

  it('subCates 组装为 title/children 两层树', () => {
    const nodes = formatCateTreeNodes(tree)
    expect(nodes).toHaveLength(2)
    expect(nodes[0].title).toBe('注册类')
    expect(nodes[0].children[0].title).toBe('建造师')
    expect(nodes[0].children[0].children).toEqual([])
  })

  it('空列表与非数组输入返回空数组', () => {
    expect(formatCateTreeNodes(undefined)).toEqual([])
    expect(formatCateTreeNodes(null)).toEqual([])
  })

  it('类别设置标题：个人叶子节点按 isFree 追加计费信息（旧 TypeSetting.vue:77-85）', () => {
    expect(
      buildCateTreeLabel({
        cateName: '助理工程师',
        licenceType: 2,
        isLeaf: 1,
        isFree: 0,
        price: 300
      })
    ).toBe('助理工程师(300)')
    expect(
      buildCateTreeLabel({ cateName: '助理工程师', licenceType: 2, isLeaf: 1, isFree: 1 })
    ).toBe('助理工程师(不计费)')
    expect(
      buildCateTreeLabel({ cateName: '助理工程师', licenceType: 2, isLeaf: 1, isFree: 2 })
    ).toBe('助理工程师(未设置金额)')
    expect(buildCateTreeLabel({ cateName: '公司证照', licenceType: 1 })).toBe('公司证照')
    expect(
      formatTypeSettingTreeNodes([
        {
          cateName: '父级',
          subCates: [{ cateName: '子级', licenceType: 2, isLeaf: 1, isFree: 0, price: 120 }]
        }
      ])[0].children[0].title
    ).toBe('子级(120)')
  })

  it('关键字过滤保留命中节点的全部祖先（旧 searchNodes 语义）', () => {
    const nodes = formatCateTreeNodes(tree)
    const filtered = filterCateTreeByKeyword(nodes, '建造')
    expect(filtered).toHaveLength(1)
    expect(filtered[0].title).toBe('注册类')
    expect(filtered[0].children[0].title).toBe('建造师')
    expect(filterCateTreeByKeyword(nodes, '')).toHaveLength(2)
    expect(filterCateTreeByKeyword(nodes, '不存在')).toEqual([])
  })

  it('全部展开/折叠递归作用于整棵树（旧 onCollapsed）', () => {
    const expanded = setCateTreeExpanded(formatCateTreeNodes(tree), true)
    expect(expanded[0].expanded).toBe(true)
    expect(expanded[0].children[0].expanded).toBe(true)
    const collapsed = setCateTreeExpanded(expanded, false)
    expect(collapsed[0].expanded).toBe(false)
    expect(collapsed[0].children[0].expanded).toBe(false)
  })
})

/* ------------------------------------------------------------------ */
/* 二、身份证与日期                                                     */
/* ------------------------------------------------------------------ */

describe('身份证校验（旧 validator.js:42,73 与 util.js:640-701）', () => {
  it('格式校验：15/18 位与末位 X 通过，其他不通过', () => {
    expect(isIdCardFormatValid('11010519491231002X')).toBe(true)
    expect(isIdCardFormatValid('110105494912310')).toBe(true)
    expect(isIdCardFormatValid('11010549491231002Y')).toBe(false)
    expect(isIdCardFormatValid('abc')).toBe(false)
  })

  it('校验位核验：合法身份证通过，篡改一位失败', () => {
    expect(isIdCardChecksumValid('11010519491231002X')).toBe(true)
    expect(isIdCardChecksumValid('110105194912310021')).toBe(false)
    expect(isIdCardChecksumValid('123')).toBe(false)
  })
})

describe('日期与时间戳（旧 util.js:143-175、Maintain.vue:1328-1349）', () => {
  it('formatDateText 输出 yyyy-MM-dd', () => {
    expect(formatDateText('2026-03-05T08:00:00')).toBe('2026-03-05')
    expect(formatDateText(new Date(2026, 2, 5))).toBe('2026-03-05')
    expect(formatDateText('')).toBe('')
  })

  it('formatDateTimeText 输出 yyyy-MM-dd HH:mm:ss', () => {
    expect(formatDateTimeText(new Date(2026, 2, 5, 9, 8, 7))).toBe('2026-03-05 09:08:07')
  })

  it('toTimestamp 空值返回空串（旧 formatTimeStamp 语义）', () => {
    expect(toTimestamp('')).toBe('')
    expect(toTimestamp(null)).toBe('')
    expect(toTimestamp('2026-03-05T00:00:00')).toBe(new Date('2026-03-05T00:00:00').getTime())
  })
})

/* ------------------------------------------------------------------ */
/* 三、证照录入                                                         */
/* ------------------------------------------------------------------ */

describe('证照录入表单校验（旧 LicenceManEdit.vue:494-518 ok + validateForm）', () => {
  it('公司证照：证照名称必填、证照类别必填', () => {
    const form = createLicenceInputForm()
    form.cateId = 10
    form.cateName = '建造师'
    expect(validateLicenceInputForm(form, 1)).toEqual({ valid: false, message: '证照名称不能为空' })
    form.professionalName = '一级建造师'
    expect(validateLicenceInputForm(form, 1).valid).toBe(true)
  })

  it('个人证照：姓名/性别/身份证号（格式）必填', () => {
    const form = createLicenceInputForm()
    expect(validateLicenceInputForm(form, 2).message).toBe('证照类别不能为空')
    form.cateId = 10
    form.cateName = '建造师'
    expect(validateLicenceInputForm(form, 2).message).toBe('姓名不能为空')
    form.ownerName = '张三'
    form.sex = ''
    expect(validateLicenceInputForm(form, 2).message).toBe('性别不能为空')
    form.sex = '1'
    expect(validateLicenceInputForm(form, 2).message).toBe('身份证号码不能为空')
    form.idCard = '12345'
    expect(validateLicenceInputForm(form, 2).message).toBe('请输入正确的身份证号码')
    form.idCard = '11010519491231002X'
    expect(validateLicenceInputForm(form, 2).valid).toBe(true)
  })

  it('日费用：正数/0/空通过，非数字不通过（旧 validator.js:84-86 is_positive）', () => {
    expect(isPositiveNumber('12.5')).toBe(true)
    expect(isPositiveNumber(0)).toBe(true)
    expect(isPositiveNumber('')).toBe(true)
    expect(isPositiveNumber('abc')).toBe(false)
    const form = createLicenceInputForm()
    form.cateId = 1
    form.cateName = 'x'
    form.dayFee = 'abc'
    expect(validateLicenceInputForm(form, 1).message).toBe('证照名称不能为空')
    form.professionalName = '一级建造师'
    expect(validateLicenceInputForm(form, 1).message).toBe('日费用必须为有效的数字')
  })
})

describe('证照录入载荷组装（旧 LicenceManEdit.vue:626-651 onOk）', () => {
  it('日期格式化为 yyyy-MM-dd、gender 由 sex 转中文、附件挂 fileInfos、checked 恒 false', () => {
    const form = createLicenceInputForm()
    form.cateId = 10
    form.cateName = '建造师'
    form.ownerName = '张三'
    form.sex = '1'
    form.idCard = '11010519491231002X'
    form.issuing = '2026-03-05T10:00:00'
    form.yearlyInspection = '2027-03-05T10:00:00'
    const payload = buildLicenceInputPayload(form, [{ fileId: 99, fileName: '证书.pdf' }])
    expect(payload.issuing).toBe('2026-03-05')
    expect(payload.yearlyInspection).toBe('2027-03-05')
    expect(payload.gender).toBe('男')
    expect(payload.checked).toBe(false)
    expect(payload.fileInfos).toEqual([{ fileId: 99, fileName: '证书.pdf' }])
    expect(resolveGenderText('0')).toBe('女')
  })

  it('编辑态回填：editForm 覆盖同名字段、数字 sex 归一为字符串并格式化日期（修复 P1-1）', () => {
    const filled = fillLicenceInputForm({
      licenceId: 7,
      ownerName: '李四',
      sex: 0,
      issuing: 1760000000000,
      yearlyInspection: 1790000000000,
      remark: '备注'
    })
    expect(filled.licenceId).toBe(7)
    expect(filled.ownerName).toBe('李四')
    expect(filled.sex).toBe('0')
    expect(filled.issuing).toBe(formatDateText(1760000000000))
    expect(filled.yearlyInspection).toBe(formatDateText(1790000000000))
  })
})

/* ------------------------------------------------------------------ */
/* 四、证照查询与持有人                                                 */
/* ------------------------------------------------------------------ */

describe('证照分页查询（旧 Search.vue:410-418,626）', () => {
  it('默认参数与 licenceType 挂载', () => {
    const query = createLicencePageQuery()
    expect(query).toEqual({
      ownerName: '',
      idCard: '',
      keyword: '',
      cateId: 0,
      pageNo: 1,
      pageSize: 10,
      professionalName: ''
    })
    expect(buildLicencePageQuery(query, 2)).toMatchObject({ licenceType: 2 })
  })
})

describe('持有人视图（旧 Search.vue:700-717 / Maintain.vue:1208-1282）', () => {
  it('摘要组装：性别中文、证书数量取 list 长度', () => {
    const summary = buildHolderSummary({
      idCard: '11010519491231002X',
      ownerName: '张三',
      sex: 1,
      companyName: '甲公司',
      list: [{ licenceId: 1 }, { licenceId: 2 }]
    })
    expect(summary).toEqual({
      idCard: '11010519491231002X',
      ownerName: '张三',
      sex: '男',
      companyName: '甲公司',
      licenceNum: 2
    })
  })

  it('性别回传：中文转 1/0、数字原样（旧 editHolderOk:1252-1257）', () => {
    expect(resolveSexValue('男')).toBe(1)
    expect(resolveSexValue('女')).toBe(0)
    expect(resolveSexValue(1)).toBe(1)
    expect(resolveSexValue('0')).toBe(0)
  })

  it('变更持有人载荷：licenceIdList + 姓名/性别/身份证/公司', () => {
    const payload = buildUpdateHolderPayload({
      licenceList: [{ licenceId: 1 }, { licenceId: 2 }],
      holderInfo: { idCard: 'x', ownerName: '张三', sex: '男', companyName: '', licenceNum: 2 },
      companyId: 88
    })
    expect(payload).toEqual({
      licenceIdList: [1, 2],
      ownerName: '张三',
      sex: 1,
      idCard: 'x',
      companyId: 88
    })
  })
})

describe('证照编辑弹窗 V2（旧 Maintain.vue:585-593,1352-1380）', () => {
  it('默认值显式包含 licenceId: undefined，Object.assign 重置新增态不残留旧 licenceId（修复 P0-1）', () => {
    const target = createLicenceEditLicence({
      licenceId: 3,
      licenceNo: 'A001',
      cateId: 5,
      cateName: '建造师'
    })
    expect(target.licenceId).toBe(3)
    Object.assign(target, createLicenceEditLicence(null))
    expect('licenceId' in target).toBe(true)
    expect(target.licenceId).toBeUndefined()
    expect(validateLicenceEditLicence(target).message).toBe('请选择证件分类')
    target.cateId = 5
    expect(validateLicenceEditLicence(target).valid).toBe(true)
  })

  it('行数据回填并格式化日期；保存载荷日期补全时分秒', () => {
    const model = createLicenceEditLicence({
      licenceId: 3,
      licenceNo: 'A001',
      cateId: 5,
      cateName: '建造师'
    })
    expect(model.licenceNo).toBe('A001')
    model.issuing = formatDateTimeText(new Date(2026, 2, 5))
    const payload = buildLicenceEditLicencePayload(model)
    expect(payload.issuing).toBe('2026-03-05 00:00:00')
    expect(payload.yearlyInspection).toBe('')
  })
})

/* ------------------------------------------------------------------ */
/* 五、归还预警                                                         */
/* ------------------------------------------------------------------ */

describe('归还提醒设置（旧 BackWarnSet.vue:107-133,196-218）', () => {
  it('非负整数校验', () => {
    expect(isNonNegativeInteger(30)).toBe(true)
    expect(isNonNegativeInteger('0')).toBe(true)
    expect(isNonNegativeInteger('')).toBe(false)
    expect(isNonNegativeInteger('-1')).toBe(false)
    expect(isNonNegativeInteger('1.5')).toBe(false)
  })

  it('三个天数逐一校验，区分空值与负数提示（修复 P1-8）', () => {
    const form = createLicenceWarnForm()
    expect(validateLicenceWarnForm(form).message).toBe(
      '省内项目证照归还提前预警天数不能为空|省内项目证照归还提前预警天数不可为负'
    )
    expect(resolveLicenceWarnErrorMessage(form)).toBe('省内项目证照归还提前预警天数不能为空')
    form.inDays = '-5'
    expect(resolveLicenceWarnErrorMessage(form)).toBe('省内项目证照归还提前预警天数不可为负')
    form.inDays = 30
    form.outDays = '1.5'
    expect(resolveLicenceWarnErrorMessage(form)).toBe('省外项目证照归还提前预警天数不可为负')
    form.outDays = 60
    form.days = 90
    expect(validateLicenceWarnForm(form).valid).toBe(true)
    expect(resolveLicenceWarnErrorMessage(form)).toBe('')
  })

  it('回填仅覆盖同名字段；保存载荷合并原配置其余字段', () => {
    const info = { seqId: 5, inDays: 30, outDays: 60, days: 90, entId: 1, createMan: 'admin' }
    const form = fillLicenceWarnForm(info)
    expect(form).toEqual({ seqId: 5, inDays: 30, outDays: 60, days: 90 })
    const payload = buildLicenceWarnPayload({ ...form, days: 120 }, info)
    expect(payload).toMatchObject({
      seqId: 5,
      inDays: 30,
      outDays: 60,
      days: 120,
      entId: 1,
      createMan: 'admin'
    })
  })
})

/* ------------------------------------------------------------------ */
/* 六、证件费用登记                                                     */
/* ------------------------------------------------------------------ */

describe('证件费用登记（旧 Expense.vue:77-82,196-214）', () => {
  it('查询默认参数 entId 旧版硬编码 1 原样保留', () => {
    expect(createLicenceExpenseQuery()).toEqual({
      pageNo: 1,
      pageSize: 10,
      entId: '1',
      cateName: ''
    })
  })

  it('保存载荷：年金额与折价比例写回整行', () => {
    expect(buildCateCostSavePayload({ cateId: 1, cateName: 'x' }, 100, '0.9')).toEqual({
      cateId: 1,
      cateName: 'x',
      price: 100,
      discount: '0.9'
    })
  })
})

/* ------------------------------------------------------------------ */
/* 七、证件费用台账                                                     */
/* ------------------------------------------------------------------ */

describe('证件费用台账（旧 Account.vue:260-270,400-408,484-581）', () => {
  it('查询默认参数（旧 paramData 五个筛选均为空串）', () => {
    expect(createLicenceAccountQuery()).toEqual({
      pageNo: 1,
      pageSize: 10,
      ownerName: '',
      cateName: '',
      payMode: '',
      isStaff: '',
      isFree: '',
      isCompany: '',
      addItems: ''
    })
  })

  it('百分数转换保留最多 4 位小数精度且消除 IEEE-754 浮点尾差（修复 P1-6）', () => {
    expect(toPercent(0.7)).toBe('70.0%')
    expect(toPercent(0.1234)).toBe('12.34%')
    expect(parseStandardValue('70%')).toBe(0.7)
    expect(parseStandardValue('12.34%')).toBe(0.1234)
    expect(parseStandardValue('57.12%')).toBe(0.5712)
    expect(parseStandardValue(toPercent(0.1234))).toBe(0.1234)
  })

  it('公司标准/增项标准校验：格式、还原后范围 0~1、还原后精度 4 位', () => {
    expect(validateStandardValue('0.7', '公司标准').valid).toBe(true)
    expect(validateStandardValue('70%', '公司标准').valid).toBe(true)
    expect(validateStandardValue('70.0%', '公司标准').valid).toBe(true)
    expect(validateStandardValue('12.34%', '公司标准').valid).toBe(true)
    expect(validateStandardValue('57.12%', '公司标准').valid).toBe(true)
    expect(validateStandardValue('abc', '公司标准').message).toBe('公司标准只能为浮点数或百分数 ！')
    expect(validateStandardValue('1.5', '公司标准').message).toBe('公司标准范围：0 ~ 1 ！')
    expect(validateStandardValue('150%', '公司标准').message).toBe('公司标准范围：0 ~ 1 ！')
    expect(validateStandardValue('12.345%', '公司标准').message).toBe('公司标准数值精度为4位小数')
    expect(validateStandardValue('0.12345', '公司标准').message).toBe('公司标准数值精度为4位小数')
    expect(validateStandardValue('0.1234', '公司标准').valid).toBe(true)
  })

  it('行预处理：标准列转百分数、实际金额空取参考金额', () => {
    const row = normalizeAccountRow({
      companyStandard: 0.7,
      addItemsStandard: 1,
      realAmount: '',
      amount: 500
    })
    expect(row.companyStandard).toBe('70.0%')
    expect(row.addItemsStandard).toBe('100.0%')
    expect(row.realAmount).toBe(500)
  })

  it('保存载荷：编辑值写回整行，Jackson2Object 空串归一为默认枚举防止后端拆箱 NPE（修复 P1-7）', () => {
    const edit = fillAccountEditModel({
      isStaff: '',
      isFree: 0,
      payMode: '',
      isCompany: 0,
      companyStandard: '70.0%',
      addItems: 1,
      addItemsStandard: '80.0%',
      realAmount: 100,
      payRemark: '协议减免'
    })
    expect(edit.isStaff).toBe(0)
    expect(edit.payMode).toBe(0)
    expect(edit.payRemark).toBe('协议减免')
    const payload = buildAccountSavePayload({ licenceId: 9, amount: 300 }, edit)
    expect(payload.licenceId).toBe(9)
    expect(payload.isStaff).toBe(0)
    expect(payload.payMode).toBe(0)
    expect(payload.companyStandard).toBe(0.7)
    expect(payload.addItemsStandard).toBe(0.8)
    const freePayload = buildAccountSavePayload(
      { licenceId: 9, amount: 300 },
      { ...edit, isFree: 1 }
    )
    expect(freePayload.amount).toBe(0)
    expect(freePayload.realAmount).toBe(0)
    expect(freePayload.companyStandard).toBe(0.7)
  })

  it('下拉为空串时不带条件（旧 search 语义）', () => {
    const query = buildAccountQuery(createLicenceAccountQuery(), { payMode: null, isStaff: null })
    expect(query.payMode).toBe('')
    expect(query.isStaff).toBe('')
    expect(buildAccountQuery(createLicenceAccountQuery(), { payMode: '1' }).payMode).toBe('1')
  })

  it('不计费禁用发起流程；跳转地址带 licenceId', () => {
    expect(canLaunchAccountFlow({ isFree: 1 })).toBe(false)
    expect(canLaunchAccountFlow({ isFree: 0 })).toBe(true)
    expect(buildAccountFlowUrl(66)).toBe('/flow/ConstructorLicenceExpense?licenceId=66')
    expect(buildBillFlowUrl('11010519491231002X')).toBe(
      '/flow/ConstructorLicenceExpense?idCard=11010519491231002X'
    )
  })
})

/* ------------------------------------------------------------------ */
/* 八、证件费用账单                                                     */
/* ------------------------------------------------------------------ */

describe('证件费用账单（旧 Bill.vue:84-91,223-230）', () => {
  it('默认参数 payMode 为月付', () => {
    expect(createLicenceBillQuery()).toEqual({
      pageNo: 1,
      pageSize: 10,
      orgName: '',
      ownerName: '',
      idCard: '',
      payMode: 0
    })
  })
})
