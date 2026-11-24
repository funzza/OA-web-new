/**
 * 证照办理与证照管理模块核心纯函数（任务卡 T-0028）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - 类别树组装：licenceManage/Search.vue:392-409、Maintain.vue:560-576、TypeSetting.vue:74-103、
 *   licenceMan_edit/LicenceManEdit.vue:294-308
 * - 录入校验与组装：licenceMan_edit/LicenceManEdit.vue:494-518,605-651、Maintain.vue:904-937,939-963
 * - 身份证校验：src/common/js/utils/util.js:640-701（idCardVerification）
 * - 日期/时间戳：src/common/js/utils/util.js:143-175（formatTime/formatTimeStamp）、Maintain.vue:1328-1349
 * - 持有人变更：Maintain.vue:1208-1282、Search.vue:700-717
 * 费用（expense/account/bill）与归还预警（backwarnset）纯函数按 D18 门禁拆至
 * licenceCostPure.ts 与 licenceWarnPure.ts
 */

import type {
  LicenceAttachFileInfo,
  LicenceCateNode,
  LicenceEditLicenceV2Payload,
  LicenceHolderInfo,
  LicenceInfoItem,
  LicencePageQueryParams,
  LicenceUpdateHolderParams
} from '@/api/licence'
import type {
  LicenceEditLicenceModel,
  LicenceHolderSummaryModel,
  LicenceInputFormModel,
  LicencePageQueryModel
} from '../types'

/* ------------------------------------------------------------------ */
/* 一、证照类别树                                                       */
/* ------------------------------------------------------------------ */

/** el-tree 节点（title 供树组件展示，children 承载下级） */
export interface LicenceTreeNode {
  cateId?: number | string
  cateName?: string
  title: string
  upCateId?: number | string
  licenceType?: number | string
  isLeaf?: number | string
  isFree?: number | string
  price?: number | string
  expanded?: boolean
  children: LicenceTreeNode[]
}

/**
 * 将证照类别树（subCates 结构）组装为 el-tree 节点
 * 对照旧 formtTreeData（Search.vue:392-409 / Maintain.vue:560-576 / LicenceManEdit.vue:294-308）：
 * title 取 cateName，children 取 subCates；旧版全部节点 checked/selected/expanded 置 false
 */
export function formatCateTreeNodes(list?: LicenceCateNode[] | null): LicenceTreeNode[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    cateId: item.cateId,
    cateName: item.cateName,
    title: item.cateName ?? '',
    upCateId: item.upCateId,
    licenceType: item.licenceType,
    isLeaf: item.isLeaf,
    isFree: item.isFree,
    price: item.price,
    children: formatCateTreeNodes(item.subCates)
  }))
}

/**
 * 类别设置树节点展示名（旧 TypeSetting.vue:74-103 formtTreeData）：
 * 个人证照叶子节点按 isFree 追加 (金额) / (不计费) / (未设置金额)
 */
export function buildCateTreeLabel(node: LicenceCateNode): string {
  const cateName = node.cateName ?? ''
  if (Number(node.licenceType) === 2 && Number(node.isLeaf) === 1) {
    if (
      Number(node.isFree) === 0 &&
      node.isFree !== '' &&
      node.isFree !== undefined &&
      node.isFree !== null
    ) {
      return `${cateName}(${node.price})`
    }
    if (Number(node.isFree) === 1) {
      return `${cateName}(不计费)`
    }
    return `${cateName}(未设置金额)`
  }
  return cateName
}

/** 类别设置树组装（标题带计费信息，其余同 formatCateTreeNodes） */
export function formatTypeSettingTreeNodes(list?: LicenceCateNode[] | null): LicenceTreeNode[] {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    cateId: item.cateId,
    cateName: item.cateName,
    title: buildCateTreeLabel(item),
    upCateId: item.upCateId,
    licenceType: item.licenceType,
    isLeaf: item.isLeaf,
    isFree: item.isFree,
    price: item.price,
    children: formatTypeSettingTreeNodes(item.subCates)
  }))
}

/** 按关键字过滤类别树（保留命中节点的所有祖先，替代旧 v-tree 的 searchNodes） */
export function filterCateTreeByKeyword(
  nodes: LicenceTreeNode[],
  keyword: string
): LicenceTreeNode[] {
  const word = (keyword || '').trim()
  if (!word) return nodes
  const matched: LicenceTreeNode[] = []
  for (const node of nodes) {
    const children = filterCateTreeByKeyword(node.children, word)
    if (node.title.includes(word) || children.length > 0) {
      matched.push({ ...node, children })
    }
  }
  return matched
}

/** 全部展开/折叠（旧 TypeSetting.vue:312-326 onCollapsed） */
export function setCateTreeExpanded(
  nodes: LicenceTreeNode[],
  expanded: boolean
): LicenceTreeNode[] {
  return nodes.map((node) => {
    const next: LicenceTreeNode = { ...node, expanded }
    if (node.children.length > 0) {
      next.children = setCateTreeExpanded(node.children, expanded)
    }
    return next
  })
}

/* ------------------------------------------------------------------ */
/* 二、身份证与日期                                                     */
/* ------------------------------------------------------------------ */

/** 身份证正则（旧 validator.js:42 idCard 规则，供录入弹窗 is_idCard 使用） */
const ID_CARD_REGEX = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/

/** 身份证号格式校验（旧 validator.js:73 is_idCard） */
export function isIdCardFormatValid(idCard: string): boolean {
  return ID_CARD_REGEX.test(idCard)
}

/**
 * 身份证校验位核验（旧 util.js:640-701 idCardVerification 原样移植）
 * 旧 Maintain.vue:920,943 在录入/修改个人证照前调用
 */
export function isIdCardChecksumValid(idCardStr: string): boolean {
  const idCardCharArr = String(idCardStr).split('')
  if (idCardCharArr.length !== 18) return false
  const idCardNumArr: number[] = []
  for (let i = 0; i < 17; i++) {
    if (!(Number(idCardCharArr[i]) >= 0)) return false
    idCardNumArr[i] = Number(idCardCharArr[i])
  }
  const checkCode = idCardCharArr[17]
  const checkSum =
    idCardNumArr[0] * 7 +
    idCardNumArr[1] * 9 +
    idCardNumArr[2] * 10 +
    idCardNumArr[3] * 5 +
    idCardNumArr[4] * 8 +
    idCardNumArr[5] * 4 +
    idCardNumArr[6] * 2 +
    Number(idCardNumArr[7]) +
    idCardNumArr[8] * 6 +
    idCardNumArr[9] * 3 +
    idCardNumArr[10] * 7 +
    idCardNumArr[11] * 9 +
    idCardNumArr[12] * 10 +
    idCardNumArr[13] * 5 +
    idCardNumArr[14] * 8 +
    idCardNumArr[15] * 4 +
    idCardNumArr[16] * 2
  const checkMod = checkSum % 11
  switch (checkMod) {
    case 0:
      return checkCode === '1'
    case 1:
      return checkCode === '0'
    case 2:
      return checkCode === 'x' || checkCode === 'X'
    case 3:
      return checkCode === '9'
    case 4:
      return checkCode === '8'
    case 5:
      return checkCode === '7'
    case 6:
      return checkCode === '6'
    case 7:
      return checkCode === '5'
    case 8:
      return checkCode === '4'
    case 9:
      return checkCode === '3'
    case 10:
      return checkCode === '2'
    default:
      return false
  }
}

/** 日期格式化为 yyyy-MM-dd（旧 util.js:143 formatTime + LicenceManEdit.vue:631-638） */
export function formatDateText(value: Date | string | number | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = String(date.getFullYear())
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 日期格式化为 yyyy-MM-dd HH:mm:ss（旧 Maintain.vue:1328-1349 formatDate，V2 修改接口用） */
export function formatDateTimeText(value: Date | string | number | null | undefined): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num: number) => String(num).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

/** 时间转时间戳（旧 util.js:172-175 formatTimeStamp，空值返回空串） */
export function toTimestamp(value: Date | string | number | null | undefined): number | string {
  if (!value) return ''
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? '' : timestamp
}

/* ------------------------------------------------------------------ */
/* 三、证照录入（/licencemanage/edit、/licencemanage/maintain 弹窗）     */
/* ------------------------------------------------------------------ */

/** 录入表单默认值（旧 LicenceManEdit.vue:342-446，sex 默认 '1'） */
export function createLicenceInputForm(): LicenceInputFormModel {
  return {
    licenceId: '',
    ownerName: '',
    sex: '1',
    gender: '',
    idCard: '',
    cateName: '',
    cateId: '',
    ssId: '',
    professionalName: '',
    grade: '',
    licenceNo: '',
    issuing: '',
    yearlyInspection: '',
    dayFee: '',
    remark: '',
    cateByCompany: ''
  }
}

/** 日费用校验（旧 validator.js:54,84-86 is_positive：正数或 0 通过，空值按旧松散比较同样通过） */
export function isPositiveNumber(value: number | string): boolean {
  const positiveRegex = /^([1-9]\d*(\.\d*[1-9])?)|(0\.\d*[1-9])$/
  return positiveRegex.test(String(value)) || Number(value) === 0 || value === ''
}

export interface LicenceFormCheckResult {
  valid: boolean
  message: string
}

/**
 * 录入表单校验（旧 LicenceManEdit.vue:494-518 ok computed + validateForm 语义）
 * - 个人证照（licenceType==2）：姓名、性别、身份证号（格式）必填；
 * - 公司证照（licenceType==1）：证照名称必填；
 * - 证照类别必填；日费用为有效的数字（旧 ruleTexts 逐字沿用）
 */
export function validateLicenceInputForm(
  form: LicenceInputFormModel,
  licenceType: number | string
): LicenceFormCheckResult {
  if (!form.cateName || !form.cateId) {
    return { valid: false, message: '证照类别不能为空' }
  }
  if (Number(licenceType) === 2) {
    if (!form.ownerName) {
      return { valid: false, message: '姓名不能为空' }
    }
    if (form.sex === '' || form.sex === null || form.sex === undefined) {
      return { valid: false, message: '性别不能为空' }
    }
    if (!form.idCard) {
      return { valid: false, message: '身份证号码不能为空' }
    }
    if (!isIdCardFormatValid(String(form.idCard))) {
      return { valid: false, message: '请输入正确的身份证号码' }
    }
  } else if (!form.professionalName) {
    return { valid: false, message: '证照名称不能为空' }
  }
  if (!isPositiveNumber(form.dayFee)) {
    return { valid: false, message: '日费用必须为有效的数字' }
  }
  return { valid: true, message: '' }
}

/**
 * 组装录入/修改证照的请求体（旧 LicenceManEdit.vue:626-651 onOk）
 * 日期统一 yyyy-MM-dd（formatTime），gender 由 sex 转中文，附件挂 fileInfos，checked 恒 false
 */
export function buildLicenceInputPayload(
  form: LicenceInputFormModel,
  attachs: LicenceAttachFileInfo[]
): LicenceInfoItem {
  return {
    licenceId: form.licenceId,
    ownerName: form.ownerName,
    sex: form.sex,
    gender: form.sex == 1 || form.sex == '1' ? '男' : '女',
    idCard: form.idCard,
    cateName: form.cateName,
    cateId: form.cateId,
    ssId: form.ssId,
    professionalName: form.professionalName,
    grade: form.grade,
    licenceNo: form.licenceNo,
    issuing: formatDateText(form.issuing),
    yearlyInspection: formatDateText(form.yearlyInspection),
    dayFee: form.dayFee,
    remark: form.remark,
    cateByCompany: form.cateByCompany,
    fileInfos: [...attachs],
    checked: false
  }
}

/**
 * 编辑态回填（旧 LicenceManEdit.vue:469-492 editorModal get：editForm 值覆盖 + 日期格式化）
 * 修复 P1-1：后端 LicenceInfo.sex 为 Integer (0/1)，归一化为字符串 '0'/'1' 以严格匹配 SEX_OPTIONS
 */
export function fillLicenceInputForm(editForm: LicenceInfoItem): LicenceInputFormModel {
  const base = createLicenceInputForm()
  return {
    licenceId: editForm.licenceId ?? base.licenceId,
    ownerName: editForm.ownerName ?? base.ownerName,
    sex:
      editForm.sex !== undefined && editForm.sex !== null && editForm.sex !== ''
        ? String(editForm.sex)
        : base.sex,
    gender: editForm.gender ?? base.gender,
    idCard: editForm.idCard ?? base.idCard,
    cateName: editForm.cateName ?? base.cateName,
    cateId: editForm.cateId ?? base.cateId,
    ssId: editForm.ssId ?? base.ssId,
    professionalName: editForm.professionalName ?? base.professionalName,
    grade: editForm.grade ?? base.grade,
    licenceNo: editForm.licenceNo ?? base.licenceNo,
    issuing: formatDateText(editForm.issuing),
    yearlyInspection: formatDateText(editForm.yearlyInspection),
    dayFee: editForm.dayFee ?? base.dayFee,
    remark: editForm.remark ?? base.remark,
    cateByCompany: editForm.cateByCompany ?? base.cateByCompany
  }
}

/** 由表单值生成性别中文（旧 LicenceManEdit.vue:639） */
export function resolveGenderText(sex: number | string): string {
  return String(sex) === '1' ? '男' : '女'
}

/* ------------------------------------------------------------------ */
/* 四、证照查询与维护                                                   */
/* ------------------------------------------------------------------ */

/** 证照分页查询默认参数（旧 Search.vue:410-418 paramData） */
export function createLicencePageQuery(): LicencePageQueryModel {
  return {
    ownerName: '',
    idCard: '',
    keyword: '',
    cateId: 0,
    pageNo: 1,
    pageSize: 10,
    professionalName: ''
  }
}

/** 组装分页查询参数（旧 Search.vue:626 / Maintain.vue:847：请求前挂 licenceType） */
export function buildLicencePageQuery(
  query: LicencePageQueryModel,
  licenceType: number | string
): LicencePageQueryParams {
  return { ...query, licenceType }
}

/** 持有人摘要（旧 Maintain.vue:1208-1215 / Search.vue:700-707 processHolderData） */
export function buildHolderSummary(holder: LicenceHolderInfo): LicenceHolderSummaryModel {
  return {
    idCard: holder.idCard ?? '',
    ownerName: holder.ownerName ?? '',
    sex: holder.sex == 1 || holder.sex == '1' ? '男' : '女',
    companyName: holder.companyName ?? '',
    licenceNum: Array.isArray(holder.list) ? holder.list.length : 0
  }
}

/** 持证人编辑性别回传（旧 Maintain.vue:1252-1257：中文转 1/0，数字原样；显式防御空串 ""） */
export function resolveSexValue(sex: number | string): number {
  if (typeof sex === 'number') return sex
  const trimmed = sex.trim()
  if (trimmed === '' || Number.isNaN(Number(trimmed))) return trimmed === '男' ? 1 : 0
  return Number(trimmed)
}

/** 组装变更持有人请求体（旧 Maintain.vue:1245-1271 editHolderOk） */
export function buildUpdateHolderPayload(params: {
  licenceList: LicenceInfoItem[]
  holderInfo: LicenceHolderSummaryModel
  companyId: number | string
}): LicenceUpdateHolderParams {
  return {
    licenceIdList: params.licenceList.map((item) => item.licenceId ?? ''),
    ownerName: params.holderInfo.ownerName,
    sex: resolveSexValue(params.holderInfo.sex),
    idCard: params.holderInfo.idCard,
    companyId: params.companyId
  }
}

/**
 * V2 编辑弹窗默认值（旧 Maintain.vue:585-593 curEditLicence）
 * 修复 P0-1：无参时显式携带 licenceId: undefined，防止 Object.assign 重置 reactive 表单时残留上次编辑的 licenceId
 */
export function createLicenceEditLicence(row?: LicenceInfoItem | null): LicenceEditLicenceModel {
  if (!row) {
    return {
      licenceId: undefined,
      licenceNo: '',
      cateId: '',
      cateName: '',
      professionalName: '',
      issuing: '',
      yearlyInspection: '',
      remark: ''
    }
  }
  return {
    licenceId: row.licenceId,
    licenceNo: row.licenceNo ?? '',
    cateId: row.cateId ?? '',
    cateName: row.cateName ?? '',
    professionalName: row.professionalName ?? '',
    issuing: row.issuing ? formatDateTimeText(row.issuing) : '',
    yearlyInspection: row.yearlyInspection ? formatDateTimeText(row.yearlyInspection) : '',
    remark: row.remark ?? ''
  }
}

/** V2 编辑弹窗校验（旧 Maintain.vue:1361-1368：必须选择证照类别） */
export function validateLicenceEditLicence(model: LicenceEditLicenceModel): LicenceFormCheckResult {
  if (model.cateId === '' || model.cateId === null || model.cateId === undefined) {
    return { valid: false, message: '请选择证件分类' }
  }
  return { valid: true, message: '' }
}

/** V2 保存前日期格式化（旧 Maintain.vue:1354-1355 editLicenceOk） */
export function buildLicenceEditLicencePayload(
  model: LicenceEditLicenceModel
): LicenceEditLicenceV2Payload {
  const payload: LicenceEditLicenceV2Payload = {
    licenceNo: model.licenceNo,
    cateId: model.cateId,
    cateName: model.cateName,
    professionalName: model.professionalName,
    issuing: formatDateTimeText(model.issuing),
    yearlyInspection: formatDateTimeText(model.yearlyInspection),
    remark: model.remark
  }
  if (model.licenceId !== undefined && model.licenceId !== null && model.licenceId !== '') {
    payload.licenceId = model.licenceId
  }
  return payload
}
