/**
 * 花名册管理页状态与动作（T-0022：/crm/rosterManage）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/RosterManage.vue（导入/导出/87 列分页）
 * 落实 LI-018（不引入客户端 xlsx）与 LI-094（导入成功后自动刷新列表）。
 */

import { reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { UploadFile } from 'element-plus'
import {
  downloadRosterApi,
  pageRosterApi,
  uploadRosterExcelApi,
  type RosterItem
} from '@/api/crm/hr'
import type { RosterQueryModel } from '../types'

/** 查询默认值（旧 paramData:173-176 仅 pageNo/pageSize） */
function createQuery(): RosterQueryModel {
  return { pageNo: 1, pageSize: 10 }
}

export function useRosterManage() {
  const query = reactive<RosterQueryModel>(createQuery())
  const list = ref<RosterItem[]>([])
  const total = ref(0)
  const loading = ref(false)

  /** 导入状态 */
  const uploading = ref(false)
  /** 导出状态 */
  const exporting = ref(false)

  async function loadData() {
    loading.value = true
    try {
      const res = await pageRosterApi({ ...query })
      list.value = res.list || []
      total.value = res.total || 0
    } catch {
      list.value = []
      total.value = 0
    } finally {
      loading.value = false
    }
  }

  function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
    query.pageNo = params.pageNo
    query.pageSize = params.pageSize
    loadData()
  }

  /** 页码跳转（旧 goToCurrPage:436-439） */
  function goToPage(page: number) {
    if (!Number.isFinite(page) || page < 1) {
      return
    }
    query.pageNo = page
    loadData()
  }

  /**
   * Excel 导入（旧 onImport:368-390）
   * 扩展名校验 .xlsx/.xls（大小写敏感，复刻旧正则）；
   * 通过则上传后端解析（FormData 字段 file），成功后刷新列表（LI-094）
   */
  async function handleImport(uploadFile: UploadFile) {
    const raw = uploadFile.raw
    if (!raw) {
      return
    }
    const isXlsx = Boolean(raw.name.match(/.*\.xlsx$/))
    const isXls = Boolean(raw.name.match(/.*\.xls$/))
    if (!isXlsx && !isXls) {
      ElMessage.error('仅支持提交excel文件进行解析！')
      return
    }
    uploading.value = true
    try {
      await uploadRosterExcelApi(raw)
      ElMessage.success('提交成功！')
      // LI-094：旧代码上传成功后 `// this.getRosterList()` 被注释，列表不刷新
      await loadData()
    } finally {
      uploading.value = false
    }
  }

  /** 导出花名册（旧 downExcel:446-451 走后端地址；新实现走仓库统一下载工具） */
  async function handleExport() {
    exporting.value = true
    try {
      await downloadRosterApi()
    } finally {
      exporting.value = false
    }
  }

  return {
    query,
    list,
    total,
    loading,
    uploading,
    exporting,
    loadData,
    handlePaginationChange,
    goToPage,
    handleImport,
    handleExport
  }
}
