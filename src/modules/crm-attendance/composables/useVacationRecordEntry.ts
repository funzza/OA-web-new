/**
 * 三类假期录入页共用组合逻辑（任务卡 T-0023）
 * 覆盖 /crm/vacationedit（加班评优假）、/crm/expatriateVacationEdit（外派调休假）、
 * /crm/usedVacationEdit（已休假期）—— 三页结构高度同构（查询/分页/弹窗录入/删除/导出）
 *
 * 含 LI-095 修复：
 * - 已休假期操作列渲染与保存/删除后刷新当前页列表（旧 usedVacationEdit.vue 拼错 <tempolate>
 *   且 this.formData 误用导致 form 被置 undefined）；
 * - 时长统一校验（>0 且 0.5 的整数倍），保留旧加班评优假页 <30 上限；
 * - 导出统一 Blob 下载（不拼明文 token URL）。
 *
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * VacationEdit.vue:152-162,249-260,317-337,363-385,414-445,491,510-521；
 * ExpatriateVacationEdit.vue:116-125,208-217,274-294,315-339,369-396,409；
 * usedVacationEdit.vue:114-120,188-196,288-302,310-313,338-362,372,398-407
 */

import { reactive, ref, shallowRef, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { PageResult } from '@/types/api'
import {
  clampPageNo,
  isPageJumpOk,
  toSafeNumber
} from '@/modules/crm-attendance/composables/crmAttendancePure'
import type {
  HolidayRecordFormModel,
  ManuallyUsedVacationFormModel,
  VacationEntryKind,
  VacationRecordDialogMode
} from '@/modules/crm-attendance/types'

/** 删除确认文案（旧 VacationEdit.vue:376、ExpatriateVacationEdit.vue:335、usedVacationEdit.vue:400） */
const REMOVE_CONFIRM_TEXT = '您确认删除该条信息吗？'
/** 保存成功提示（旧各页 onOk toast） */
const SAVE_SUCCESS_TEXT = '保存成功！'
/** 删除成功提示（旧各页 onDelete toast） */
const REMOVE_SUCCESS_TEXT = '删除成功！'

/**
 * 录入页查询参数公共字段（三个页面 paramData 均为数字型分页参数；
 * 旧 VacationEdit.vue:152-162、ExpatriateVacationEdit.vue:116-125、usedVacationEdit.vue:114-120）
 */
export interface VacationEntryParams {
  pageNo: number
  pageSize: number
}

/** 录入页配置（三个页面各自注入差异部分） */
export interface VacationEntryConfig<
  TForm extends HolidayRecordFormModel | ManuallyUsedVacationFormModel,
  TRow extends Partial<TForm>,
  TParams extends VacationEntryParams
> {
  kind: VacationEntryKind
  /** 初始查询参数（按旧页 paramData 逐字保留，含死参数） */
  initialParams: TParams
  /** 新建表单默认模型 */
  createForm: () => TForm
  /** 分页查询 */
  fetchPage: (params: TParams) => Promise<PageResult<TRow>>
  /** 保存/修改 */
  save: (form: TForm) => Promise<unknown>
  /** 删除 */
  remove: (row: TRow) => Promise<unknown>
  /** 导出（已休假期页无导出） */
  download?: (params: TParams) => Promise<{ blob: Blob; filename: string }>
  /** 表单校验：返回错误文案，空串表示通过 */
  validate: (form: TForm) => string
  /** 查询前置校验（加班评优假页的起止日期完整性，旧 VacationEdit.vue:523-533） */
  validateQuery?: (params: TParams) => string
  /** 时长上限（加班评优假录入页传 30，保留旧校验） */
  durationUpperLimit?: number
}

/**
 * useVacationRecordEntry 显式返回类型（规避 vue-tsc -b 对泛型 composable 的推断可移植性问题）
 * TRow 约束为 Partial<TForm>：旧页 openEdit 按「表单已声明同名键」从行数据拷贝回填，
 * 三个录入页的行类型均满足该约束（HolidayRecordItem ↔ HolidayRecordFormModel、
 * ManuallyUsedVacationItem ↔ ManuallyUsedVacationFormModel）
 */
export interface UseVacationRecordEntryReturn<
  TForm extends HolidayRecordFormModel | ManuallyUsedVacationFormModel,
  TRow extends Partial<TForm>,
  TParams extends VacationEntryParams
> {
  params: TParams
  list: Ref<TRow[]>
  total: Ref<number>
  pages: Ref<number>
  pageSize: Ref<number>
  loading: Ref<boolean>
  exporting: Ref<boolean>
  toPage: Ref<number | string>
  jumpOk: () => boolean
  dialogVisible: Ref<boolean>
  dialogMode: Ref<VacationRecordDialogMode>
  dialogSaving: Ref<boolean>
  form: Ref<TForm>
  fetchData: () => Promise<void>
  refreshCurrentPage: () => Promise<void>
  search: () => Promise<void>
  reset: () => Promise<void>
  changePage: (pageNo: number) => Promise<void>
  jumpPage: () => Promise<void>
  openAdd: () => void
  openEdit: (row: TRow) => void
  closeDialog: () => void
  confirmSave: () => Promise<void>
  removeRow: (row: TRow) => Promise<void>
  exportData: () => Promise<void>
}

export function useVacationRecordEntry<
  TForm extends HolidayRecordFormModel | ManuallyUsedVacationFormModel,
  TRow extends Partial<TForm>,
  TParams extends VacationEntryParams
>(
  config: VacationEntryConfig<TForm, TRow, TParams>
): UseVacationRecordEntryReturn<TForm, TRow, TParams> {
  // reactive() 对泛型入参返回 UnwrapRef 展开类型，此处收敛为显式 TParams（运行时仍为深度响应式）
  const params = reactive({ ...config.initialParams }) as TParams
  // shallowRef：行数据始终整体替换（list.value = 新数组），无需深层响应；
  // 泛型元素下 ref() 会返回 UnwrapRef 展开的延迟条件类型，无法与 Ref<TRow[]> 互相验证
  const list = shallowRef<TRow[]>([])
  const total = ref(0)
  const pages = ref(0)
  const pageSize = ref(10)
  const loading = ref(false)
  const exporting = ref(false)
  const toPage = ref<number | string>('')

  /** 弹窗状态 */
  const dialogVisible = ref(false)
  const dialogMode = ref<VacationRecordDialogMode>('add')
  const dialogSaving = ref(false)
  // 表单需深层响应（选人回填原地写 form.value.staffId/staffName），故用 ref 而非 shallowRef；
  // TForm 为接口联合类型时 ref() 的条件返回类型在联合上分发，此处收敛为显式 Ref<TForm>
  const form = ref<TForm>(config.createForm()) as Ref<TForm>

  const jumpOk = () => isPageJumpOk(toPage.value, pages.value)

  /** 拉取当前页数据 */
  async function fetchData(): Promise<void> {
    loading.value = true
    try {
      const page = await config.fetchPage({ ...params })
      const rows = Array.isArray(page.list) ? page.list : []
      // 页内序号回填（旧各页 JS i+1）；行数据整体替换，无原地变更
      list.value = rows.map((row, idx) => Object.assign({}, row, { index: idx + 1 }))
      total.value = toSafeNumber(page.total)
      pages.value = toSafeNumber(page.pages)
      pageSize.value = toSafeNumber(page.pageSize, 10)
      const current = toSafeNumber(params.pageNo, 1)
      if (current > 1 && pages.value > 0 && current > pages.value) {
        params.pageNo = pages.value
        await fetchData()
      }
    } finally {
      loading.value = false
    }
  }

  /**
   * 保存/删除后刷新当前页列表（LI-095 修复点）
   * 旧代码保存后调用不存在的 this.loadData()/getHolDetail 断裂逻辑；
   * 新实现固定刷新"当前页"，删除后当前页被清空则自动回退一页
   */
  async function refreshCurrentPage(): Promise<void> {
    const before = toSafeNumber(params.pageNo, 1)
    await fetchData()
    if (list.value.length === 0 && before > 1) {
      params.pageNo = clampPageNo(before - 1, pages.value)
      await fetchData()
    }
  }

  /** 查询（旧 onSearch：pageNo=1 后重查） */
  async function search(): Promise<void> {
    if (config.validateQuery) {
      const error = config.validateQuery({ ...params })
      if (error) {
        ElMessage.warning(error)
        return
      }
    }
    params.pageNo = 1
    toPage.value = ''
    await fetchData()
  }

  /** 重置（旧 onReset：恢复初始参数后重查） */
  async function reset(): Promise<void> {
    Object.assign(params, config.initialParams)
    toPage.value = ''
    await fetchData()
  }

  /** 分页 change（旧 getCurPage） */
  async function changePage(pageNo: number): Promise<void> {
    params.pageNo = clampPageNo(pageNo, pages.value)
    toPage.value = ''
    await fetchData()
  }

  /** 页码跳转（旧 goToCurrPage） */
  async function jumpPage(): Promise<void> {
    if (!jumpOk()) return
    params.pageNo = toSafeNumber(toPage.value)
    await fetchData()
  }

  /** 打开新增弹窗（旧 addVacation：重置表单 + 打开） */
  function openAdd(): void {
    dialogMode.value = 'add'
    form.value = config.createForm()
    dialogVisible.value = true
  }

  /** 打开编辑弹窗（旧 updateCarMessage：按同名键拷贝整行进表单） */
  function openEdit(row: TRow): void {
    dialogMode.value = 'edit'
    const next = config.createForm()
    // 仅拷贝表单已声明的同名键（旧页按 key 同名拷贝语义）；未命中的键保留工厂默认值，
    // 确保弹窗重开不残留上一条记录的主键 ID / 子表 / 附件（AGENTS.md §4 铁律 5）
    for (const key of Object.keys(next) as Array<keyof TForm>) {
      const value = row[key]
      if (value !== undefined) {
        Object.assign(next, { [key]: value })
      }
    }
    form.value = next
    dialogVisible.value = true
  }

  /** 关闭弹窗并重置表单（旧 watch showModal 关闭即 resetForm） */
  function closeDialog(): void {
    dialogVisible.value = false
    form.value = config.createForm()
  }

  /** 弹窗确定（旧 onOk：校验 → 保存 → 刷新当前页 → 关窗） */
  async function confirmSave(): Promise<void> {
    const error = config.validate(form.value)
    if (error) {
      ElMessage.warning(error)
      return
    }
    dialogSaving.value = true
    try {
      await config.save(form.value)
      ElMessage.success(SAVE_SUCCESS_TEXT)
      dialogVisible.value = false
      await refreshCurrentPage()
    } catch (err) {
      ElMessage.error(err instanceof Error ? err.message : '保存失败')
    } finally {
      dialogSaving.value = false
    }
  }

  /** 行内删除（旧 onDelete：确认 → 删除 → 刷新当前页） */
  async function removeRow(row: TRow): Promise<void> {
    try {
      await ElMessageBox.confirm(REMOVE_CONFIRM_TEXT, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return // 用户取消
    }
    await config.remove(row)
    ElMessage.success(REMOVE_SUCCESS_TEXT)
    await refreshCurrentPage()
  }

  /**
   * 导出（旧 onDownload/onOutputAccount；改 Blob 下载）
   * 加班评优假页导出前先跑查询前置校验（旧 VacationEdit.vue:510-514 onDownload 的 preCheck，
   * 起止日期未成对选择时提示并中止导出）
   */
  async function exportData(): Promise<void> {
    if (!config.download) return
    if (config.validateQuery) {
      const error = config.validateQuery({ ...params })
      if (error) {
        ElMessage.warning(error)
        return
      }
    }
    exporting.value = true
    try {
      await config.download({ ...params })
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '导出失败')
    } finally {
      exporting.value = false
    }
  }

  return {
    params,
    list,
    total,
    pages,
    pageSize,
    loading,
    exporting,
    toPage,
    jumpOk,
    dialogVisible,
    dialogMode,
    dialogSaving,
    form,
    fetchData,
    refreshCurrentPage,
    search,
    reset,
    changePage,
    jumpPage,
    openAdd,
    openEdit,
    closeDialog,
    confirmSave,
    removeRow,
    exportData
  }
}

/* 校验纯函数已统一下沉至 crmAttendancePure.ts，此处经再导出保持既有引用方兼容 */
export {
  validateHolidayRecordForm,
  validateManuallyUsedVacationForm,
  validateOvertimeQueryRange
} from '@/modules/crm-attendance/composables/crmAttendancePure'
