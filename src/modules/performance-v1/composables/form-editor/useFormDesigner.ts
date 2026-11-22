/**
 * 考核表设计器状态编排 composable（T-0037 designer 组）
 *
 * 加载链路（LI-048 显式三分支）、模板加载（@loadTemplate 等价）、保存
 * （onSaveForm 等价）与收敛结构编辑收口（每次结构变更后重归一，保证
 * 编辑态文档任何时刻可被 normalizeVFormDocument 解析，未编辑字段保真）。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - setting/FormDesigner.vue:34-123（restoreTemplateType / loadForm /
 *   loadFormListByOrgId / onLoadTemplate / onSaveForm）
 * - lib/vform/VFormDesigner.umd.js:72252-72290（确认框与确认后先记状态）
 * - UMD:74410-74435（保存 payload 构造）
 */
import { computed, getCurrentInstance, onUnmounted, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  getForm,
  getFormListByOrg,
  getFormJsonByFormId,
  getNonOwnedGrassrootsEmployeeTemplate,
  getNonOwnedManagementEmployeeTemplate,
  getOwnedSupervisorEngineerTemplate,
  getTemplateTypeByStaffId,
  isPerformanceMissingResult,
  saveForm
} from '@/api/performance-v1/form-builder'
import type { PerformanceFormJson } from '@/api/performance-v1/types'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import type { VFormDocument, VFormWidget } from '@/flow/dynamic-form'
import {
  BUILTIN_FORM_TEMPLATES,
  buildStructureTree,
  cleanSaveFormPayload,
  getByPath,
  makeEmptyFormDocument,
  makeFieldWidget,
  makeTableRow,
  parsePathKey,
  removeByPath,
  resolveTemplateLoadRequest,
  serializeFormJsonContent,
  updateWidgetOptions,
  type FieldWidgetType,
  type FormDesignerQuery,
  type SaveFormPayload,
  type StructureNode,
  type TemplateDropdownItem,
  type WidgetOptionsPatch
} from './designerDocument'

/** 同部门考核表列表项 */
export interface OrgFormListItem extends PerformanceFormJson {
  stationName?: string
  staffName?: string
}

/** 模板确认框文案（旧 i18n 中文原文，UMD:34877） */
const LOAD_TEMPLATE_HINT =
  '是否加载这个模板？加载后会覆盖设计器当前表单，你可以使用“撤销”功能恢复。'

/** 结构树选中 key → 节点 kind（路径长度奇数：1/3/5/7 → table/row/cell/field） */
function kindByPathLength(length: number): StructureNode['kind'] | null {
  if (length === 1) return 'table'
  if (length === 3) return 'row'
  if (length === 5) return 'cell'
  if (length === 7) return 'field'
  return null
}

/** 渲染器所需 API（VFormJsonRenderer defineExpose 子集） */
interface RendererApi {
  setFormJson(json: unknown): void
  setGlobalDisabled(flag: boolean): void
}

export function useFormDesigner(query: MaybeRefOrGetter<FormDesignerQuery>) {
  /** 4 个互不干扰的请求序号（loadForm 与 loadFormListByOrgId 并发调用，绝不可互相作废） */
  let formLoadSeq = 0
  let templateTypeSeq = 0
  let listLoadSeq = 0
  let saveSeq = 0

  /** 编辑态文档（归一形态；每次结构/属性变更后整体重归一换引用） */
  const doc = ref<VFormDocument>(makeEmptyFormDocument())
  /** 结构树选中 key（稳定路径，重归一后按 key 重新解析对象） */
  const selectedKey = ref('')
  /** templateType 状态：restoreTemplateType 回填 String、模板加载回填数值（UMD:72265-72268） */
  const templateType = ref<string | number | undefined>(undefined)
  /** formId 复用状态（与 templateType 独立、互不清空，UMD 同为双全局） */
  const formId = ref<string | number | undefined>(undefined)
  /** 同部门考核表列表（getFormListByOrg 的 data） */
  const formList = ref<OrgFormListItem[]>([])
  /** 结构树 */
  const structureTree = computed<StructureNode[]>(() => buildStructureTree(doc.value))
  /** 预览文档：每次编辑生成新引用触发渲染层 setFormJson（renderer watch 非深监听） */
  const previewDoc = computed<VFormDocument>(() => JSON.parse(JSON.stringify(doc.value)))

  /** 递增全部 4 个请求序号，作废旧员工所有未完成请求 */
  function invalidateRequests(): void {
    formLoadSeq += 1
    templateTypeSeq += 1
    listLoadSeq += 1
    saveSeq += 1
  }

  /** 全量重置设计器状态并作废在途请求 */
  function resetState(): void {
    invalidateRequests()
    doc.value = makeEmptyFormDocument()
    selectedKey.value = ''
    templateType.value = undefined
    formId.value = undefined
    formList.value = []
  }

  /** 当前选中节点：kind + 字段 widget（field 时按路径即时解析） */
  const selection = computed(() => {
    const key = selectedKey.value
    if (!key) return null
    const path = parsePathKey(key)
    const kind = kindByPathLength(path.length)
    if (!kind) return null
    const node = getByPath(doc.value, path)
    return {
      key,
      kind,
      widget: kind === 'field' && node && typeof node === 'object' ? (node as VFormWidget) : null
    }
  })

  /* ------------------------ 加载链路（LI-048 三分支） ------------------------ */

  /**
   * restoreTemplateType 等价：code !== -1 时 String(res2.data) 回填；
   * 失败仅 console.error 不打扰（旧 FormDesigner.vue:34-43）。
   */
  function restoreTemplateType(targetStaffId?: string, expectedFormSeq?: number): void {
    const seq = ++templateTypeSeq
    getTemplateTypeByStaffId({ staffId: targetStaffId ?? toValue(query).staffId })
      .then((res2) => {
        if (
          seq !== templateTypeSeq ||
          (expectedFormSeq !== undefined && expectedFormSeq !== formLoadSeq)
        ) {
          return
        }
        if (res2 != null && res2.code !== -1) {
          templateType.value = res2.data != null ? String(res2.data) : ''
        }
      })
      .catch((err: unknown) => {
        if (
          seq !== templateTypeSeq ||
          (expectedFormSeq !== undefined && expectedFormSeq !== formLoadSeq)
        ) {
          return
        }
        console.error('[FormDesigner] getTemplateTypeByStaffId 失败:', err)
      })
  }

  /** 无模板空结构（code=-1 分支：展示空结构待配置/从模板新建，不弹错误） */
  function showEmptyDocument(): void {
    doc.value = makeEmptyFormDocument()
    selectedKey.value = ''
  }

  /**
   * 装载已有考核表：getForm（skipInterceptor，裸响应）显式三分支——
   * ① {code:-1} 无模板：空结构静默（旧 FormDesigner.vue:53-56，不调 restoreTemplateType）；
   * ② 裸 formJson：归一后装载并恢复 templateType（旧 :57-62）；
   * ③ 网络错误：单独 catch 提示（旧 then/catch 双分支重复 restoreTemplateType、
   *   catch 渲染错误响应体属 LI-048 技术债，新实现消除）。
   */
  function loadForm(): void {
    const currentQuery = toValue(query)
    const seq = ++formLoadSeq
    templateTypeSeq += 1
    getForm({ staffId: currentQuery.staffId, entId: currentQuery.entId })
      .then((res) => {
        if (seq !== formLoadSeq) return
        if (isPerformanceMissingResult(res)) {
          showEmptyDocument()
          return
        }
        doc.value = normalizeVFormDocument(res)
        selectedKey.value = ''
        restoreTemplateType(currentQuery.staffId, seq)
      })
      .catch((err: unknown) => {
        if (seq !== formLoadSeq) return
        console.error('[FormDesigner] loadForm 失败:', err)
        ElMessage.error('加载考核表失败: ' + errorMessageOf(err))
      })
  }

  /** 同部门考核表列表（旧 FormDesigner.vue:82-92，失败仅 console） */
  function loadFormListByOrgId(): void {
    const currentQuery = toValue(query)
    const seq = ++listLoadSeq
    getFormListByOrg({ orgId: currentQuery.orgId })
      .then((res) => {
        if (seq !== listLoadSeq) return
        formList.value = (Array.isArray(res) ? res : []) as OrgFormListItem[]
      })
      .catch((err: unknown) => {
        if (seq !== listLoadSeq) return
        console.error('[FormDesigner] loadFormListByOrgId 失败:', err)
      })
  }

  /* ------------------------ 模板加载（@loadTemplate 等价） ------------------------ */

  /** 未知错误转文案（旧 `err.message || err`） */
  function errorMessageOf(err: unknown): string {
    if (err instanceof Error) return err.message
    if (err && typeof err === 'object' && 'message' in err) {
      return String((err as { message?: unknown }).message ?? err)
    }
    return String(err)
  }

  /** 同部门列表 → 模板下拉条目（显示 #(idx+1) {stationName}-{staffName}，UMD:71010） */
  const templateDropdownItems = computed<TemplateDropdownItem[]>(() => [
    ...BUILTIN_FORM_TEMPLATES.map((entry) => ({ kind: 'builtin' as const, entry })),
    ...formList.value.map((form, idx) => ({
      kind: 'form' as const,
      formId: form.formId as number | string,
      title: `#${idx + 1} ${String(form.stationName ?? '')}-${String(form.staffName ?? '')}`
    }))
  ])

  /**
   * 模板加载：确认框 →（确认后先记 templateType/formId 再发请求，UMD:72265-72270）
   * → POST 对应模板接口（api 层已封装裸响应 + 信封剥离）→ 归一装载 → 成功提示；
   * 失败 error 提示（旧 FormDesigner.vue:94-106）。取消不发请求不记状态。
   */
  async function loadTemplate(item: TemplateDropdownItem): Promise<void> {
    const preConfirmFormSeq = formLoadSeq
    try {
      await ElMessageBox.confirm(LOAD_TEMPLATE_HINT, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return // 用户取消（UMD:72272-72274）
    }
    if (preConfirmFormSeq !== formLoadSeq) return
    const currentQuery = toValue(query)
    const reqSeq = ++formLoadSeq
    templateTypeSeq += 1
    const request = resolveTemplateLoadRequest(item, currentQuery)
    // 确认后先记状态：带 templateType 记 templateType，否则带 formId 记 formId；互不清空
    if (request.params.templateType != null) {
      templateType.value = request.params.templateType
    } else if (request.params.formId != null) {
      formId.value = request.params.formId
    }
    try {
      const formJson = await postTemplateByUrl(request.url, request.params)
      if (reqSeq !== formLoadSeq) return
      doc.value = normalizeVFormDocument(formJson ?? {})
      selectedKey.value = ''
      ElMessage.success('模板加载成功')
    } catch (err: unknown) {
      if (reqSeq !== formLoadSeq) return
      ElMessage.error('模板加载失败: ' + errorMessageOf(err))
    }
  }

  /** 按 URL 分派模板 api 函数（URL 均来自 UMD formTemplatesConfigs/固定复用 URL） */
  function postTemplateByUrl(
    url: string,
    params: TemplateLoadRequestLike
  ): Promise<PerformanceFormJson | undefined> {
    switch (url) {
      case '/performance/template/getNonOwnedGrassrootsEmployeeTemplate':
        return getNonOwnedGrassrootsEmployeeTemplate(params)
      case '/performance/template/getNonOwnedManagementEmployeeTemplate':
        return getNonOwnedManagementEmployeeTemplate(params)
      case '/performance/template/getOwnedSupervisorEngineerTemplate':
        return getOwnedSupervisorEngineerTemplate(params)
      default:
        return getFormJsonByFormId(params)
    }
  }

  /* ------------------------ 收敛结构编辑（变更收口重归一） ------------------------ */

  /** 结构/属性变更收口：先改后整体重归一（normalize 幂等只补缺失，未编辑字段保真） */
  function applyEdit(mutate: () => void): void {
    mutate()
    doc.value = normalizeVFormDocument(doc.value)
  }

  /** 目标单元格路径：选中 field → 其所在 cell（去 'widgetList' 键段与字段索引两段）；
   * 选中 cell → 该 cell；其余 → 首个 cell */
  function targetCellPath(): string | null {
    const sel = selection.value
    if (sel && sel.kind === 'field') {
      return parsePathKey(sel.key).slice(0, -2).join('/')
    }
    if (sel && sel.kind === 'cell') return sel.key
    const first = doc.value.widgetList?.[0]
    const firstRow = (Array.isArray(first?.rows) ? first.rows : [])[0]
    const firstCell = (Array.isArray(firstRow?.cols) ? firstRow.cols : [])[0]
    return firstCell ? '0/rows/0/cols/0' : null
  }

  /** 新增字段（收敛 8 类型）到目标单元格尾部 */
  function addField(type: FieldWidgetType): void {
    const cellKey = targetCellPath()
    if (!cellKey) return
    applyEdit(() => {
      const cell = getByPath(doc.value, parsePathKey(cellKey)) as VFormWidget | undefined
      if (!cell || !Array.isArray(cell.widgetList)) return
      cell.widgetList.push(makeFieldWidget(type))
    })
  }

  /** 新增空行（单单元格）到首个表格尾部 */
  function addRow(): void {
    applyEdit(() => {
      const table = doc.value.widgetList?.[0]
      if (table && table.type === 'table') {
        if (!Array.isArray(table.rows)) table.rows = []
        table.rows.push(makeTableRow())
        return
      }
      // 无表格容器（异常兜底）：重建空表格结构
      doc.value.widgetList = [{ type: 'table', rows: [makeTableRow()] }]
    })
  }

  /** 删除选中：field 删字段；cell/row 删所在行；table 不响应 */
  function deleteSelected(): void {
    const sel = selection.value
    if (!sel || sel.kind === 'table') return
    const path = parsePathKey(sel.key)
    const targetPath = sel.kind === 'field' ? path : path.slice(0, 3)
    applyEdit(() => {
      removeByPath(doc.value, targetPath)
    })
    selectedKey.value = ''
  }

  /** 属性面板变更（收敛属性集 patch；未编辑 options 键原样保留） */
  function updateSelectedOptions(patch: WidgetOptionsPatch): void {
    const sel = selection.value
    if (!sel || sel.kind !== 'field' || !sel.widget) return
    applyEdit(() => {
      updateWidgetOptions(sel.widget as VFormWidget, patch)
    })
  }

  /* ------------------------ 保存（onSaveForm 等价） ------------------------ */

  /**
   * 保存：payload = {jsonContent(两空格缩进字符串), staffId, createMan, entId,
   * templateType||'', formId||''}（UMD:74410-74435）→ 清理（FormDesigner.vue:109-117）
   * → POST saveForm → 成功提示 + history.back()。
   */
  function saveFormToServer(): void {
    const currentQuery = toValue(query)
    const reqSeq = saveSeq
    const raw: SaveFormPayload = {
      jsonContent: serializeFormJsonContent(doc.value),
      staffId: currentQuery.staffId,
      createMan: currentQuery.createMan,
      entId: currentQuery.entId,
      templateType: templateType.value ?? '',
      formId: formId.value ?? ''
    }
    saveForm(cleanSaveFormPayload(raw))
      .then(() => {
        if (reqSeq !== saveSeq) return
        ElMessage.success('保存成功')
        window.history.back()
      })
      .catch((err: unknown) => {
        if (reqSeq !== saveSeq) return
        ElMessage.error('保存失败: ' + errorMessageOf(err))
      })
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      invalidateRequests()
    })
  }

  return {
    doc,
    selectedKey,
    templateType,
    formId,
    formList,
    structureTree,
    previewDoc,
    selection,
    templateDropdownItems,
    loadForm,
    loadFormListByOrgId,
    loadTemplate,
    addField,
    addRow,
    deleteSelected,
    updateSelectedOptions,
    saveFormToServer,
    resetState
  }
}

/** 模板请求参数（resolveTemplateLoadRequest 产物） */
type TemplateLoadRequestLike = {
  staffId?: number | string
  toStaffId?: number | string
  entId?: number | string
  templateType?: number
  formId?: number | string
}

export type FormDesignerApi = ReturnType<typeof useFormDesigner>
export type { RendererApi }
