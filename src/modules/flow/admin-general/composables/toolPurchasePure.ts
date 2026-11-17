/**
 * 行政物资采购类流程表单纯函数（办公用品领取 + 采购申请，任务卡 T-0050）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - OfficeToolApply.vue:408-458,463-469,519-537,539-598（详情合并、明细选择合并、删除、载荷、提交校验）
 * - PurchaseApply.vue:483-539,562-567,661-678,680-693（详情合并、明细增改删、载荷、提交校验）
 * - validator.js:88-100,474-476（required / max_length / is_positive / isEmpty 规则语义）
 * 说明：本文件为分片 B 自有纯函数，导出供单测直接覆盖；
 * 日期/标题/汇总等共享语义复用 utils/adminGeneralPure（主 Agent 冻结实现，只读）。
 */

import type { UploadedFileItem } from '@/api/file'
import type {
  OfficeToolGoodsItem,
  OfficeToolSaveSubmitPayload,
  PurchaseItem,
  PurchaseSaveSubmitPayload
} from '@/api/flow/admin-general'
import type { OfficeToolFormModel, PurchaseFormModel } from '../types'
import {
  buildPurchaseWfTitle,
  formatDateStr,
  isPositiveValue,
  sumAmountFixed2
} from '../utils/adminGeneralPure'

/* ------------------------------------------------------------------ */
/* 一、办公用品领取（旧 OfficeToolApply.vue）                            */
/* ------------------------------------------------------------------ */

/**
 * 明细选择弹窗确定时初始化行（旧 onModRowClick :433-439）
 * 旧实现在行点击事件中对 selectLists 全部项写 neckNum=0、note=''；
 * 新实现收敛到确定时刻统一初始化，行数据结果逐字一致。
 */
export function initSelectedGoodsRows(list: OfficeToolGoodsItem[]): OfficeToolGoodsItem[] {
  for (const item of list) {
    item.neckNum = 0
    item.note = ''
  }
  return list
}

/**
 * 明细选择弹窗确定合并逻辑（旧 onEditOk :441-458，逐条复刻）
 * 分支① 选中条数 > 现有条数：逐条按 goodsId 去重 push（已存在跳过）；
 * 分支② 否则：现有明细整体替换为选中明细（旧行为原样保留）。
 */
export function mergeSelectedGoodsList(
  saveGoodsList: OfficeToolGoodsItem[],
  selectGoodsList: OfficeToolGoodsItem[]
): OfficeToolGoodsItem[] {
  if (selectGoodsList.length > saveGoodsList.length) {
    for (const item of selectGoodsList) {
      if (saveGoodsList.length) {
        const exist = saveGoodsList.find((it) => item.goodsId == it.goodsId)
        if (exist === undefined) {
          saveGoodsList.push(item)
        }
      } else {
        saveGoodsList.push(item)
      }
    }
    return saveGoodsList
  }
  return selectGoodsList
}

/**
 * 领用数量校验（旧 checkGoodsList :580-598）
 * 每行 Number(neckNum) 需 > 0 且 <= Number(allNum)，任一不满足即不通过
 */
export function checkGoodsList(saveGoodsList: ReadonlyArray<OfficeToolGoodsItem>): boolean {
  for (const item of saveGoodsList) {
    const neckNum = Number(item.neckNum)
    if (neckNum <= 0 || neckNum > Number(item.allNum)) {
      return false
    }
  }
  return true
}

/**
 * 组装办公用品领取保存/提交载荷（旧 initformInfo :519-537）
 * 平铺模型全部键（删除 applyDate）+ 内嵌 wfBaseMsg + lists；
 * 注意：旧 wfBaseMsg 仅 { wfId, wfTitle, importance, nextStaffId }，不含 wfInstId，
 * 与其它表单不同，按接口契约零改动原样保留。
 */
export function buildOfficeToolPayload(
  form: OfficeToolFormModel,
  lists: OfficeToolGoodsItem[],
  nextStaffId?: number | string | null
): OfficeToolSaveSubmitPayload {
  const finalNextStaffId = nextStaffId ?? form.nextStaffId ?? null
  return {
    nextStaffId: finalNextStaffId,
    wfInstId: form.wfInstId,
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    importance: form.importance,
    applyMan: form.applyMan,
    applyManName: form.applyManName,
    orgName: form.orgName,
    wfBaseMsg: {
      wfId: form.wfId ?? undefined,
      wfTitle: form.wfTitle,
      importance: form.importance,
      nextStaffId: finalNextStaffId
    },
    lists
  }
}

/* ------------------------------------------------------------------ */
/* 二、采购申请（旧 PurchaseApply.vue）                                  */
/* ------------------------------------------------------------------ */

/** 采购明细弹窗表单（旧 addForm :329-357） */
export interface PurchaseItemAddForm {
  purchaseName: string
  price: string
  num: string | number | null
  account: string | number | null
}

/** 空值判定（对齐旧 validator.js:474-476 isEmpty，0 与非空串均非空） */
function isBlankValue(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

/**
 * 采购明细弹窗校验（旧 onEditOk :507-517 + validator.js 规则链复刻）
 * 规则与旧 ruleTexts 逐字对应，按字段顺序 × 规则顺序返回首个错误文案，全部通过返回 null：
 * - purchaseName：required → '物品名称不能为空'；max_length(30) → '名称超出范围'
 * - price：max_length(30) → '规格文字超出范围'（选填）
 * - num：required → '数量必须为有效数字'；is_positive → '数量必须为有效数字'
 * - account：required → '金额必须为有效数字'；is_positive → '金额必须为有效数字'
 */
export function validatePurchaseItemAddForm(addForm: PurchaseItemAddForm): string | null {
  const name = addForm.purchaseName
  if (isBlankValue(name)) return '物品名称不能为空'
  if (String(name).length > 30) return '名称超出范围'

  const price = addForm.price
  if (!isBlankValue(price) && String(price).length > 30) return '规格文字超出范围'

  const num = addForm.num
  if (isBlankValue(num)) return '数量必须为有效数字'
  if (!isPositiveValue(num)) return '数量必须为有效数字'

  const account = addForm.account
  if (isBlankValue(account)) return '金额必须为有效数字'
  if (!isPositiveValue(account)) return '金额必须为有效数字'

  return null
}

/** 采购金额汇总（旧 computed totalMoney :396-403，逐行 Number(account) 累加后 toFixed(2)） */
export function calcPurchaseTotalMoney(osList: ReadonlyArray<PurchaseItem>): string {
  return sumAmountFixed2(osList, 'account')
}

/** 是否与项目关联回显（旧 getDetail :499，isProject==1 ? '是' : '否'） */
export function resolveIsProjectName(isProject: unknown): string {
  return String(isProject) === '1' ? '是' : '否'
}

/** 采购申请流程标题（旧 computed ok() :377-386 生成式，共享 buildPurchaseWfTitle 再导出） */
export function buildPurchaseTitle(params: {
  userName: string
  isProject: unknown
  projectName: string
  reason: string
}): string {
  return buildPurchaseWfTitle(params)
}

/**
 * 组装采购申请保存/提交载荷（旧 initformInfo :661-678）
 * 平铺模型全部键（删除 applyDate，含 attachs）+ 内嵌 wfBaseMsg + osList；
 * 注意：旧 wfBaseMsg 仅 { wfId, wfTitle, nextStaffId }，按接口契约零改动原样保留。
 */
export function buildPurchasePayload(
  form: PurchaseFormModel,
  osList: PurchaseItem[],
  nextStaffId?: number | string | null
): PurchaseSaveSubmitPayload {
  const finalNextStaffId = nextStaffId ?? form.nextStaffId ?? null
  return {
    nextStaffId: finalNextStaffId,
    projectId: form.projectId,
    wfInstId: form.wfInstId,
    attachs: form.attachs as UploadedFileItem[],
    wfId: form.wfId,
    wfTitle: form.wfTitle,
    isProject: form.isProject,
    isProjectName: form.isProjectName,
    projectName: form.projectName,
    reason: form.reason,
    applyMan: form.applyMan,
    applyManName: form.applyManName,
    orgName: form.orgName,
    totalMoney: form.totalMoney,
    wfBaseMsg: {
      wfId: form.wfId ?? undefined,
      wfTitle: form.wfTitle,
      nextStaffId: finalNextStaffId
    },
    osList
  }
}

/* ------------------------------------------------------------------ */
/* 三、详情合并守卫（旧 getDetail 平铺键合并复刻）                        */
/* ------------------------------------------------------------------ */

/**
 * 详情数据合并入表单（旧 OfficeToolApply.vue:417-426 / PurchaseApply.vue:489-498）
 * 先合 wfBaseMsg 平铺键、再合 res.data 平铺键（后者覆盖前者），
 * 仅写入表单已声明的键（hasOwnProperty 守卫），未知键忽略。
 */
export function mergeDetailIntoForm<T extends object>(form: T, data: object): void {
  const wfBaseMsg =
    'wfBaseMsg' in data && data.wfBaseMsg && typeof data.wfBaseMsg === 'object'
      ? data.wfBaseMsg
      : {}
  const merged = { ...wfBaseMsg, ...data }
  for (const key of Object.keys(merged) as Array<keyof T & keyof typeof merged>) {
    if (Object.prototype.hasOwnProperty.call(form, key)) {
      form[key] = merged[key] as T[keyof T & keyof typeof merged]
    }
  }
}

/** 创建办公用品领取初始表单模型 */
export function createInitialOfficeToolForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): OfficeToolFormModel {
  return {
    nextStaffId: null,
    wfInstId,
    wfId,
    wfTitle: '',
    importance: '1',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: ''
  }
}

/** 创建采购申请初始表单模型 */
export function createInitialPurchaseForm(
  wfInstId: number | string | null = null,
  wfId: number | string | null = null
): PurchaseFormModel {
  return {
    nextStaffId: null,
    projectId: '',
    wfInstId,
    attachs: [],
    wfId,
    wfTitle: '',
    isProject: '0',
    isProjectName: '',
    projectName: '',
    reason: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    orgName: '',
    totalMoney: 0
  }
}

/** 详情合并后申请日期格式化（旧 getDetail 末尾 util.format(applyDate, 'yyyy-MM-dd')） */
export function resolveDetailApplyDate(applyDate: unknown): string {
  return formatDateStr(applyDate)
}
