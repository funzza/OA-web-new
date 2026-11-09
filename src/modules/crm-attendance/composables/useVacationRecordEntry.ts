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

import { reactive, ref, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { PageResult } from '@/types/api'
import { clampPageNo, isPageJumpOk } from '@/modules/crm-attendance/composables/crmAttendancePure'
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

/** 录入页配置（三个页面各自注入差异部分） */
export interface VacationEntryConfig<
  TForm extends HolidayRecordFormModel | ManuallyUsedVacationFormModel,
  TRow extends Record<string, unknown>,
  TParams extends Record<string, unknown>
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

/** 录入页查询参数公共字段（分页参数在各页 paramData 中均为数字） */
type EntryPageParams = { pageNo: number; pageSize: number }

/** useVacationRecordEntry 显式返回类型（规避 vue-tsc -b 对泛型 composable 的推断可移植性问题） */
export interface UseVacationRecordEntryReturn<
  TForm extends HolidayRecordFormModel | ManuallyUsedVacationFormModel,
  TRow extends Record<string, unknown>,
  TParams extends Record<string, unknown>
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
  TRow extends Record<string, unknown>,
  TParams extends Record<string, unknown>
>(
  config: VacationEntryConfig<TForm, TRow, TParams>
): UseVacationRecordEntryReturn<TForm, TRow, TParams> {
  const params = reactive({ ...config.initialParams }) as TParams
  // ref 泛型会触发 UnwrapRef 展开，此处双重断言收敛为显式返回类型（运行时仍为深度响应式）
  const list = ref<TRow[]>([]) as unknown as Ref<TRow[]>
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
  const form = ref<TForm>(config.createForm()) as unknown as Ref<TForm>

  const jumpOk = () => isPageJumpOk(toPage.value, pages.value)

  /** 分页参数读写视图（各页 paramData 的 pageNo/pageSize 均为数字） */
  const pageParams = params as TParams & EntryPageParams

  /** 拉取当前页数据 */
  async function fetchData(): Promise<void> {
    loading.value = true
    try {
      const page = await config.fetchPage({ ...params })
      const rows = page.list ?? []
      // 页内序号回填（旧各页 JS i+1）
      list.value = rows.map((row, idx) => ({ ...row, index: idx + 1 })) as TRow[]
      total.value = Number(page.total ?? 0)
      pages.value = Number(page.pages ?? 0)
      pageSize.value = Number(page.pageSize ?? 10)
      const current = Number(pageParams.pageNo ?? 1)
      if (current > 1 && pages.value > 0 && current > pages.value) {
        pageParams.pageNo = pages.value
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
    const before = Number(pageParams.pageNo ?? 1)
    await fetchData()
    if (list.value.length === 0 && before > 1) {
      pageParams.pageNo = clampPageNo(before - 1, pages.value)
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
    pageParams.pageNo = 1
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
    pageParams.pageNo = clampPageNo(pageNo, pages.value)
    toPage.value = ''
    await fetchData()
  }

  /** 页码跳转（旧 goToCurrPage） */
  async function jumpPage(): Promise<void> {
    if (!jumpOk()) return
    pageParams.pageNo = Number(toPage.value)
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
    const source = row as Record<string, unknown>
    // 仅拷贝表单已声明的同名键（旧页按 key 同名拷贝语义）
    for (const key of Object.keys(next)) {
      const value = source[key]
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
