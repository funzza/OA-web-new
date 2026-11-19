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
 *
 * T-0069 返工加固：
 * - P1-1：watch(options.projectId) 同路由切换全量重置并重载（铁律⑤）；
 * - P1-2：hydrating 守卫标记，openCreate/openEdit/项目切换的回填窗口内不触发
 *   消费方联动 watch 的重算（防派生字段被反向覆写为 '0'）。
 */

import { computed, reactive, ref, shallowRef, watch, type ComputedRef, type Ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { ManagementLegacyFormPayload, ManagementLegacyListResponse } from '@/api/management'
import {
  buildLedgerPayload,
  fillFormFromRow,
  isEditRow,
  normalizeLegacyList,
  readSerialNumber,
  type ManagementFormModel
} from './useManagementPure'

/** 单类台账的四个接口（select 返回行、insert/update 提交旧嵌套线格式载荷） */
export interface LedgerCrudApis<TItem> {
  select: (projectId: string) => Promise<ManagementLegacyListResponse<TItem>>
  insert: (payload: ManagementLegacyFormPayload) => Promise<unknown>
  update: (payload: ManagementLegacyFormPayload) => Promise<unknown>
  remove: (id: string | number) => Promise<unknown>
}

/**
 * 台账分区配置
 * TForm 按各分区表单真实字段收紧（ManagementFormModel，旧 Index.vue:1149-1443 formData*）；
 * TItem 约束为 Partial<TForm>：旧 rowClicked 按「表单已声明同名键」从行数据回填
 * （Index.vue:2053-2138），六个台账行类型均满足该约束
 */
export interface LedgerSectionOptions<TForm extends ManagementFormModel<TForm>> {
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
  /**
   * 程序回填/重置守卫标记（T-0069 返工 P1-2）
   * openCreate / openEdit / 项目切换三处全量重置表单期间为 true，消费方联动 watch
   * 读取该标记后直接跳过重算，防止回填的持久化派生值被反向覆写为 '0'；
   * 语义：仅用户实际编辑源字段后才触发联动重算。业务代码严禁写入本标记。
   */
  hydrating: Ref<boolean>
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
  TItem extends Partial<TForm>,
  TForm extends ManagementFormModel<TForm>
>(apis: LedgerCrudApis<TItem>, options: LedgerSectionOptions<TForm>): LedgerSection<TItem, TForm> {
  const loading = ref(false)
  // shallowRef 避免泛型被深度 unwrap（list 整体替换，无需深度响应）
  const list = shallowRef<TItem[]>([])
  const dialogVisible = ref(false)
  const saving = ref(false)
  // 响应式表单对象：模板直接 form.xxx 绑定。泛型下 reactive() 返回延迟条件类型
  // UnwrapNestedRefs<TForm>，与本项目 crm-attendance/useVacationRecordEntry.ts:139
  // （ref<TForm>(...) as Ref<TForm>）同构做一次断言收敛；严禁再套一层双重断言
  const form = reactive(options.createForm()) as TForm

  const editing = computed(() => isEditRow(form))

  /**
   * 程序回填/重置守卫标记（T-0069 返工 P1-2，思路同 docs/legacy-issues.md LI-059
   * 的「初始化守卫标记」）：openCreate / openEdit / 项目切换三处全量重置表单时置 true，
   * 同步赋值窗口内的联动 watch 据此跳过重算。
   * 必须配合消费方的 { flush: 'sync' }：默认 pre flush 的联动 watch 要到 Object.assign
   * 之后的微任务才跑，届时守卫标记已被复位，挡不住反向覆写。
   */
  const hydrating = ref(false)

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
    // 守卫窗口：全量重置期间联动 watch 不重算，新增弹窗的派生字段保持工厂初始空串 ''
    // （严禁被覆写为 '0'，与首次点新增的初始态保持一致）
    hydrating.value = true
    Object.assign(form, options.createForm())
    hydrating.value = false
    dialogVisible.value = true
  }

  /** 编辑：行值回填表单并打开弹窗（旧 rowClicked1~5 + up* 组合行为） */
  function openEdit(row: TItem) {
    // createForm() 全新工厂作回填基线：仅写入行上同名键，其余字段保持初始值，
    // 确保弹窗重开不残留上一条记录的 serialNumber / 明细（AGENTS.md §4 铁律⑤）
    // 守卫窗口：行上持久化的派生值（如手工微调过的总结余）不被联动 watch 覆写
    hydrating.value = true
    Object.assign(form, fillFormFromRow(row, options.createForm(), options.dateKeys))
    hydrating.value = false
    dialogVisible.value = true
  }

  /** 保存：serialNumber 非空走修改、为空走新增（旧 oncarOk/onhydropowerOk 等，载荷为嵌套线格式） */
  async function save() {
    // 编辑态判定取表单的 serialNumber（旧 this.form*.serialNumber.value !== ''）
    const editing = isEditRow(form)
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
    await apis.remove(readSerialNumber(row))
    ElMessage.success('删除成功！')
    await load()
  }

  /**
   * 同路由 ?projectId= 切换（AGENTS.md §4 铁律⑤，T-0069 返工 P1-1）：
   * SPA 同路由切换不重筑组件，先清空列表、关闭弹窗并按工厂函数全量重置表单，
   * 再按新项目重查，严禁残留上一条项目的列表数据与弹窗表单（跨项目串改风险）。
   * 非 immediate：首载由各分区 onMounted(load) 负责。
   */
  watch(options.projectId, (next) => {
    list.value = []
    dialogVisible.value = false
    hydrating.value = true
    Object.assign(form, options.createForm())
    hydrating.value = false
    if (!next) return
    void load()
  })

  return {
    loading,
    list,
    dialogVisible,
    saving,
    form,
    editing,
    hydrating,
    load,
    openCreate,
    openEdit,
    save,
    remove
  }
}
