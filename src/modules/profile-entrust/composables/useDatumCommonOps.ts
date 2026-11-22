/**
 * 资料管理三视图（我的资料列表 / 详情列表 / 上传资料）共用交互逻辑
 * 抽离预览、下载、复制到/移动到目标文件夹弹窗、重命名弹窗四组同构操作，保持接口契约零改动
 */
import { computed, reactive, ref, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'
import { copyDatumApi, moveDatumApi, renameDatumApi, type DatumItem } from '@/api/profile-entrust'
import { collectDatumIds, validateDatumRenameForm } from './profileEntrustPure'
import type { DatumRenameFormModel } from '../types'

interface UseDatumCommonOpsOptions {
  selectedRows: Ref<DatumItem[]>
  onReload: () => void
}

export function useDatumCommonOps(options: UseDatumCommonOpsOptions) {
  const authStore = useAuthStore()

  /** 目标文件夹弹窗状态（复制到 / 移动到共用） */
  const folderModalVisible = ref(false)
  const folderFromDatumIds = ref<Array<number | string>>([])
  const copyMode = ref(true)
  const folderModalTitle = computed(() => (copyMode.value ? '复制到' : '移动到'))

  /** 重命名弹窗表单 */
  const renameDialogVisible = ref(false)
  const renameForm = reactive<DatumRenameFormModel>({ datumId: '', toName: '' })

  /** 预览：已登录在线预览 */
  function previewByAttachId(attachId: number | string) {
    const url = buildOnlinePreviewUrl({
      fileId: attachId,
      token: authStore.token,
      staffId: authStore.userInfo?.staffId,
      entId: authStore.userInfo?.entId
    })
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 下载：先取真实文件名，再走同源免登预览页 */
  async function downloadByAttachId(attachId: number | string) {
    let fileName = ''
    try {
      fileName = await getFileNameApi(attachId)
    } catch {
      fileName = ''
    }
    const url = buildNotLoginFilePreviewHashUrl(attachId, fileName)
    if (typeof window !== 'undefined') {
      window.open(url, '_blank')
    }
  }

  /** 打开目标文件夹弹窗（datumId 为 0 表示批量操作取选中行，否则为单行操作） */
  function openFolderModal(isCopy: boolean, datumId: number | string) {
    copyMode.value = isCopy
    folderFromDatumIds.value =
      datumId === 0 ? collectDatumIds(options.selectedRows.value) : [datumId]
    folderModalVisible.value = true
  }

  /** 目标文件夹弹窗确认：复制或移动资料 */
  async function handleFolderConfirm(payload: { datumId: number | string; datumName?: string }) {
    const fromDatumIds = folderFromDatumIds.value
    try {
      const action = copyMode.value ? copyDatumApi : moveDatumApi
      await action({ fromDatumIds, toDatumId: payload.datumId })
      ElMessage.success(copyMode.value ? '资料复制成功！' : '资料移动成功！')
      folderModalVisible.value = false
      options.onReload()
    } catch {
      // 失败时不刷新，错误由拦截器提示
    }
  }

  /** 打开重命名弹窗 */
  function openRenameDialog(row: DatumItem) {
    renameForm.datumId = row.datumId ?? ''
    renameForm.toName = row.datumName ?? ''
    renameDialogVisible.value = true
  }

  /** 重命名确认 */
  async function handleRenameConfirm() {
    const check = validateDatumRenameForm(renameForm)
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    try {
      await renameDatumApi({
        datumId: renameForm.datumId as number | string,
        toName: renameForm.toName
      })
      renameDialogVisible.value = false
      ElMessage.success('资料重命名成功！')
      options.onReload()
    } catch {
      renameDialogVisible.value = false
    }
  }

  return {
    folderModalVisible,
    folderFromDatumIds,
    folderModalTitle,
    renameDialogVisible,
    renameForm,
    previewByAttachId,
    downloadByAttachId,
    openFolderModal,
    handleFolderConfirm,
    openRenameDialog,
    handleRenameConfirm
  }
}
