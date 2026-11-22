/**
 * 考核表设计器文档层纯函数（T-0037 designer 组，D13 路线 A 轻量结构化编辑器）
 *
 * 职责：模板入口映射、saveForm payload 清理、结构树模型、路径定位读写、
 * 收敛 widget 工厂与文档工厂。全部为纯函数，便于单测（视图与编排见
 * useFormDesigner.ts / components/form-editor/）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 模板清单与 templateType=1/2/3：lib/vform/VFormDesigner.umd.js:71010
 *   （loadFormTemplateByUri(ft.jsonUrl, idx+1 / idx+3)）与 71944-71966；
 *   催收小组模板 71968-71976 已注释停用，不迁移。
 * - formId 复用固定 URL：UMD:72283-72286（loadFormTemplateByFormId）。
 * - 模板请求参数统一 {staffId, toStaffId, entId, ...}：UMD:72254-72258。
 * - saveForm payload 与清理规则：UMD:74410-74435 + setting/FormDesigner.vue:109-117
 *   （templateType/formId == null || '' 删除，数值 0 为合法值不得误删）。
 * - 空结构默认 formConfig：setting/FormRender.vue:14。
 */
import type { InjectionKey, MaybeRefOrGetter } from 'vue'
import {
  DEFAULT_FORM_CONFIG,
  FIELD_SCHEMAS,
  applySchema,
  normalizeVFormDocument
} from '@/flow/dynamic-form'
import type { VFormDocument, VFormTableRow, VFormWidget } from '@/flow/dynamic-form'

/* ============================ 模板入口映射 ============================ */

/** 内置模板入口（非自营 2 + 自营 1；templateType 由 UMD 模板卡片区 idx+1/idx+3 得出） */
export interface BuiltinTemplateEntry {
  key: string
  title: string
  url: string
  templateType: number
}

export const BUILTIN_FORM_TEMPLATES: BuiltinTemplateEntry[] = [
  {
    key: 'nonOwnedGrassroots',
    title: '部门员工（除部门负责人外）',
    url: '/performance/template/getNonOwnedGrassrootsEmployeeTemplate',
    templateType: 1
  },
  {
    key: 'nonOwnedManagement',
    title: '中心/部门负责人',
    url: '/performance/template/getNonOwnedManagementEmployeeTemplate',
    templateType: 2
  },
  {
    key: 'ownedSupervisorEngineer',
    title: '主管工程师/专员',
    url: '/performance/template/getOwnedSupervisorEngineerTemplate',
    templateType: 3
  }
]

/** formId 复用固定走 getFormJsonByFormId（UMD:72283-72286） */
export const FORM_JSON_BY_FORM_ID_URL = '/performance/template/getFormJsonByFormId'

/** 设计器 query 契约（旧经 Vue.prototype 全局挂载，FormDesigner.vue:16-22） */
export interface FormDesignerQuery {
  staffId?: string
  createMan?: string
  entId?: string
  orgId?: string
  /** 仅用于保存成功后回列表页码（UMD 全文无引用，不参与接口） */
  curPage?: string
}

/** provide/inject 键：设计器 query（FormDesignerView → FormEditorShell 子组件） */
export const DESIGNER_QUERY_KEY: InjectionKey<MaybeRefOrGetter<FormDesignerQuery>> =
  Symbol('formDesignerQuery')

/** 模板加载请求（url + params，由 api 层对应函数按 url 分派） */
export interface TemplateLoadRequest {
  url: string
  params: {
    staffId?: number | string
    toStaffId?: number | string
    entId?: number | string
    templateType?: number
    formId?: number | string
  }
}

/**
 * 模板下拉条目：内置模板或同部门考核表（formId 复用）。
 * 同部门列表项显示 `#(idx+1) {stationName}-{staffName}`（UMD:71010 formList 卡片区）。
 */
export type TemplateDropdownItem =
  | { kind: 'builtin'; entry: BuiltinTemplateEntry }
  | {
      kind: 'form'
      formId: number | string
      title: string
    }

/** 构造模板加载请求：params 统一 {staffId, toStaffId: staffId, entId, ...}（UMD:72254-72258） */
export function resolveTemplateLoadRequest(
  item: TemplateDropdownItem,
  query: FormDesignerQuery
): TemplateLoadRequest {
  if (item.kind === 'builtin') {
    return {
      url: item.entry.url,
      params: {
        staffId: query.staffId,
        toStaffId: query.staffId,
        entId: query.entId,
        templateType: item.entry.templateType
      }
    }
  }
  return {
    url: FORM_JSON_BY_FORM_ID_URL,
    params: {
      staffId: query.staffId,
      toStaffId: query.staffId,
      entId: query.entId,
      formId: item.formId
    }
  }
}

/* ============================ saveForm payload 清理 ============================ */

/** 保存请求体（UMD saveFormToServer emit 载荷口径） */
export interface SaveFormPayload {
  jsonContent: string
  staffId?: number | string
  createMan?: number | string
  entId?: number | string
  /** cleanSaveFormPayload 对 null/undefined/'' 一律删键（防御形态纳入类型） */
  templateType?: number | string | null
  formId?: number | string | null
}

/**
 * 保存 payload 清理（严格对齐旧 FormDesigner.vue:109-117）：
 * templateType/formId 为 null/undefined/'' 时删除；数值 0 为合法值保留。
 * 旧注释明言「不能用 ! 判断」即为此意。
 */
export function cleanSaveFormPayload<T extends SaveFormPayload>(payload: T): T {
  const clean = { ...payload }
  if (clean.templateType == null || clean.templateType === '') {
    delete clean.templateType
  }
  if (clean.formId == null || clean.formId === '') {
    delete clean.formId
  }
  return clean
}

/** jsonContent 序列化：JSON.stringify({widgetList, formConfig}, null, '  ')（UMD:74413-74417） */
export function serializeFormJsonContent(doc: VFormDocument): string {
  return JSON.stringify(
    {
      widgetList: Array.isArray(doc.widgetList) ? doc.widgetList : [],
      formConfig: doc.formConfig ?? {}
    },
    null,
    '  '
  )
}

/* ============================ 结构树模型 ============================ */

/** 结构树节点；key 为文档内稳定路径（重归一后对象引用会换，路径不变） */
export interface StructureNode {
  key: string
  kind: 'table' | 'row' | 'cell' | 'field'
  label: string
  type?: string
  children?: StructureNode[]
}

/** 文档内路径段序列：顶层 widgetList 索引起，如 [0, 'rows', 1, 'cols', 0, 'widgetList', 2] */
export type DocPath = Array<string | number>

/** 收敛字段类型全集（与 documentSchemas.ts FIELD_SCHEMAS 键一致） */
export const FIELD_WIDGET_TYPES = [
  'static-text',
  'textarea',
  'input',
  'number',
  'radio',
  'checkbox',
  'select',
  'date'
] as const

export type FieldWidgetType = (typeof FIELD_WIDGET_TYPES)[number]

/** 字段类型中文标签（结构树显示用） */
export const FIELD_TYPE_LABELS: Record<string, string> = {
  'static-text': '静态文本',
  textarea: '多行文本',
  input: '单行文本',
  number: '数字',
  radio: '单选',
  checkbox: '多选框',
  select: '下拉选择',
  date: '日期'
}

/** 字段选项单项 */
export interface WidgetOptionItem {
  label?: string | number
  value?: string | number
}

/** 收敛字段属性变更补丁 */
export interface WidgetOptionsPatch {
  name?: string
  label?: string
  placeholder?: string
  textContent?: string
  required?: boolean
  defaultValue?: unknown
  min?: number
  max?: number
  precision?: number
  optionItems?: WidgetOptionItem[]
}

/** 静态文本展示名（textContent 截断），其余字段取 label/name */
function fieldLabel(widget: VFormWidget): string {
  const options = (widget.options ?? {}) as WidgetOptionsPatch
  const base = FIELD_TYPE_LABELS[widget.type] ?? widget.type
  if (widget.type === 'static-text') {
    const text = String(options.textContent ?? '').trim()
    return text ? `${base}：${text.slice(0, 12)}` : base
  }
  const name = String(options.name ?? '')
  return name ? `${base}：${name}` : `${base}（未命名）`
}

/**
 * 由编辑态文档构建结构树（table → rows → cells → fields）。
 * 非 table 顶层 widget 与矩阵外嵌套容器一律不展开（收敛结构边界，见核对表能力边界）。
 */
export function buildStructureTree(doc: VFormDocument | null | undefined): StructureNode[] {
  const widgetList = (Array.isArray(doc?.widgetList) ? doc.widgetList : []) as VFormWidget[]
  const nodes: StructureNode[] = []
  widgetList.forEach((table, tableIndex) => {
    if (table.type !== 'table') return
    const tableChildren: StructureNode[] = []
    const rows = (Array.isArray(table.rows) ? table.rows : []) as VFormTableRow[]
    rows.forEach((row, rowIndex) => {
      const rowChildren: StructureNode[] = []
      const cols = (Array.isArray(row.cols) ? row.cols : []) as VFormWidget[]
      cols.forEach((cell, colIndex) => {
        const cellChildren: StructureNode[] = (
          (Array.isArray(cell.widgetList) ? cell.widgetList : []) as VFormWidget[]
        ).map((field, fieldIndex) => ({
          key: pathKey([tableIndex, 'rows', rowIndex, 'cols', colIndex, 'widgetList', fieldIndex]),
          kind: 'field' as const,
          type: field.type,
          label: fieldLabel(field)
        }))
        rowChildren.push({
          key: pathKey([tableIndex, 'rows', rowIndex, 'cols', colIndex]),
          kind: 'cell',
          label: `单元格 ${colIndex + 1}`,
          children: cellChildren
        })
      })
      tableChildren.push({
        key: pathKey([tableIndex, 'rows', rowIndex]),
        kind: 'row',
        label: `行 ${rowIndex + 1}`,
        children: rowChildren
      })
    })
    nodes.push({
      key: pathKey([tableIndex]),
      kind: 'table',
      label: '考核表表格',
      children: tableChildren
    })
  })
  return nodes
}

/** 路径序列化为树节点 key（'/' 连接） */
export function pathKey(path: DocPath): string {
  return path.join('/')
}

/** key 解析回路径 */
export function parsePathKey(key: string): DocPath {
  return key.split('/').map((seg) => (/^\d+$/.test(seg) ? Number(seg) : seg))
}

/* ============================ 路径定位读写 ============================ */

/** 按路径取节点（容器键名 + 数组索引交替） */
export function getByPath(doc: VFormDocument, path: DocPath): unknown {
  let cursor: unknown = doc.widgetList
  for (const seg of path) {
    if (cursor == null) return undefined
    if (typeof seg === 'number') {
      if (!Array.isArray(cursor)) return undefined
      cursor = (cursor as unknown[])[seg]
    } else if (typeof cursor === 'object') {
      cursor = Reflect.get(cursor, seg)
    } else {
      return undefined
    }
  }
  return cursor
}

/**
 * 删除路径节点：以路径父段定位所在数组后 splice。
 * path 长度须为奇数（末端为索引）；仅支持数组元素删除。
 */
export function removeByPath(doc: VFormDocument, path: DocPath): void {
  if (path.length === 0 || typeof path[path.length - 1] !== 'number') return
  const parentPath = path.slice(0, -1)
  const index = path[path.length - 1] as number
  const parent = getByPath(doc, parentPath)
  if (Array.isArray(parent) && index >= 0 && index < parent.length) {
    parent.splice(index, 1)
  }
}

/* ============================ 收敛 widget 工厂 ============================ */

/** 新建字段 id 序列（编辑器会话内唯一；旧 UMD 同样由前端生成 id） */
let fieldIdSeq = 0

export function nextFieldId(): string {
  fieldIdSeq += 1
  return `field_${fieldIdSeq}`
}

/** 类型名转驼峰（static-text → staticText），用于默认绑定名 */
function camelType(type: string): string {
  return type.replace(/-([a-z])/g, (_m, ch: string) => ch.toUpperCase())
}

/**
 * 新建收敛字段 widget：options 按 FIELD_SCHEMAS 缺省补齐（与归一化行为一致），
 * label 默认空、required 默认 false、defaultValue 按类型给初值
 * （checkbox 为数组，其余为空串——多选框值模型为数组）。
 */
export function makeFieldWidget(type: FieldWidgetType): VFormWidget {
  const widget: VFormWidget = {
    id: nextFieldId(),
    type,
    options: { label: '', required: false }
  }
  applySchema(widget, FIELD_SCHEMAS[type])
  const options = widget.options as WidgetOptionsPatch
  options.name = `${camelType(type)}_${fieldIdSeq}`
  if (type === 'checkbox') {
    options.defaultValue = []
  } else if (type !== 'static-text') {
    options.defaultValue = ''
  }
  return widget
}

/** 新建空表格行：单单元格（归一化后补齐 id/options schema） */
export function makeTableRow(): VFormTableRow {
  return {
    cols: [{ type: 'table-cell', widgetList: [] }]
  }
}

/** 新建空文档（code=-1 无模板时的空结构：默认 formConfig + 单空行表格） */
export function makeEmptyFormDocument(): VFormDocument {
  return normalizeVFormDocument({
    formConfig: { ...DEFAULT_FORM_CONFIG },
    widgetList: [{ type: 'table', rows: [makeTableRow()] }]
  })
}

/** 更新 widget options 的收敛属性（Object.assign 语义：未编辑键原样保留） */
export function updateWidgetOptions(widget: VFormWidget, patch: WidgetOptionsPatch): void {
  if (!widget.options || typeof widget.options !== 'object') {
    widget.options = {}
  }
  Object.assign(widget.options, patch)
}

/** 选中节点描述（属性面板输入）：字段 widget 或结构节点 */
export interface Selection {
  key: string
  kind: StructureNode['kind']
  /** kind==='field' 时为字段 widget 本体（按路径即时解析，重归一后由调用方重取） */
  widget: VFormWidget | null
}
