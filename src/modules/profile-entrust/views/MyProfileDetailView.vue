<script setup lang="ts">
/**
 * 我的资料详情列表主视图（T-0021，/myProfile/detail，路由名 MyProfileDetail，标题「详情列表」）
 * 对照旧前端：src/views/myProfile/Detail.vue:1-389（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * LI-089 四项修复：
 * 1. 文件夹/文件判定统一走 isDatumFolder / isDatumFile（bidFlag），
 *    修复旧 Detail.vue:56-58,186 误用后端不存在的 item.isFile；
 * 2. 监听 route.query.datumId 变化自动重载列表（旧代码未监听，同路由切子文件夹不刷新）；
 * 3. 「返回」优先 router.back()，无历史记录时退化到 /myProfile/list；
 * 4. 资料名称列「预览」「下载」按钮 @click.stop，杜绝点击下载冒泡触发外层预览。
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Back,
  CopyDocument,
  Delete,
  Document,
  Folder,
  FolderOpened,
  Upload
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import DatumFolderModal from '../components/DatumFolderModal.vue'
import { useAuthStore } from '@/stores/auth'
import {
  buildNotLoginFilePreviewHashUrl,
  buildOnlinePreviewUrl,
  getFileNameApi,
  uploadAttachmentApi
} from '@/api/file'
import {
  copyDatumApi,
  delDatumApi,
  moveDatumApi,
  pageDatumApi,
  renameDatumApi,
  uploadDatumApi,
  type DatumItem
} from '@/api/profile-entrust'
import {
  buildDatumDeleteConfirmTip,
  buildDatumDetailQuery,
  collectDatumIds,
  formatDatumModifyTime,
  hasFolderSelected,
  isDatumFile,
  isDatumFolder,
  validateDatumRenameForm
} from '../composables/profileEntrustPure'
import { DEFAULT_PROFILE_DETAIL_QUERY, type DatumRenameFormModel } from '../types'

/** 目标文件夹弹窗确认回传载荷（DatumFolderModal confirm 事件） */
interface FolderTarget {
  datumId: number | string
  datumName?: string
}

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

/** 查询参数（对齐旧 Detail.vue:100-104 的 paramData，仅「资料名称」一个筛选项，无日期筛选） */
const query = reactive({ ...DEFAULT_PROFILE_DETAIL_QUERY })
const loading = ref(false)
const datumList = ref<DatumItem[]>([])
const total = ref(0)
const selectedRows = ref<DatumItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 当前所在文件夹（LI-089：本地副本随 route.query 同步，进入子文件夹时更新） */
const datumId = ref(String(route.query.datumId ?? ''))
const datumName = ref(String(route.query.datumName ?? ''))

async function loadData() {
  // 每次请求前清空选中行（对齐旧 Detail.vue:294 的 datumIds = []）
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageDatumApi(buildDatumDetailQuery(query, datumId.value))
    datumList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 查询：回到第 1 页 */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复初始查询参数并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_PROFILE_DETAIL_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedRows.value = rows as DatumItem[]
}

/**
 * LI-089：监听 route.query.datumId 变化，同路由进入子文件夹时自动刷新
 * 旧 Detail.vue 未监听，点击子文件夹仅变 URL 不刷新列表
 */
watch(
  () => route.query.datumId,
  (value) => {
    // 铁律⑤：route.query 切换必须全量重置查询状态，严禁残留父目录的 datumName 搜索词与页码
    // （对齐旧 Detail.vue:100-104 paramData 初始值，重置口径与 handleReset 一致）
    Object.assign(query, DEFAULT_PROFILE_DETAIL_QUERY)
    datumId.value = String(value ?? '')
    datumName.value = String(route.query.datumName ?? '')
    void loadData()
  }
)

/** LI-089：返回优先 router.back()；无历史记录时退化到我的资料列表 */
function handleGoBack() {
  if (typeof window !== 'undefined' && window.history.length <= 1) {
    void router.push('/myProfile/list')
    return
  }
  router.back()
}

/** 预览（URL 构造对齐 OaAttachmentUpload.vue:79-93） */
function handlePreview(attachId: number | string) {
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

/** 下载（先取真实文件名再走免登下载通道，对齐 OaAttachmentUpload.vue:95-110 与旧 util.js:468-485） */
async function handleDownload(attachId: number | string) {
  let fileName = ''
  try {
    fileName = await getFileNameApi(attachId)
  } catch {
    // 接口容错：回退空文件名
  }
  const url = buildNotLoginFilePreviewHashUrl(attachId, fileName)
  if (typeof window !== 'undefined') {
    window.open(url, '_blank')
  }
}

/** 上传：datumId 固定传当前 route.query.datumId（对齐旧 Detail.vue:313-317，不用 resolveUploadTargetDatumId） */
const fileInputRef = ref<HTMLInputElement | null>(null)

function triggerUpload() {
  fileInputRef.value?.click()
}

/** 逐文件上传后绑定到当前文件夹（对齐旧 Detail.vue:308-328） */
async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0) return
  for (const file of Array.from(files)) {
    try {
      const uploaded = await uploadAttachmentApi(file)
      const fileId = uploaded[0]?.fileId
      if (fileId === undefined || fileId === null) continue
      await uploadDatumApi({ datumId: datumId.value, fileIds: [fileId] })
      ElMessage.success('上传成功！')
    } catch {
      // 单文件失败不中断其余文件，错误由 HTTP 拦截器统一提示
    }
  }
  // 解决重复选择同一文件不触发 change 的问题（对齐旧 Detail.vue:326-327）
  target.value = ''
  void loadData()
}

/** 目标文件夹弹窗（复制到 / 移动到） */
const folderModalVisible = ref(false)
const folderModalTitle = ref('选择目标文件夹')
const folderFromDatumIds = ref<Array<number | string>>([])
const isCopy = ref(false)

/** 打开弹窗：datumId 为 0 表示批量操作，取选中行（对齐旧 Detail.vue:224-239） */
function openFolderModal(datumId: number | string | 0, copy: boolean) {
  folderFromDatumIds.value = datumId === 0 ? collectDatumIds(selectedRows.value) : [datumId]
  isCopy.value = copy
  folderModalTitle.value = copy ? '复制到' : '移动到'
  folderModalVisible.value = true
}

/** 确认复制 / 移动（对齐旧 Detail.vue:252-263） */
async function handleFolderConfirm(target: FolderTarget) {
  const fromDatumIds = folderFromDatumIds.value
  if (isCopy.value) {
    await copyDatumApi({ fromDatumIds, toDatumId: target.datumId })
    ElMessage.success('资料复制成功！')
  } else {
    await moveDatumApi({ fromDatumIds, toDatumId: target.datumId })
    ElMessage.success('资料移动成功！')
  }
  folderModalVisible.value = false
  void loadData()
}

/** 重命名弹窗（对齐旧 Detail.vue:86-90,240-244,268-282） */
const renameVisible = ref(false)
const renameForm = reactive<DatumRenameFormModel>({ datumId: '', toName: '' })

function openRename(row: DatumItem) {
  renameForm.datumId = row.datumId ?? ''
  renameForm.toName = row.datumName ?? ''
  renameVisible.value = true
}

async function handleRenameConfirm() {
  const check = validateDatumRenameForm(renameForm)
  if (!check.isOk) {
    ElMessage.warning(check.error)
    return
  }
  await renameDatumApi({ datumId: renameForm.datumId, toName: renameForm.toName })
  renameVisible.value = false
  ElMessage.success('资料重命名成功！')
  void loadData()
}

/** 删除：datumId 为 0 表示批量删除；删除后重置查询条件并回第 1 页（对齐旧 Detail.vue:363-380 调 onReset） */
async function handleDelete(datumId: number | string | 0) {
  const isBatch = datumId === 0
  // 铁律④：单条删除空主键早退——后端 Jackson2Object 把 null 序列化为 ""，空串/空值不得当主键提交
  if (!isBatch && (datumId === '' || datumId === null || datumId === undefined)) return
  const ids = isBatch ? collectDatumIds(selectedRows.value) : [datumId]
  try {
    await ElMessageBox.confirm(buildDatumDeleteConfirmTip(isBatch), '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  await delDatumApi(ids)
  ElMessage.success('删除成功！')
  Object.assign(query, DEFAULT_PROFILE_DETAIL_QUERY)
  void loadData()
}

/** 进入子文件夹（对齐旧 Detail.vue:245-251，资料名做 URL 编码） */
function openChildFolder(row: DatumItem) {
  if (row.datumId === undefined || row.datumId === null || row.datumId === '') return
  void router.push(
    '/myProfile/detail?datumId=' +
      row.datumId +
      '&datumName=' +
      encodeURIComponent(row.datumName ?? '')
  )
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="my-profile-detail-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="资料名称：">
        <el-input
          v-model="query.datumName"
          placeholder="请输入资料名称"
          clearable
          class="query-input"
        />
      </el-form-item>
    </OaSearchBar>

    <div class="detail-title">【{{ datumName }}】资料列表</div>

    <OaTable
      ref="tableRef"
      :list="datumList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="datumId"
      @selection-change="handleSelectionChange"
      @pagination-change="handlePaginationChange"
    >
      <template #toolbar-left>
        <div class="toolbar-actions">
          <!-- 详情页上传目标固定为当前文件夹，与选中行无关，故不设 disabled（对齐旧 Detail.vue:23） -->
          <el-button type="primary" :icon="Upload" @click="triggerUpload">上传</el-button>
          <el-button
            type="success"
            :icon="CopyDocument"
            :disabled="hasFolderSelected(selectedRows) || selectedRows.length === 0"
            @click="openFolderModal(0, true)"
          >
            批量复制到
          </el-button>
          <el-button
            :icon="FolderOpened"
            :disabled="hasFolderSelected(selectedRows) || selectedRows.length === 0"
            @click="openFolderModal(0, false)"
          >
            批量移动到
          </el-button>
          <el-button
            type="danger"
            :icon="Delete"
            :disabled="selectedRows.length === 0"
            @click="handleDelete(0)"
          >
            批量删除
          </el-button>
        </div>
      </template>

      <template #toolbar-right>
        <el-button :icon="Back" @click="handleGoBack">返回</el-button>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column label="资料名称" min-width="280" show-overflow-tooltip>
        <template #default="{ row }">
          <span
            v-if="isDatumFolder(row)"
            class="datum-folder"
            title="点击可查看该项目资料列表"
            @click="openChildFolder(row)"
          >
            <el-icon class="datum-icon"><Folder /></el-icon>{{ row.datumName }}
          </span>
          <span v-else class="datum-file" title="点击可预览">
            <el-icon class="datum-icon"><Document /></el-icon>
            <span class="datum-file-name" @click="handlePreview(row.attachId)">{{
              row.datumName
            }}</span>
            <el-button link type="success" @click.stop="handlePreview(row.attachId)"
              >预览</el-button
            >
            <el-button link type="primary" @click.stop="handleDownload(row.attachId)"
              >下载</el-button
            >
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="bidName" label="所属项目" min-width="160" show-overflow-tooltip />
      <el-table-column label="修改时间" min-width="170">
        <template #default="{ row }">
          <span>{{ formatDatumModifyTime(row.modifyTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" min-width="190" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <template v-if="isDatumFile(row)">
              <el-button link type="primary" @click="openRename(row)">重命名</el-button>
              <el-button link type="success" @click="openFolderModal(row.datumId, true)"
                >复制到</el-button
              >
              <el-button link type="warning" @click="openFolderModal(row.datumId, false)"
                >移动到</el-button
              >
            </template>
            <el-button link type="danger" @click="handleDelete(row.datumId)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 隐藏多选文件框：供工具栏「上传」触发（对齐旧 Detail.vue:21-24） -->
    <input
      ref="fileInputRef"
      class="file-input-hidden"
      type="file"
      name="file"
      multiple
      @change="handleFileChange"
    />

    <DatumFolderModal
      v-model="folderModalVisible"
      :title="folderModalTitle"
      :from-datum-ids="folderFromDatumIds"
      @confirm="handleFolderConfirm"
      @cancel="folderModalVisible = false"
    />

    <OaDialog
      v-model="renameVisible"
      title="重命名资料"
      width="480px"
      @confirm="handleRenameConfirm"
    >
      <el-form label-width="80px">
        <el-form-item label="资料名" required>
          <el-input v-model="renameForm.toName" placeholder="输入资料名" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.detail-title {
  margin-bottom: 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.datum-file {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.datum-icon {
  color: var(--muted);
}

.datum-folder,
.datum-file-name {
  color: var(--blue);
  cursor: pointer;
}

.file-input-hidden {
  display: none;
}
</style>
