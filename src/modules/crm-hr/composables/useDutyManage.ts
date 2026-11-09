/**
 * 职务管理页状态与动作（T-0022：/crm/duty，左栏职务类型 + 右栏职务联动）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/duty_manage/Duty.vue（左栏 pageCate 系列、右栏 page 系列、行点击联动）
 */

import { reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  addPostApi,
  addPostCateApi,
  deletePostApi,
  deletePostCateApi,
  deletePostCateBatchApi,
  disablePostApi,
  disablePostBatchApi,
  enablePostApi,
  enablePostBatchApi,
  pagePostApi,
  pagePostCateApi,
  updatePostApi,
  updatePostCateApi,
  type PostCateItem,
  type PostCateSavePayload,
  type PostItem,
  type PostSavePayload
} from '@/api/crm/hr'
import type { PostCateQueryModel, PostQueryModel } from '../types'
import { checkBatchSelection, extractBatchIds } from './crmHrPure'

/** 左栏查询默认值（旧 Duty.vue:500-504） */
function createCateQuery(): PostCateQueryModel {
  return { pageNo: 1, pageSize: 10, entId: '', deleteMark: 0 }
}

/** 右栏查询默认值（旧 Duty.vue:582-586；初始 postCateId 为空串 = 不过滤，展示全部职务） */
function createPostQuery(): PostQueryModel {
  return { pageNo: 1, pageSize: 10, deleteMark: 0, postCateId: '' }
}

export function useDutyManage() {
  /* ------------------------------ 左栏：职务类型 ------------------------------ */
  const cateQuery = reactive<PostCateQueryModel>(createCateQuery())
  const cateList = ref<PostCateItem[]>([])
  const cateTotal = ref(0)
  const cateLoading = ref(false)
  const selectedCateRows = ref<PostCateItem[]>([])
  const cateTableRef = ref<{ clearSelection: () => void } | null>(null)
  /** 左栏当前选中行（驱动右栏查询与「添加职务」可用性） */
  const selectedCate = ref<PostCateItem | null>(null)
  const cateDialogVisible = ref(false)
  const editingCateRow = ref<PostCateItem | null>(null)

  /* ------------------------------ 右栏：职务 ------------------------------ */
  const postQuery = reactive<PostQueryModel>(createPostQuery())
  const postList = ref<PostItem[]>([])
  const postTotal = ref(0)
  const postLoading = ref(false)
  const selectedPostRows = ref<PostItem[]>([])
  const postTableRef = ref<{ clearSelection: () => void } | null>(null)
  const postDialogVisible = ref(false)
  const editingPostRow = ref<PostItem | null>(null)

  async function loadCateData() {
    cateLoading.value = true
    try {
      const res = await pagePostCateApi({ ...cateQuery })
      cateList.value = res.list || []
      cateTotal.value = res.total || 0
    } catch {
      cateList.value = []
      cateTotal.value = 0
    } finally {
      cateLoading.value = false
    }
  }

  async function loadPostData() {
    postLoading.value = true
    try {
      const res = await pagePostApi({ ...postQuery })
      postList.value = res.list || []
      postTotal.value = res.total || 0
    } catch {
      postList.value = []
      postTotal.value = 0
    } finally {
      postLoading.value = false
    }
  }

  function clearCateSelection() {
    selectedCateRows.value = []
    cateTableRef.value?.clearSelection()
  }

  function clearPostSelection() {
    selectedPostRows.value = []
    postTableRef.value?.clearSelection()
  }

  function handleCateSelectionChange(rows: unknown[]) {
    selectedCateRows.value = rows as PostCateItem[]
  }

  function handlePostSelectionChange(rows: unknown[]) {
    selectedPostRows.value = rows as PostItem[]
  }

  function handleCatePaginationChange(params: { pageNo: number; pageSize: number }) {
    cateQuery.pageNo = params.pageNo
    cateQuery.pageSize = params.pageSize
    loadCateData()
  }

  function handlePostPaginationChange(params: { pageNo: number; pageSize: number }) {
    postQuery.pageNo = params.pageNo
    postQuery.pageSize = params.pageSize
    loadPostData()
  }

  /** 左栏行点击：设选中类型并联动右栏（旧 Duty.vue:484-494） */
  function handleCateRowClick(row: PostCateItem) {
    if (selectedCate.value && String(selectedCate.value.postCateId) === String(row.postCateId)) {
      return
    }
    selectedCate.value = row
    postQuery.postCateId = row.postCateId
    postQuery.pageNo = 1
    clearPostSelection()
    loadPostData()
  }

  /* ------------------------------ 左栏动作 ------------------------------ */

  function handleCateAdd() {
    editingCateRow.value = null
    cateDialogVisible.value = true
  }

  function handleCateEdit(row: PostCateItem) {
    editingCateRow.value = row
    cateDialogVisible.value = true
  }

  async function handleCateSubmit(payload: PostCateSavePayload) {
    if (
      payload.postCateId === '' ||
      payload.postCateId === undefined ||
      payload.postCateId === null
    ) {
      await addPostCateApi(payload)
    } else {
      await updatePostCateApi(payload)
    }
    ElMessage.success('保存成功！')
    cateDialogVisible.value = false
    loadCateData()
  }

  async function handleCateDelete(row: PostCateItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该职务类型?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    // 旧 confirmDelType:572-577：POST deleteCate，body 为裸 Long
    await deletePostCateApi(row.postCateId)
    ElMessage.success('删除成功！')
    loadCateData()
  }

  /** 左栏批量删除（旧 batchDeleteType(1)：成功后同时刷新左右栏并清空两栏选中） */
  async function handleCateBatchDelete() {
    const check = checkBatchSelection(
      selectedCateRows.value as unknown as Array<Record<string, unknown>>,
      'delete',
      'postCateId'
    )
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    try {
      await ElMessageBox.confirm('您确认删除选中的信息吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deletePostCateBatchApi(
      extractBatchIds(
        selectedCateRows.value as unknown as Array<Record<string, unknown>>,
        'postCateId'
      )
    )
    ElMessage.success('删除成功！')
    clearCateSelection()
    clearPostSelection()
    loadCateData()
    loadPostData()
  }

  /* ------------------------------ 右栏动作 ------------------------------ */

  function handlePostAdd() {
    if (!selectedCate.value) {
      return
    }
    editingPostRow.value = null
    postDialogVisible.value = true
  }

  function handlePostEdit(row: PostItem) {
    editingPostRow.value = row
    postDialogVisible.value = true
  }

  async function handlePostSubmit(payload: PostSavePayload) {
    if (payload.postId === '' || payload.postId === undefined || payload.postId === null) {
      // 旧 Duty.vue:688：新增时职务归属左栏当前选中类型
      await addPostApi({ ...payload, postCateId: selectedCate.value?.postCateId ?? '' })
    } else {
      await updatePostApi(payload)
    }
    ElMessage.success('保存成功！')
    postDialogVisible.value = false
    loadPostData()
  }

  /** 右栏批量删除（旧 batchDeletePost：自校验文案「请选择需要删除的职务」，确认文案为复制残留「您确认删除用户吗？」，原样保留） */
  async function handlePostBatchDelete() {
    if (selectedPostRows.value.length === 0) {
      ElMessage.warning('请选择需要删除的职务')
      return
    }
    try {
      await ElMessageBox.confirm('您确认删除用户吗？', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await deletePostApi(
      extractBatchIds(selectedPostRows.value as unknown as Array<Record<string, unknown>>, 'postId')
    )
    ElMessage.success('删除成功！')
    postQuery.pageNo = 1
    loadPostData()
  }

  /** 右栏批量启用/停用（旧 batchDeleteType(2)(3)，经 enablePostBatch/disablePostBatch） */
  async function handlePostBatch(op: 'enable' | 'disable') {
    const check = checkBatchSelection(
      selectedPostRows.value as unknown as Array<Record<string, unknown>>,
      op,
      'postId'
    )
    if (!check.isOk) {
      ElMessage.warning(check.error)
      return
    }
    const confirmText = op === 'enable' ? '您确认启用选中的信息吗？' : '您确认停用选中的信息吗？'
    try {
      await ElMessageBox.confirm(confirmText, '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    const ids = extractBatchIds(
      selectedPostRows.value as unknown as Array<Record<string, unknown>>,
      'postId'
    )
    if (op === 'enable') {
      await enablePostBatchApi(ids)
      ElMessage.success('启用成功！')
    } else {
      await disablePostBatchApi(ids)
      ElMessage.success('停用成功！')
    }
    clearPostSelection()
    loadPostData()
  }

  async function handlePostDelete(row: PostItem) {
    try {
      await ElMessageBox.confirm('您确认要删除该职务?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    // 旧 confirmDelete:627-635：单条删除也包成 id 数组
    await deletePostApi([row.postId])
    ElMessage.success('删除成功！')
    postQuery.pageNo = 1
    loadPostData()
  }

  async function handlePostEnable(row: PostItem) {
    try {
      await ElMessageBox.confirm('您确认启用该职务?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await enablePostApi(row.postId)
    ElMessage.success('启用成功！')
    loadPostData()
  }

  async function handlePostDisable(row: PostItem) {
    try {
      await ElMessageBox.confirm('您确认停用该职务?', '提示', {
        type: 'warning',
        confirmButtonText: '确定',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    await disablePostApi(row.postId)
    ElMessage.success('停用成功！')
    loadPostData()
  }

  function init() {
    loadCateData()
    loadPostData()
  }

  return {
    cateQuery,
    cateList,
    cateTotal,
    cateLoading,
    selectedCateRows,
    cateTableRef,
    selectedCate,
    cateDialogVisible,
    editingCateRow,
    postQuery,
    postList,
    postTotal,
    postLoading,
    selectedPostRows,
    postTableRef,
    postDialogVisible,
    editingPostRow,
    init,
    loadCateData,
    loadPostData,
    handleCateSelectionChange,
    handlePostSelectionChange,
    handleCatePaginationChange,
    handlePostPaginationChange,
    handleCateRowClick,
    handleCateAdd,
    handleCateEdit,
    handleCateSubmit,
    handleCateDelete,
    handleCateBatchDelete,
    handlePostAdd,
    handlePostEdit,
    handlePostSubmit,
    handlePostBatchDelete,
    handlePostBatch,
    handlePostDelete,
    handlePostEnable,
    handlePostDisable
  }
}
