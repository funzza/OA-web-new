/**
 * 台账编辑弹窗共享明细行 CRUD 与登记人默认回填辅助（收口发票/设备/物资三大编辑弹窗重复逻辑）
 */
import { ref, type Ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { todayDateInput } from './useProjectLedgerPure'

export interface LedgerRegisterFields {
  register: string
  registerName: string
  registerTime: string
}

/** 安全读取登录态 Store（容错未挂载 Pinia 的隔离单测环境） */
export function readSafeLedgerAuthStore(): ReturnType<typeof useAuthStore> | null {
  try {
    return useAuthStore()
  } catch {
    return null
  }
}

/** 新增态默认回填台账登记人/登记日期 */
export function fillLedgerRegisterDefaults(
  form: LedgerRegisterFields,
  authStore: ReturnType<typeof useAuthStore> | null
): void {
  form.registerName = authStore?.userInfo?.userName ?? ''
  form.register = authStore?.userInfo?.userId == null ? '' : String(authStore.userInfo.userId)
  form.registerTime = todayDateInput()
}

export interface UseLedgerItemListResult<TRow> {
  items: Ref<TRow[]>
  itemDialogVisible: Ref<boolean>
  itemEditIndex: Ref<number | null>
  editingItem: Ref<TRow | null>
  resetItems: () => void
  handleAddItem: () => void
  handleEditItem: (index: number) => void
  handleItemOk: (row: TRow) => void
  handleDeleteItem: (index: number) => Promise<void>
}

/** 明细子表增删改与子弹窗全量复位 */
export function useLedgerItemList<TRow>(
  onChanged?: (rows: TRow[]) => void
): UseLedgerItemListResult<TRow> {
  const items = ref<TRow[]>([]) as Ref<TRow[]>
  const itemDialogVisible = ref(false)
  const itemEditIndex = ref<number | null>(null)
  const editingItem = ref<TRow | null>(null) as Ref<TRow | null>

  function resetItems(): void {
    items.value = []
    itemDialogVisible.value = false
    itemEditIndex.value = null
    editingItem.value = null
  }

  function handleAddItem(): void {
    itemEditIndex.value = null
    editingItem.value = null
    itemDialogVisible.value = true
  }

  function handleEditItem(index: number): void {
    itemEditIndex.value = index
    editingItem.value = items.value[index] ?? null
    itemDialogVisible.value = true
  }

  function handleItemOk(row: TRow): void {
    if (itemEditIndex.value != null) {
      items.value.splice(itemEditIndex.value, 1, row)
    } else {
      items.value.push(row)
    }
    itemEditIndex.value = null
    onChanged?.(items.value)
  }

  async function handleDeleteItem(index: number): Promise<void> {
    try {
      await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
    } catch {
      return
    }
    items.value.splice(index, 1)
    onChanged?.(items.value)
  }

  return {
    items,
    itemDialogVisible,
    itemEditIndex,
    editingItem,
    resetItems,
    handleAddItem,
    handleEditItem,
    handleItemOk,
    handleDeleteItem
  }
}
