/**
 * 经营台账分区通用 CRUD 组合式函数（任务卡 T-0031）
 * 收敛旧 Index.vue:2148-2257 中 6 类台账（电费/水费/车位/租金/停车费统计/停车卡）
 * 重复的列表加载、弹窗状态、新增/修改判定与删除逻辑，视图仅负责模板与字段。
 *
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - 列表：Index.vue:2148-2240（cars/consumption/waters/parking/parkingfees/rentalcontract，
 *   POST 裸 projectId，读 res.data/res.total/res.pages）
 * - 保存：Index.vue:1665-1709,1710-1755,1756-1796,1847-1892,1917-1959,1797-1834
 *   （serialNumber 非空走 *_update.php，为空走 *_insert.php；保存前 code = projectId，
 *   载荷为旧嵌套 { 字段: { value, state: true } } 线格式，直接 POST 整个 this.form*）
 * - 删除：Index.vue:1836-1846,1893-1904,1905-1916,1969-1992,2241-2251
 *   （msg.confirm 后 POST 裸 serialNumber，成功后刷新列表并 toast「删除成功！」）
 */

import { computed, reactive, ref, shallowRef, type ComputedRef, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { ManagementLegacyFormPayload, ManagementLegacyListResult } from '@/api/management'
import {
  buildLedgerPayload,
  fillFormFromRow,
  isEditRow,
  normalizeLegacyList
} from './useManagementPure'

/** 单类台账的四个接口（select 返回行、insert/update 提交旧嵌套线格式载荷） */
export interface LedgerCrudApis<TItem> {
  select: (projectId: string) => Promise<ManagementLegacyListResult<TItem>>
  insert: (payload: ManagementLegacyFormPayload) => Promise<unknown>
  update: (payload: ManagementLegacyFormPayload) => Promise<unknown>
  remove: (id: string | number) => Promise<unknown>
}

export interface LedgerSectionOptions<TForm> {
  /** 项目 ID（来自路由 query.projectId） */
  projectId: Ref<string>
  /** 表单工厂（各台账 createXxxForm） */
  createForm: () => TForm
  /** 需要按 yyyy-MM-dd 截取回填的日期键 */
  dateKeys?: (keyof TForm)[]
}

/** 台账分区状态与操作（TItem 列表行类型，TForm 弹窗表单类型） */
export interface LedgerSection<TItem, TForm> {
  loading: Ref<boolean>
  list: Ref<TItem[]>
  dialogVisible: Ref<boolean>
  saving: Ref<boolean>
  /** 弹窗表单（响应式对象，模板直接 form.xxx 绑定） */
  form: TForm
  /** 是否编辑态（serialNumber 非空） */
  editing: ComputedRef<boolean>
  load: () => Promise<void>
  openCreate: () => void
  openEdit: (row: TItem) => void
  save: () => Promise<void>
  remove: (row: TItem) => Promise<void>
}

/**
 * 创建单类经营台账的分区状态
 * 语义与旧代码逐条对齐：select 传裸 projectId；保存体为旧嵌套
 * { 字段: { value, state: true } } 线格式（buildLedgerPayload，AGENTS.md §6 原样保留）；
 * serialNumber 非空走 update、为空走 insert；删除传裸 serialNumber。
 */
export function useLedgerSection<
  TItem extends Record<string, unknown>,
  TForm extends Record<string, unknown>
>(apis: LedgerCrudApis<TItem>, options: LedgerSectionOptions<TForm>): LedgerSection<TItem, TForm> {
  const loading = ref(false)
  // shallowRef 避免泛型被深度 unwrap（list 整体替换，无需深度响应）
  const list = shallowRef<TItem[]>([])
  const dialogVisible = ref(false)
  const saving = ref(false)
  // 响应式表单对象：模板直接 form.xxx 绑定；泛型下经一次断言收敛 UnwrapNestedRefs
  const form = reactive(options.createForm()) as unknown as TForm

  const editing = computed(() => isEditRow(form as Record<string, unknown>))

  async function load() {
    if (!options.projectId.value) return
    loading.value = true
    try {
      const res = await apis.select(options.projectId.value)
      const normalized = normalizeLegacyList(res)
      list.value = normalized.list
    } finally {
      loading.value = false
    }
  }

  /** 新增：重置表单并打开弹窗（旧 oncar/onwater/onRentalContract/onParking/onParkingFees） */
  function openCreate() {
    Object.assign(form, options.createForm())
    dialogVisible.value = true
  }

  /** 编辑：行值回填表单并打开弹窗（旧 rowClicked1~5 + up* 组合行为） */
  function openEdit(row: TItem) {
    Object.assign(
      form,
      fillFormFromRow(row as Record<string, unknown>, options.createForm(), options.dateKeys)
    )
    dialogVisible.value = true
  }

  /** 保存：serialNumber 非空走修改、为空走新增（旧 oncarOk/onhydropowerOk 等，载荷为嵌套线格式） */
  async function save() {
    // 编辑态判定取扁平表单的 serialNumber（旧 this.form*.serialNumber.value !== ''）
    const editing = isEditRow(form as Record<string, unknown>)
    const payload = buildLedgerPayload({ ...form }, options.projectId.value)
    saving.value = true
    try {
      if (editing) {
        await apis.update(payload)
      } else {
        await apis.insert(payload)
      }
      ElMessage.success('保存成功！')
      dialogVisible.value = false
      await load()
    } finally {
      saving.value = false
    }
  }

  /** 删除：确认后传裸 serialNumber，成功后刷新（旧 onDelete/onwaterDelete 等） */
  async function remove(row: TItem) {
    try {
      await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
        confirmButtonText: '确认',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
    await apis.remove((row as Record<string, unknown>).serialNumber as string | number)
    ElMessage.success('删除成功！')
    await load()
  }

  return {
    loading,
    list,
    dialogVisible,
    saving,
    form,
    editing,
    load,
    openCreate,
    openEdit,
    save,
    remove
  }
}
