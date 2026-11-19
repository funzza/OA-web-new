/**
 * 入退宿统计（员工入退宿台账）composable 与纯函数（T-0036 印章证照组）
 *
 * 对照旧④ views/stat/administrative/index.vue（479 行，行号相对旧仓 src/views/stat/）：
 * 页面实为增删改查台账，无统计图表/导出/权限码；四条接口旧在组件内直调 httpCall，
 * 本卡收敛进 src/api/stat/seal-licence.ts（D18 零直调 axios）。
 *
 * 承接旧行为：
 * - 查询体 staffContractParam（旧④:136-142）：pageNo/pageSize/stayPerson/inOutStay/
 *   remark:''（无控件恒空串的冗余死参数原样保留，g1·G-15）
 * - 列表装饰（旧④:436-446）：ordNum=index+1；inOutStay 严格 switch 1→'入宿'/0→'退宿'
 * - 行点击按同名字段灌表单、不开弹窗（旧④:452-462）；弹窗关闭重置表单（旧④:302-314）
 * - 保存（旧④:366-401 onOk）：validateForm（键序 inOutStay 先于 sex，0 不算空）→
 *   展平取值 → stayDate 转**毫秒时间戳**（util.formatTimeStamp，空值 ''，utils/util.js:172-175）
 *   → seqId 非空 update / 空 save；「编辑」按钮不按 seqId 回填（g1·G-12 怪交互保真）
 * - 日期控件旧 <vue-datepicker-local> 未注册不渲染（g1·G-10/LI-118①）：统一换
 *   el-date-picker，提交仍转毫秒时间戳
 * - 删除（旧④:463-472）：confirm「您确认删除该条信息吗？」→ GET deleteStayRpt?seqId
 */

import { reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteStayRptApi,
  pageStayRptApi,
  saveStayRptApi,
  updateStayRptApi,
  type StayRptItem,
  type StayRptPageParams,
  type StayRptSavePayload
} from '@/api/stat'

/** 旧 paramData 固定页大小（旧④:138） */
export const STAY_RPT_PAGE_SIZE = 10

/** 筛选项（旧④:5-19：类型为字符串 '1'/'0'，与表单内数字值不同） */
export interface StayRptFilterFields {
  stayPerson: string
  inOutStay: string
}

/** 表格行（旧④:270-282 fields + 前端装饰列） */
export interface StayRptRow extends StayRptItem {
  ordNum: number
  inOutStayName: string
}

/** 弹窗表单状态（旧④:144-223 formData 的展平形态，companyState 默认 1） */
export interface StayRptFormState {
  seqId: string | number
  staffName: string
  deptName: string
  /** 入退宿：1 入宿 / 0 退宿（数字值，必填「合同类型不能为空」） */
  inOutStay: number | string
  /** 性别：1 男 / 0 女（数字值，必填「性别不能为空」；0 不算空） */
  sex: number | string
  /** 入退宿日期（控件原值：'' / 'yyyy-MM-dd' / 行回填的时间戳；提交转毫秒） */
  stayDate: string | number
  stayNumber: string
  stayPerson: string
  goodsName: string
  phone: string
  state: string | number
  /** 是否长期入住：1 是 / 0 否 */
  isContinue: number | string
  /** 总公司分公司区别 1 总公司 / 0 分公司（旧④:200 注释，默认 1） */
  companyState: number | string
  orgId: string | number
  stFileId: string | number
  remark: string
}

/** 表单默认值（旧④:144-223 formData 各字段 value） */
export function createDefaultStayRptForm(): StayRptFormState {
  return {
    seqId: '',
    staffName: '',
    deptName: '',
    inOutStay: '',
    sex: '',
    stayDate: '',
    stayNumber: '',
    stayPerson: '',
    goodsName: '',
    phone: '',
    state: '',
    isContinue: '',
    companyState: 1,
    orgId: '',
    stFileId: '',
    remark: ''
  }
}

/** 分页查询体（旧④:432-434：staffContractParam 整体含 remark:''） */
export function buildStayRptQuery(
  filter: StayRptFilterFields,
  pageNo: number,
  pageSize: number
): StayRptPageParams {
  return {
    pageNo,
    pageSize,
    stayPerson: filter.stayPerson,
    inOutStay: filter.inOutStay,
    remark: ''
  }
}

/** 列表装饰（旧④:436-446：ordNum 前端序号 + inOutStay 严格 switch 文案） */
export function decorateStayRptRows(list: StayRptItem[] | null | undefined): StayRptRow[] {
  // 空串 data 归一（DEFECT-01）：非数组一律按空列表，杜绝 `"".map` TypeError
  const rows = Array.isArray(list) ? list : []
  return rows.map((item, index) => ({
    ...item,
    ordNum: index + 1,
    inOutStayName: item.inOutStay === 1 ? '入宿' : item.inOutStay === 0 ? '退宿' : ''
  }))
}

/** 旧 validator.js isEmpty（:476-478）：0 不算空（sex=0 女 / inOutStay=0 退宿可过必填） */
export function isStayRptValueEmpty(value: number | string | null | undefined): boolean {
  return value !== 0 && (value === '' || value === null || value === undefined)
}

export type StayRptValidation = { valid: true } | { valid: false; message: string }

/**
 * 表单校验（旧④:366-375 validateForm + formData 键序）：
 * 仅 inOutStay（「合同类型不能为空」）与 sex（「性别不能为空」）有 required 规则，
 * 且 inOutStay 先于 sex 判定（Object.values 插入序，validator.js:486-488）
 */
export function validateStayRptForm(form: StayRptFormState): StayRptValidation {
  if (isStayRptValueEmpty(form.inOutStay)) {
    return { valid: false, message: '合同类型不能为空' }
  }
  if (isStayRptValueEmpty(form.sex)) {
    return { valid: false, message: '性别不能为空' }
  }
  return { valid: true }
}

/**
 * stayDate → 毫秒时间戳（旧 util.formatTimeStamp，utils/util.js:172-175）：
 * 空值回 ''；'yyyy-MM-dd' 字符串按本地时区取毫秒；时间戳数字原样
 */
export function toStayDateTimestamp(value: string | number | null | undefined): number | '' {
  if (value === '' || value === null || value === undefined) return ''
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? '' : time
}

/** 提交体（旧④:377-382：展平各字段 value 后仅改写 stayDate） */
export function buildStayRptSavePayload(form: StayRptFormState): StayRptSavePayload {
  return { ...form, stayDate: toStayDateTimestamp(form.stayDate) }
}

/**
 * 行点击灌表单（旧④:452-462 rowClicked：仅回填表单已声明的同名字段，不开弹窗）
 *
 * 改为显式强类型字段复制（原暴力索引签名强转已清零）：
 * 先以 createDefaultStayRptForm() 全量重置（防连续切行残留前一行可选字段值，
 * 如第一行 remark='A'、第二行 remark 缺省 → 归默认空值而非残留 'A'），
 * 再逐字段从 `StayRptItem` 复制到 `StayRptFormState`，仅覆盖表单与后端 Dto 同名共有的字段
 * （seqId/stayPerson/deptName/sex/stayNumber/goodsName/inOutStay/isContinue/phone/
 * stayDate/remark/staffName）；`state/companyState/orgId/stFileId` 后端 Dto 不含，
 * 保持表单默认值（companyState 默认 1，与旧 `key in target` 过滤语义一致）。
 */
export function applyStayRowToForm(row: StayRptItem, form: StayRptFormState): StayRptFormState {
  // 全量初始化：先恢复全部字段默认值，杜绝上一行残留（尤其可选字段/seqId）
  Object.assign(form, createDefaultStayRptForm())
  if (row.seqId !== undefined) form.seqId = row.seqId
  if (row.staffName !== undefined) form.staffName = row.staffName
  if (row.deptName !== undefined) form.deptName = row.deptName
  if (row.sex !== undefined) form.sex = row.sex
  if (row.stayPerson !== undefined) form.stayPerson = row.stayPerson
  if (row.stayNumber !== undefined) form.stayNumber = row.stayNumber
  if (row.goodsName !== undefined) form.goodsName = row.goodsName
  if (row.inOutStay !== undefined) form.inOutStay = row.inOutStay
  if (row.isContinue !== undefined) form.isContinue = row.isContinue
  if (row.phone !== undefined) form.phone = row.phone
  if (row.stayDate !== undefined) form.stayDate = row.stayDate
  if (row.remark !== undefined) form.remark = row.remark
  return form
}

/**
 * 入退宿台账状态容器（查询/新增/修改/删除四链路）
 */
export function useAdministrativeStay() {
  const filter = reactive<StayRptFilterFields>({ stayPerson: '', inOutStay: '' })
  const pageNo = ref(1)
  const pageSize = ref(STAY_RPT_PAGE_SIZE)
  const loading = ref(false)
  const saving = ref(false)

  const rows = ref<StayRptRow[]>([])
  const total = ref(0)
  const pages = ref(0)

  const form = reactive<StayRptFormState>(createDefaultStayRptForm())
  const showModal = ref(false)
  /** 弹窗标题：新增「新增员工合同信息」/ 修改「修改员工合同信息」（旧④:354,358,403） */
  const title = ref('')

  /** 分页列表（旧④:432-450 getDetail） */
  async function getDetail() {
    loading.value = true
    try {
      const res = await pageStayRptApi(buildStayRptQuery(filter, pageNo.value, pageSize.value))
      // 空串/异常 data 归一（DEFECT-01）：非数组按空列表，杜绝 `"".map` TypeError
      rows.value = decorateStayRptRows(Array.isArray(res?.list) ? res.list : [])
      total.value = res?.total ?? 0
      pages.value = res?.pages ?? 0
    } catch {
      // DEFECT-06（T-0057）：查询失败落安全空列表并收 loading，不泄漏未捕获拒绝
      // （void getDetail() 会变成 pageerror）；提示由 HTTP 拦截器统一弹出
      rows.value = []
      total.value = 0
      pages.value = 0
    } finally {
      loading.value = false
    }
  }

  /** 查询（旧④:410-414 onSearch：回第 1 页） */
  function onSearch() {
    pageNo.value = 1
    void getDetail()
  }

  /** 重置（旧④:420-424 onReset：恢复 paramData 默认后重查） */
  function onReset() {
    filter.stayPerson = ''
    filter.inOutStay = ''
    pageNo.value = 1
    void getDetail()
  }

  /** 翻页（旧④:415-419 getCurPage / :426-430 goToCurrPage） */
  function changePage(next: { pageNo: number; pageSize: number }) {
    pageNo.value = next.pageNo
    pageSize.value = next.pageSize
    void getDetail()
  }

  /**
   * 添加（旧④:352-355 addStaffComtract：开空表单弹窗）
   * 打开前先全量重置表单：防用户先点表行（rowClicked 灌入 seqId 但不开窗）再点「添加」时，
   * 新增弹窗残留前一行 seqId，致 onOk() 的 `if (payload.seqId)` 静默走 update 覆盖旧记录。
   */
  function addStaffComtract() {
    Object.assign(form, createDefaultStayRptForm())
    title.value = '新增员工合同信息'
    showModal.value = true
  }

  /**
   * 编辑（旧④:402-405 updateCarMessage：仅改标题开弹窗，不按 seqId 拉取回填——
   * 依赖此前行点击已灌入表单；未点行直接编辑时 seqId 为空误走新增，g1·G-12 保真）
   */
  function updateCarMessage() {
    title.value = '修改员工合同信息'
    showModal.value = true
  }

  /** 行点击（旧④:452-462：灌表单，不开弹窗） */
  function rowClicked(row: StayRptRow) {
    applyStayRowToForm(row, form)
  }

  /** 弹窗关闭重置表单（旧④:302-314 watch showModal） */
  watch(showModal, (open) => {
    if (!open) Object.assign(form, createDefaultStayRptForm())
  })

  /**
   * 保存（旧④:366-401 onOk：校验失败 toast（时长 errMsg.length>12?6000:3000）→
   * seqId 分流 update/save → 成功关弹窗刷新并 toast 1500ms）
   * @returns 是否成功（失败时弹窗保持打开）
   */
  async function onOk(): Promise<boolean> {
    const valid = validateStayRptForm(form)
    if (!valid.valid) {
      ElMessage.warning({
        message: valid.message,
        duration: valid.message.length > 12 ? 6000 : 3000
      })
      return false
    }
    const payload = buildStayRptSavePayload(form)
    saving.value = true
    try {
      if (payload.seqId) {
        await updateStayRptApi(payload)
        ElMessage.success({ message: '修改员工合同信息成功！', duration: 1500 })
      } else {
        await saveStayRptApi(payload)
        ElMessage.success({ message: '添加员工信息成功！', duration: 1500 })
      }
      showModal.value = false
      await getDetail()
      return true
    } catch {
      // DEFECT-06（T-0057）：保存失败不泄漏为未捕获拒绝（@ok 处理器忽略返回值），
      // 弹窗保持打开供修改；提示由 HTTP 拦截器统一弹出
      return false
    } finally {
      saving.value = false
    }
  }

  /** 删除（旧④:463-472 onDelete：confirm 通过后 GET deleteStayRpt?seqId → toast 刷新） */
  async function onDelete(seqId: number | string) {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', { type: 'warning' })
    await deleteStayRptApi(seqId)
    ElMessage.success({ message: '删除成功！', duration: 1500 })
    await getDetail()
  }

  return {
    filter,
    pageNo,
    pageSize,
    loading,
    saving,
    rows,
    total,
    pages,
    form,
    showModal,
    title,
    getDetail,
    onSearch,
    onReset,
    changePage,
    addStaffComtract,
    updateCarMessage,
    rowClicked,
    onOk,
    onDelete
  }
}
