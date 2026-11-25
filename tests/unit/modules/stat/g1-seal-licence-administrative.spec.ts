/**
 * T-0036 印章证照组单测 ③：入退宿统计（/stat/administrative，员工入退宿台账）
 *
 * 对照旧④ views/stat/administrative/index.vue（479 行）：
 * - 纯函数：查询体（remark:'' 冗余死参数保留，g1·G-15）、列表装饰（ordNum/入退宿文案，
 *   严格 switch 1/0）、表单默认值（companyState=1）、必填校验（键序 inOutStay 先于
 *   sex、0 不算空）、stayDate 毫秒时间戳（旧 util.formatTimeStamp）、提交体展平、
 *   行点击灌表单（仅同名字段）
 * - 视图 mount 冒烟：挂载即查 pageStay、添加/编辑弹窗怪交互保真（g1·G-12）、
 *   保存分流 save/update、删除 confirm 链路
 * src/api/stat 以 vi.mock 替换，不依赖真实后端（D19）
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessage, ElMessageBox } from 'element-plus'
import { mockElMessage, mockElMessageBoxConfirm } from '../../../helpers'
import {
  applyStayRowToForm,
  buildStayRptQuery,
  buildStayRptSavePayload,
  createDefaultStayRptForm,
  decorateStayRptRows,
  isStayRptValueEmpty,
  toStayDateTimestamp,
  useAdministrativeStay,
  validateStayRptForm,
  type StayRptRow
} from '@/modules/stat/composables/useAdministrativeStay'
import { normalizeReportPageNo } from '@/modules/stat/composables/attenAllegeReportShared'
import AdministrativeStayDialog from '@/modules/stat/components/AdministrativeStayDialog.vue'
import StatAdministrativeView from '@/modules/stat/views/StatAdministrativeView.vue'

/* ---------------- src/api/stat mock（本页涉及函数） ---------------- */

const apiMocks = vi.hoisted(() => ({
  pageStayRptApi: vi.fn(),
  saveStayRptApi: vi.fn(),
  updateStayRptApi: vi.fn(),
  deleteStayRptApi: vi.fn()
}))

vi.mock('@/api/stat', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/stat')>()),
  ...apiMocks
}))

/** 列表 fixture（字段对齐旧④ fields） */
const STAY_ROW = {
  seqId: 5,
  stayPerson: '张三',
  deptName: '工程部',
  goodsName: '被子',
  phone: '13800000000',
  inOutStay: 1,
  stayNumber: 'A-101',
  stayDate: '2026-01-02 00:00:00',
  remark: '备注'
}

function mockPage() {
  apiMocks.pageStayRptApi.mockResolvedValue({
    list: [STAY_ROW, { ...STAY_ROW, seqId: 6, stayPerson: '李四', inOutStay: 0 }],
    total: 2,
    pages: 1
  })
  apiMocks.saveStayRptApi.mockResolvedValue({ code: 0 })
  apiMocks.updateStayRptApi.mockResolvedValue({ code: 0 })
  apiMocks.deleteStayRptApi.mockResolvedValue({ code: 0 })
}

beforeEach(() => {
  vi.clearAllMocks()
  mockPage()
  mockElMessage()
  mockElMessageBoxConfirm('confirm')
})

afterEach(() => {
  document.querySelectorAll('.el-overlay, .el-popper').forEach((node) => node.remove())
})

/** 找按钮（含弹窗 footer 内按钮） */
function findButton(wrapper: ReturnType<typeof mount>, text: string) {
  return wrapper.findAll('button').find((item) => item.text().trim() === text)
}

/* ==================== 一、纯函数 ==================== */

describe('buildStayRptQuery 查询体（旧④:136-142,432-434）', () => {
  it("含冗余 remark:''（无控件的死参数原样保留，g1·G-15）", () => {
    expect(buildStayRptQuery({ stayPerson: '', inOutStay: '' }, 1, 10)).toEqual({
      pageNo: 1,
      pageSize: 10,
      stayPerson: '',
      inOutStay: '',
      remark: ''
    })
  })

  it('筛选值与分页原样上送（类型为字符串值）', () => {
    expect(buildStayRptQuery({ stayPerson: '张三', inOutStay: '0' }, 3, 10)).toMatchObject({
      stayPerson: '张三',
      inOutStay: '0',
      pageNo: 3
    })
  })
})

describe('decorateStayRptRows 列表装饰（旧④:436-446）', () => {
  it('ordNum=前端序号；inOutStay 严格 1→入宿 / 0→退宿，其余空串', () => {
    const rows = decorateStayRptRows([{ inOutStay: 1 }, { inOutStay: 0 }, { inOutStay: '1' }])
    expect(rows.map((row) => row.ordNum)).toEqual([1, 2, 3])
    expect(rows.map((row) => row.inOutStayName)).toEqual(['入宿', '退宿', ''])
  })

  it('空列表兜底', () => {
    expect(decorateStayRptRows(undefined)).toEqual([])
  })
})

describe('createDefaultStayRptForm 默认值（旧④:144-223）', () => {
  it('companyState 默认 1，其余空串，隐藏字段齐全', () => {
    const form = createDefaultStayRptForm()
    expect(form.companyState).toBe(1)
    expect(form.seqId).toBe('')
    expect(form.stayDate).toBe('')
    expect(form.staffName).toBe('')
    expect(form.state).toBe('')
    expect(form.orgId).toBe('')
    expect(form.stFileId).toBe('')
  })
})

describe('isStayRptValueEmpty / validateStayRptForm 校验（旧 validator.js:476-478,486-488）', () => {
  it('0 不算空（sex=0 女 / inOutStay=0 退宿可过必填）', () => {
    expect(isStayRptValueEmpty(0)).toBe(false)
    expect(isStayRptValueEmpty('')).toBe(true)
    expect(isStayRptValueEmpty(undefined)).toBe(true)
  })

  it('键序保真：inOutStay 先于 sex 报错（「合同类型不能为空」为旧 ruleTexts 原文）', () => {
    const form = createDefaultStayRptForm()
    expect(validateStayRptForm(form)).toEqual({ valid: false, message: '合同类型不能为空' })
    form.inOutStay = 1
    expect(validateStayRptForm(form)).toEqual({ valid: false, message: '性别不能为空' })
    form.sex = 0
    expect(validateStayRptForm(form)).toEqual({ valid: true })
  })
})

describe('toStayDateTimestamp stayDate 毫秒时间戳（旧 util.formatTimeStamp，LI-118①）', () => {
  it('空值回空串；yyyy-MM-dd 字符串按 new Date 取毫秒；时间戳数字原样', () => {
    expect(toStayDateTimestamp('')).toBe('')
    expect(toStayDateTimestamp(undefined)).toBe('')
    expect(toStayDateTimestamp('2026-03-01')).toBe(new Date('2026-03-01').getTime())
    const stamp = new Date(2026, 2, 1, 8, 0, 0).getTime()
    expect(toStayDateTimestamp(stamp)).toBe(stamp)
  })
})

describe('buildStayRptSavePayload 提交体（旧④:377-382）', () => {
  it('展平全字段并仅改写 stayDate 为毫秒时间戳（隐藏字段随体上送）', () => {
    const form = createDefaultStayRptForm()
    form.stayPerson = '张三'
    form.sex = 1
    form.inOutStay = 0
    form.stayDate = '2026-03-01'
    const payload = buildStayRptSavePayload(form)
    expect(payload.stayPerson).toBe('张三')
    expect(payload.sex).toBe(1)
    expect(payload.inOutStay).toBe(0)
    expect(payload.stayDate).toBe(new Date('2026-03-01').getTime())
    expect(payload.companyState).toBe(1)
    expect(payload.remark).toBe('')
    expect(payload.seqId).toBe('')
  })
})

describe('applyStayRowToForm 行点击灌表单（旧④:452-462）', () => {
  it('仅回填表单已声明字段，行内其余键（如 ordNum）不灌入', () => {
    const form = createDefaultStayRptForm()
    const row: StayRptRow = { ...STAY_ROW, ordNum: 1, inOutStayName: '入宿' }
    applyStayRowToForm(row, form)
    expect(form.seqId).toBe(5)
    expect(form.stayPerson).toBe('张三')
    expect(form.deptName).toBe('工程部')
    expect(form.stayDate).toBe('2026-01-02 00:00:00')
    // 前端装饰列 ordNum 不在表单字段集内，不应被灌入（受控复制仅覆盖表单字段）
    expect(Object.prototype.hasOwnProperty.call(form, 'ordNum')).toBe(false)
  })

  /* P1-1 审查强制用例②：连续切两行，后一行可选字段缺省时归默认值而非残留前一行值 */
  it('连续切两行：后一行可选字段缺省时归默认空值，不残留前一行值（P1-1）', () => {
    const form = createDefaultStayRptForm()
    // 第一行：remark='A'、goodsName 有值、phone 有值
    applyStayRowToForm(
      { seqId: 5, stayPerson: '张三', inOutStay: 1, remark: 'A', goodsName: '被子', phone: '138' },
      form
    )
    expect(form.remark).toBe('A')
    expect(form.goodsName).toBe('被子')
    // 第二行：仅必填，可选字段 remark/goodsName/phone 缺省（undefined）
    applyStayRowToForm({ seqId: 6, stayPerson: '李四', inOutStay: 0 }, form)
    expect(form.seqId).toBe(6)
    expect(form.stayPerson).toBe('李四')
    // 关键：全量初始化后未复制 → 归默认空值，而非残留第一行 'A'/'被子'/'138'
    expect(form.remark).toBe('')
    expect(form.goodsName).toBe('')
    expect(form.phone).toBe('')
    // companyState 保持默认 1
    expect(form.companyState).toBe(1)
  })
})

/* P1-1 审查强制用例①：先点表行灌 seqId，再点「添加」——新增弹窗应清空 seqId 走 save */
describe('addStaffComtract 全量重置（P1-1：先点行再添加不得残留 seqId）', () => {
  it('rowClicked 灌入 seqId 后再 addStaffComtract：form.seqId 归空，onOk 走 save 不走 update', async () => {
    const stat = useAdministrativeStay()
    const row: StayRptRow = {
      seqId: 5,
      stayPerson: '张三',
      deptName: '工程部',
      inOutStay: 1,
      sex: 1,
      stayDate: '2026-01-02 00:00:00',
      ordNum: 1,
      inOutStayName: '入宿'
    }
    // 先点行：灌入 seqId=5（不开弹窗）
    stat.rowClicked(row)
    expect(stat.form.seqId).toBe(5)

    // 再点「添加」：应全量重置，seqId 归空
    stat.addStaffComtract()
    expect(stat.showModal.value).toBe(true)
    expect(stat.form.seqId).toBe('')
    expect(stat.form.stayPerson).toBe('')

    // 补齐必填后提交：应走 save（新增）而非 update（覆盖旧记录）
    stat.form.inOutStay = 1
    stat.form.sex = 0
    stat.form.stayDate = '2026-03-01'
    const ok = await stat.onOk()

    expect(ok).toBe(true)
    expect(apiMocks.saveStayRptApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.updateStayRptApi).not.toHaveBeenCalled()
    expect(apiMocks.saveStayRptApi.mock.calls[0][0]).toMatchObject({
      seqId: '',
      stayPerson: '',
      inOutStay: 1,
      sex: 0
    })
  })
})

/* normalizeReportPageNo 边界（g1/g2 共 7 处 pageNum 守卫公共函数） */
describe('normalizeReportPageNo 分页页码归一（防 Jackson2Object 空串 "" 陷阱）', () => {
  const FALLBACK = 3

  it("空串 '' / null / undefined → 返回 fallback（不把 '' 当 0）", () => {
    expect(normalizeReportPageNo('', FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo(null, FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo(undefined, FALLBACK)).toBe(FALLBACK)
  })

  it('0 / 负数 → 返回 fallback（页码必须 ≥ 1）', () => {
    expect(normalizeReportPageNo(0, FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo(-1, FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo('-5', FALLBACK)).toBe(FALLBACK)
  })

  it("Infinity / 'abc' / 非有限数值 → 返回 fallback", () => {
    expect(normalizeReportPageNo(Infinity, FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo(-Infinity, FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo('abc', FALLBACK)).toBe(FALLBACK)
    expect(normalizeReportPageNo(Number.NaN, FALLBACK)).toBe(FALLBACK)
  })

  it("合法 '2'（字符串）/ 2（数字）→ 返回对应正整数", () => {
    expect(normalizeReportPageNo('2', FALLBACK)).toBe(2)
    expect(normalizeReportPageNo(2, FALLBACK)).toBe(2)
    expect(normalizeReportPageNo(1, FALLBACK)).toBe(1)
  })
})

/* ==================== 二、视图 mount 冒烟 ==================== */

describe('StatAdministrativeView 入退宿台账 mount 冒烟', () => {
  it('挂载即查 pageStay 并渲染装饰列（序号/入宿/退宿/入退宿日期格式化）', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(apiMocks.pageStayRptApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.pageStayRptApi.mock.calls[0][0]).toEqual({
      pageNo: 1,
      pageSize: 10,
      stayPerson: '',
      inOutStay: '',
      remark: ''
    })
    const text = wrapper.text()
    expect(text).toContain('入住人')
    expect(text).toContain('张三')
    expect(text).toContain('李四')
    expect(text).toContain('入宿')
    expect(text).toContain('退宿')
    expect(text).toContain('2026-01-02')
    // 旧④:273 空 key「部门」死列保真保留表头
    expect(text).toContain('部门')
    wrapper.unmount()
  })

  it('添加弹窗：空表单确定被必填拦截（消息保真）；补齐后 save 且 stayDate 转毫秒（旧④:366-401）', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    await findButton(wrapper, '添加')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(AdministrativeStayDialog)
    expect(dialog.exists()).toBe(true)
    expect(dialog.props('title')).toBe('新增员工合同信息')

    await findButton(wrapper, '确定')?.trigger('click')
    await flushPromises()
    expect(ElMessage.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: '合同类型不能为空', duration: 3000 })
    )
    expect(apiMocks.saveStayRptApi).not.toHaveBeenCalled()

    // 补齐必填（直接改 reactive form prop）后保存走 save 分支
    const form = dialog.props('form')
    form.inOutStay = 1
    form.sex = 0
    form.stayDate = '2026-03-01'
    await findButton(wrapper, '确定')?.trigger('click')
    await flushPromises()
    expect(apiMocks.saveStayRptApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.saveStayRptApi.mock.calls[0][0]).toMatchObject({
      stayPerson: '',
      sex: 0,
      inOutStay: 1,
      stayDate: new Date('2026-03-01').getTime(),
      companyState: 1,
      remark: ''
    })
    expect(ElMessage.success).toHaveBeenCalledWith(
      expect.objectContaining({ message: '添加员工信息成功！', duration: 1500 })
    )
    wrapper.unmount()
  })

  it('行点击灌表单 + 编辑确定走 update 分支（旧怪交互保真：编辑不回填 seqId，g1·G-12）', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    // 先点行（灌表单，不开弹窗）
    const row = wrapper.find('.el-table__row')
    await row.trigger('click')
    await flushPromises()
    let dialog = wrapper.findComponent(AdministrativeStayDialog)
    expect(dialog.props('modelValue')).toBe(false)

    // 再点行内「编辑」开弹窗，表单已被行数据灌入 → 确定走 update
    await findButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    dialog = wrapper.findComponent(AdministrativeStayDialog)
    expect(dialog.props('title')).toBe('修改员工合同信息')
    const form = dialog.props('form')
    expect(form.seqId).toBe(5)
    expect(form.stayPerson).toBe('张三')

    // 行数据无 sex 字段（旧页同此），补齐必填后确定
    form.sex = 1
    await findButton(wrapper, '确定')?.trigger('click')
    await flushPromises()
    expect(apiMocks.updateStayRptApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.updateStayRptApi.mock.calls[0][0]).toMatchObject({
      seqId: 5,
      stayPerson: '张三',
      inOutStay: 1,
      sex: 1
    })
    wrapper.unmount()
  })

  it('直接点「编辑」按钮：同次点击冒泡灌行数据（旧 tr 级 row-clicked 不过滤按钮），确定走 update（g1·G-12）', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    // 未单独点行，直接点行内「编辑」——点击冒泡到行，表单被同次点击灌入行数据
    await findButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(AdministrativeStayDialog)
    expect(dialog.props('title')).toBe('修改员工合同信息')
    const form = dialog.props('form')
    expect(form.seqId).toBe(5)
    form.sex = 1
    await findButton(wrapper, '确定')?.trigger('click')
    await flushPromises()
    // seqId 已随冒泡灌入 → update 分支（旧 updateCarMessage 不按 seqId 拉取，全靠行点击）
    expect(apiMocks.updateStayRptApi).toHaveBeenCalledTimes(1)
    expect(apiMocks.saveStayRptApi).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('删除：confirm 通过后 GET deleteStayRpt 并刷新列表（旧④:463-472）', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()
    apiMocks.pageStayRptApi.mockClear()
    await findButton(wrapper, '删除')?.trigger('click')
    await flushPromises()
    expect(ElMessageBox.confirm).toHaveBeenCalledWith(
      '您确认删除该条信息吗？',
      '提示',
      expect.objectContaining({ type: 'warning' })
    )
    expect(apiMocks.deleteStayRptApi).toHaveBeenCalledWith(5)
    expect(ElMessage.success).toHaveBeenCalledWith(
      expect.objectContaining({ message: '删除成功！', duration: 1500 })
    )
    expect(apiMocks.pageStayRptApi).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('联系方式列接入 OaSensitiveText 默认脱敏，点击显隐显示明文且编辑弹窗仍回填明文', async () => {
    const wrapper = mount(StatAdministrativeView, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(wrapper.text()).toContain('138****0000')
    expect(wrapper.text()).not.toContain('13800000000')

    const toggleBtn = wrapper.find('.oa-sensitive-toggle')
    expect(toggleBtn.exists()).toBe(true)
    await toggleBtn.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('13800000000')

    // 点击编辑弹窗时 v-model 输入表单依然承接原始明文手机号
    await findButton(wrapper, '编辑')?.trigger('click')
    await flushPromises()
    const dialog = wrapper.findComponent(AdministrativeStayDialog)
    expect(dialog.props('form').phone).toBe('13800000000')
    wrapper.unmount()
  })
})
