/**
 * 系统用户业务逻辑状态管理 composable
 * 对照旧前端：src/views/system/user/Index.vue:1-113 与 src/views/system/user/UserGrid.vue:1-467
 */
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type OaTable from '@/components/table/OaTable.vue'
import {
  checkUserBatchOption,
  BATCH_OPTION_META,
  type UserBatchOptionType
} from './useUserBatchCheck'
import {
  pageUserApi,
  deleteUserApi,
  enableUserApi,
  disableUserApi,
  lockUserApi,
  unlockUserApi,
  resetPwdApi,
  resetPwdBatchApi,
  enableUserBatchApi,
  disableUserBatchApi,
  lockUserBatchApi,
  unlockUserBatchApi,
  type SystemUserItem,
  type UserPageQueryParams
} from '@/api'

/**
 * P1-2b：状态/锁定值归一为比较用数字；null / undefined / 空串 / 非有限数一律返回 null
 * 铁律四：后端 Jackson 全局 null -> ""，裸 Number('') === 0 会把空串误判为「停用/未锁定」，
 * 并使模板 v-else 的 '-' 兜底失效；空值与非法值回落 null，交由模板落入 '-' 分支
 */
export function toStateFlag(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

export function useSystemUser() {
  const router = useRouter()

  /** 查询参数与初始值 */
  const initialQuery: UserPageQueryParams = {
    loginName: '',
    keyword: '',
    state: null,
    entId: '',
    deleteMark: 0,
    pageNo: 1,
    pageSize: 10
  }

  const query = reactive<UserPageQueryParams>({ ...initialQuery })

  /** 启用状态下拉选项 */
  const stateOptions = [
    { value: '', label: '请选择...' },
    { value: '1', label: '已启用' },
    { value: '0', label: '已停用' }
  ]

  /** 表格状态与数据 */
  const loading = ref(false)
  const loadError = ref('')
  const userList = ref<SystemUserItem[]>([])
  const total = ref(0)
  const selectedRows = ref<SystemUserItem[]>([])
  const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

  /** 弹窗状态与当前编辑对象 */
  const dialogVisible = ref(false)
  const currentEditingUser = ref<SystemUserItem | null>(null)

  /** 加载用户分页列表 */
  async function loadUserData() {
    loading.value = true
    loadError.value = ''
    try {
      const params: UserPageQueryParams = {
        ...query,
        state: query.state === '' || query.state === undefined ? null : query.state
      }
      const res = await pageUserApi(params)
      userList.value = res.list || []
      total.value = res.total || 0
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message.trim() : ''
      userList.value = []
      total.value = 0
      loadError.value =
        message && !/^-?\d+$/.test(message) ? message : '用户列表加载失败，请稍后重试'
    } finally {
      loading.value = false
    }
  }

  /** 查询 */
  function handleSearch() {
    query.pageNo = 1
    loadUserData()
  }

  /** 重置 */
  function handleReset() {
    Object.assign(query, initialQuery)
    handleSearch()
  }

  /** 表格分页事件 */
  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
    query.pageSize = params.pageSize
    loadUserData()
  }

  /** 多选变更（OaTable selection-change 槽位传出未知行数组，按行契约收敛） */
  function handleSelectionChange(rows: unknown[]) {
    selectedRows.value = rows as SystemUserItem[]
  }

  /** 打开新增弹窗 */
  function handleAdd() {
    currentEditingUser.value = null
    dialogVisible.value = true
  }

  /** 打开编辑弹窗 */
  function handleEdit(row: SystemUserItem) {
    currentEditingUser.value = row
    dialogVisible.value = true
  }

  /** 弹窗保存完成回调 */
  function handleSaved() {
    loadUserData()
  }

  /** 批量删除 */
  async function handleBatchDelete() {
    if (!selectedRows.value.length) {
      ElMessage.warning('请选择需要删除的用户')
      return
    }

    const ids = selectedRows.value
      .map((item) => item.userId)
      .filter((id) => id !== undefined && id !== null && id !== '')

    try {
      await ElMessageBox.confirm('您确认删除用户吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    await deleteUserApi(ids.join(','))
    ElMessage.success('删除成功！')
    handleReset()
  }

  /** 批量操作（启用/停用/锁定/解锁/重置密码） */
  async function handleBatchOption(type: UserBatchOptionType) {
    const check = checkUserBatchOption(selectedRows.value, type)
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }

    const meta = BATCH_OPTION_META[type]
    try {
      await ElMessageBox.confirm(meta.confirmMsg, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    if (type === 1) {
      await resetPwdBatchApi(check.ids)
      query.pageNo = 1
    } else if (type === 2) {
      await enableUserBatchApi(check.ids)
    } else if (type === 3) {
      await disableUserBatchApi(check.ids)
    } else if (type === 4) {
      await lockUserBatchApi(check.ids)
    } else if (type === 5) {
      await unlockUserBatchApi(check.ids)
    }

    ElMessage.success(meta.successMsg)
    selectedRows.value = []
    tableRef.value?.clearSelection()
    loadUserData()
  }

  /** 单行启用/停用 */
  async function handleToggleEnable(row: SystemUserItem) {
    const user = row
    const isEnabled = Number(user.state) === 1
    const actionText = isEnabled ? '停用' : '启用'
    try {
      await ElMessageBox.confirm(`您确定${actionText}【${user.userName}】用户吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    if (isEnabled) {
      await disableUserApi(user.userId)
      ElMessage.success('已停用！')
    } else {
      await enableUserApi(user.userId)
      ElMessage.success('已启用！')
    }
    loadUserData()
  }

  /** 单行锁定/解锁 */
  async function handleToggleLock(row: SystemUserItem) {
    const user = row
    const isLocked = Number(user.lockState) === 1
    const actionText = isLocked ? '解锁' : '锁定'
    try {
      await ElMessageBox.confirm(`您确定${actionText}【${user.userName}】用户吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    if (isLocked) {
      await unlockUserApi(user.userId)
      ElMessage.success('已解锁！')
    } else {
      await lockUserApi(user.userId)
      ElMessage.success('已锁定！')
    }
    loadUserData()
  }

  /** 单行删除 */
  async function handleDelete(row: SystemUserItem) {
    const user = row
    try {
      await ElMessageBox.confirm(`您确认删除【${user.userName}】用户吗？`, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }

    await deleteUserApi(user.userId)
    ElMessage.success('删除成功！')
    loadUserData()
  }

  /** 配置权限跳转 */
  function handleConfigAuth() {
    router.push({
      path: '/system/authmanage'
    })
  }

  /** 重置单行密码 */
  async function handleResetPassword(row: SystemUserItem) {
    const user = row
    try {
      await ElMessageBox.confirm(
        `您确定将用户【${user.userName}】密码重置为初始密码 000000 吗？`,
        '提示',
        {
          type: 'warning',
          confirmButtonText: '确定',
          cancelButtonText: '取消'
        }
      )
    } catch {
      return
    }

    await resetPwdApi(user.userId)
    ElMessage.success('密码重置成功！')
    loadUserData()
  }

  return {
    query,
    stateOptions,
    loading,
    loadError,
    userList,
    total,
    selectedRows,
    tableRef,
    dialogVisible,
    currentEditingUser,
    loadUserData,
    handleSearch,
    handleReset,
    handlePaginationChange,
    handleSelectionChange,
    handleAdd,
    handleEdit,
    handleSaved,
    handleBatchDelete,
    handleBatchOption,
    handleToggleEnable,
    handleToggleLock,
    handleDelete,
    handleConfigAuth,
    handleResetPassword,
    toStateFlag
  }
}
