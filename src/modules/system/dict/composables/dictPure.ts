/**
 * 系统字典 / 自定义字典纯函数（T-0014）
 * 全部为无副作用纯函数，供弹窗与视图复用，便于单测
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * - src/views/system/dict/sm/key/DictKeyEdit.vue:38-72,172-191（校验与提交）
 * - src/views/system/dict/sm/value/DictValEdit.vue:76-122,227-247
 * - src/views/system/dict/sm/SmDict.vue:100-143,180-211（主从联动与 keyId 回填）
 * - src/views/system/dict/user/value/DictValGrid.vue:285-320（批量删除取 id）
 */

import type {
  DictKeyItem,
  DictValItem,
  SaveDictKeyPayload,
  SaveDictValPayload
} from '@/api/sys/dict'
import {
  DICT_KEY_SORT_DEFAULT,
  DICT_KEY_TYPE_DEFAULT,
  DICT_VAL_SORT_DEFAULT,
  type DictKeyFormModel,
  type DictModuleMode,
  type DictValFormModel
} from '../types'

// 表单模型自 types 再导出，供弹窗/视图/单测按字典模块统一引用
export type { DictKeyFormModel, DictValFormModel } from '../types'

/** 表单校验结果 */
export interface DictFormCheckResult {
  isOk: boolean
  error: string
}

/**
 * 非空判据（兼作类型窄化）：排除 undefined / null / 空串
 * 后端 Jackson2Object 全局把 null 序列化为 ""，空串不得当作有效值参与数值/枚举运算
 */
function isProvided(value: unknown): value is string | number | boolean {
  if (value === undefined || value === null || value === '') return false
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
}

/**
 * 排序校验：空值 → 无效的数字；非有限数字或负数 → 大于等于0的数字
 * 对齐旧 validator 的 required|is_positive 与 ruleTexts "无效的数字|大于等于0的数字"
 */
function checkSort(sort: unknown): string {
  if (sort === '' || sort === null || sort === undefined) {
    return '无效的数字'
  }
  const num = Number(sort)
  if (!Number.isFinite(num) || num < 0) {
    return '大于等于0的数字'
  }
  return ''
}

/** 字典 KEY 表单校验（旧 sm/key/DictKeyEdit.vue:43-67 规则语义） */
export function validateDictKeyForm(form: DictKeyFormModel): DictFormCheckResult {
  if (!form || !String(form.keyName ?? '').trim()) {
    return { isOk: false, error: '字典名称不能为空' }
  }
  if (!String(form.keyCode ?? '').trim()) {
    return { isOk: false, error: '字典编码不能为空' }
  }
  const sortError = checkSort(form.sort)
  if (sortError) {
    return { isOk: false, error: sortError }
  }
  return { isOk: true, error: '' }
}

/** 字典值表单校验（旧 sm/value/DictValEdit.vue:85-117 规则语义） */
export function validateDictValForm(form: DictValFormModel): DictFormCheckResult {
  if (!form || String(form.keyValue ?? '').trim() === '') {
    return { isOk: false, error: '字典值不能为空' }
  }
  if (!String(form.valueName ?? '').trim()) {
    return { isOk: false, error: '字典值名称不能为空' }
  }
  const sortError = checkSort(form.sort)
  if (sortError) {
    return { isOk: false, error: sortError }
  }
  return { isOk: true, error: '' }
}

/**
 * 新建 KEY 表单默认值（mode 决定排序默认值；传入行则为编辑回填）
 * 必须显式列出全部字段（可选主键置 undefined）：弹窗重开时以
 * Object.assign(form, createDictKeyForm(...)) 全量重置，缺列字段会残留上一条记录 keyId（铁律五）；
 * 数值/枚举字段显式判空，后端 Jackson 把 null 序列化为 ""，空串不得裸转 0（铁律四）
 */
export function createDictKeyForm(
  mode: DictModuleMode,
  row?: DictKeyItem | null
): DictKeyFormModel {
  const form: DictKeyFormModel = {
    keyId: undefined,
    keyName: '',
    keyCode: '',
    keyType: DICT_KEY_TYPE_DEFAULT,
    sort: DICT_KEY_SORT_DEFAULT[mode],
    state: 1
  }
  if (row) {
    if (isProvided(row.keyId)) {
      form.keyId = row.keyId
    }
    form.keyName = row.keyName ?? ''
    form.keyCode = row.keyCode ?? ''
    if (isProvided(row.keyType)) {
      form.keyType = row.keyType
    }
    if (isProvided(row.sort)) {
      form.sort = row.sort
    }
    if (isProvided(row.state)) {
      form.state = row.state
    }
  }
  return form
}

/** 新建字典值表单默认值（state 默认 true；传入行则为编辑回填并转布尔） */
export function createDictValForm(row?: DictValItem | null): DictValFormModel {
  const form: DictValFormModel = {
    valueId: undefined,
    keyId: undefined,
    keyValue: '',
    valueName: '',
    valueDesc: '',
    sort: DICT_VAL_SORT_DEFAULT,
    state: true
  }
  if (row) {
    if (isProvided(row.valueId)) {
      form.valueId = row.valueId
    }
    if (isProvided(row.keyId)) {
      form.keyId = row.keyId
    }
    form.keyValue = row.keyValue ?? ''
    form.valueName = row.valueName ?? ''
    form.valueDesc = row.valueDesc ?? ''
    if (isProvided(row.sort)) {
      form.sort = row.sort
    }
    form.state = isProvided(row.state) ? Number(row.state) === 1 : true
  }
  return form
}

/** 构造 KEY 新增/修改请求体：sort 转数字、state 转 0/1、keyType 缺省补默认值 */
export function buildDictKeyPayload(form: DictKeyFormModel): SaveDictKeyPayload {
  const keyType =
    form.keyType === undefined || form.keyType === null || form.keyType === ''
      ? DICT_KEY_TYPE_DEFAULT
      : form.keyType
  const payload: SaveDictKeyPayload = {
    keyName: String(form.keyName ?? '').trim(),
    keyCode: String(form.keyCode ?? '').trim(),
    keyType,
    sort: Number(form.sort),
    state: form.state ? 1 : 0
  }
  if (form.keyId !== undefined && form.keyId !== null && form.keyId !== '') {
    payload.keyId = form.keyId
  }
  return payload
}

/**
 * 构造字典值新增/修改请求体
 * keyId 缺省时回填当前选中 KEY（旧 SmDict.vue:182-186 / UserDict.vue:183-187）
 */
export function buildDictValPayload(
  form: DictValFormModel,
  selectedKeyId?: number | string | null
): SaveDictValPayload {
  const keyId = form.keyId ?? selectedKeyId ?? undefined
  const payload: SaveDictValPayload = {
    keyValue: form.keyValue,
    valueName: String(form.valueName ?? '').trim(),
    valueDesc: form.valueDesc ?? '',
    sort: Number(form.sort),
    state: form.state ? 1 : 0
  }
  if (keyId !== undefined && keyId !== null && keyId !== '') {
    payload.keyId = keyId
  }
  if (form.valueId !== undefined && form.valueId !== null && form.valueId !== '') {
    payload.valueId = form.valueId
  }
  return payload
}

/** 批量删除入参：取选中行 valueId 并滤空（旧 user/value/DictValGrid.vue:288-290 经 checkBatchOption） */
export function buildDictValBatchIds(
  rows: Array<{ valueId?: number | string | null }>
): Array<number | string> {
  return rows
    .map((row) => row.valueId)
    .filter((id): id is number | string => id !== undefined && id !== null && id !== '')
}

/**
 * 是否允许加载右侧字典值（LI-069 空查防火墙）
 * 旧 sm/value/DictValGrid.vue:154-159 与 user/value/DictValGrid.vue:168-175 以
 * `if (this.keyId)` 判断，未选 KEY 时 keyId=-1 为真值，进页即发 keyId=-1 空查
 */
export function shouldLoadDictVal(keyId?: number | string | null): boolean {
  if (keyId === undefined || keyId === null || keyId === '') {
    return false
  }
  const num = Number(keyId)
  return Number.isFinite(num) && num > 0
}
