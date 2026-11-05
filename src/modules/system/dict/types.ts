/**
 * 系统字典 / 自定义字典模块类型与默认值（T-0014）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/system/dict/sm/key/DictKeyEdit.vue:38-72（KEY 表单默认值）
 * - src/views/system/dict/user/key/DictKeyEdit.vue:38-72（自定义 KEY sort 默认 9）
 * - src/views/system/dict/sm/value/DictValEdit.vue:76-122（字典值表单默认值）
 * - src/views/system/dict/sm/key/DictKeyGrid.vue:75-80 与 sm/value/DictValGrid.vue:58-64（查询初值）
 */

/** 字典模块来源：系统字典（/system/smdict）/ 自定义字典（/system/userdict） */
export type DictModuleMode = 'sm' | 'custom'

/** 字典 KEY 表单模型（DictKeyEditDialog 使用） */
export interface DictKeyFormModel {
  keyId?: number | string
  keyName: string
  keyCode: string
  keyType?: number | string
  sort: number | string
  state: boolean | number | string
}

/** 字典值表单模型（DictValEditDialog 使用） */
export interface DictValFormModel {
  valueId?: number | string
  keyId?: number | string
  keyValue: string | number
  valueName: string
  valueDesc: string
  sort: number | string
  state: boolean | number | string
}

/** 字典 KEY 查询模型（对齐旧 paramData：keyName 空串、state 空串） */
export interface DictKeyQueryModel {
  pageNo: number
  pageSize: number
  keyName: string
  state: string
}

/** 字典值查询模型（对齐旧 paramData：valueName 空串、state 空串） */
export interface DictValQueryModel {
  pageNo: number
  pageSize: number
  valueName: string
  state: string
}

/** 新建 KEY 表单默认排序：系统字典 10、自定义字典 9（旧两 KEY 编辑弹窗 sort 初值） */
export const DICT_KEY_SORT_DEFAULT: Record<DictModuleMode, number> = { sm: 10, custom: 9 }

/** 新建字典值表单默认排序（旧 sm/value/DictValEdit.vue:112） */
export const DICT_VAL_SORT_DEFAULT = 10

/** KEY 表单默认 keyType（旧 sm/user/key/DictKeyEdit.vue:57-60 均为 1） */
export const DICT_KEY_TYPE_DEFAULT = 1

/** 未选中字典 KEY 的哨兵值（旧 SmDict.vue:39 / UserDict.vue:39 初值 -1） */
export const NO_SELECTED_KEY_ID = -1

/** 新建 KEY 查询模型 */
export function createDictKeyQuery(): DictKeyQueryModel {
  return { pageNo: 1, pageSize: 10, keyName: '', state: '' }
}

/** 新建字典值查询模型 */
export function createDictValQuery(): DictValQueryModel {
  return { pageNo: 1, pageSize: 10, valueName: '', state: '' }
}
