<script setup lang="ts">
/**
 * 我的资料列表主视图（T-0021，/myProfile/list）
 * 对照旧前端：src/views/myProfile/Index.vue:1-438（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * 落实 LI-089：预览/下载按钮 @click.stop 事件隔离（严禁冒泡触发名称预览）；
 *              文件夹/普通文件统一按 bidFlag 判定；文件夹跳转详情对 datumName 编码
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CopyDocument, Delete, Document, Folder, Plus, Upload } from '@element-plus/icons-vue'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addBidDatumApi,
  copyDatumApi,
  delDatumApi,
  moveDatumApi,
  pageDatumApi,
  renameDatumApi,
  uploadDatumApi,
  type DatumItem
} from '@/api/profile-entrust'
import {
  buildNotLoginFilePreviewHashUrl,
  buildOnlinePreviewUrl,
  getFileNameApi,
  uploadAttachmentApi
} from '@/api/file'
import { useAuthStore } from '@/stores/auth'
import {
  buildDatumDeleteConfirmTip,
  buildDatumListQuery,
  collectDatumIds,
  formatDatumModifyTime,
  hasFolderSelected,
  isDateRangeValid,
  isDatumFile,
  isDatumFolder,
  resolveUploadTargetDatumId,
  validateDatumRenameForm
} from '../composables/profileEntrustPure'
import { DEFAULT_MY_PROFILE_QUERY, type DatumRenameFormModel } from '../types'
import DatumFolderModal from '../components/DatumFolderModal.vue'
import DatumProjectModal from '../components/DatumProjectModal.vue'

const router = useRouter()
const authStore = useAuthStore()

/** 查询参数（对齐旧 myProfile/Index.vue:112-118 的 paramData） */
const query = reactive({ ...DEFAULT_MY_PROFILE_QUERY })

const loading = ref(false)
const datumList = ref<DatumItem[]>([])
const total = ref(0)
const selectedRows = ref<DatumItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 隐藏文件选择框（对齐旧 Index.vue:34 上传按钮内嵌 file 输入） */
const fileInputRef = ref<HTMLInputElement>()

/** 目标文件夹弹窗状态（复制到 / 移动到共用，旧 Index.vue:179-182） */
const folderModalVisible = ref(false)
const folderFromDatumIds = ref<Array<number | string>>([])
const copyMode = ref(true)
const folderModalTitle = computed(() => (copyMode.value ? '复制到' : '移动到'))

/** 选择项目弹窗状态（旧 Index.vue:179 showProModal） */
const projectModalVisible = ref(false)

/** 重命名弹窗表单（对齐旧 Index.vue:163-166 的 form） */
const renameDialogVisible = ref(false)
const renameForm = reactive<DatumRenameFormModel>({ datumId: '', toName: '' })

/** 加载列表：每次请求前清空选中行（对齐旧 Index.vue:357 pageDatumList 开头 datumIds = []） */
async function loadData() {
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageDatumApi(buildDatumListQuery(query))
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

/** 重置：完整回空筛选条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_MY_PROFILE_QUERY)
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

/** 预览：已登录在线预览（旧 Index.vue:241-243 onPreview → 旧 util.js:519-542 previewFile） */
function handlePreview(row: DatumItem) {
  const url = buildOnlinePreviewUrl({
    fileId: row.attachId as number | string,
    token: authStore.token,
    staffId: authStore.userInfo?.staffId,
    entId: authStore.userInfo?.entId
  })
  window.open(url, '_blank')
}

/** 下载：先取真实文件名，再走同源免登预览页（旧 Index.vue:237-239 → 旧 util.js:468-485 downLoadFile） */
async function handleDownload(row: DatumItem) {
  const fileId = row.attachId as number | string
  let fileName = ''
  try {
    fileName = await getFileNameApi(fileId)
  } catch {
    // 与旧 util.js:474-482 一致：取名称失败时回退空串，仍打开预览页
    fileName = ''
  }
  window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')
}

/** 文件夹行点击：跳转该项目资料详情（旧 Index.vue:265-270 linkMoreDatum） */
function handleFolderClick(row: DatumItem) {
  if (!isDatumFolder(row)) return
  const datumName = encodeURIComponent(row.datumName ?? '')
  void router.push(`/myProfile/detail?datumId=${row.datumId}&datumName=${datumName}`)
}

/** 上传：触发隐藏文件选择框 */
function triggerFileSelect() {
  fileInputRef.value?.click()
}

/**
 * 上传资料（旧 Index.vue:322-348 onImport）
 * 逐个上传附件拿 fileId 后再提交资料；目标 datumId 仅当选中的是单个文件夹时取其 ID，否则为 0
 */
async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0) return
  const datumId = resolveUploadTargetDatumId(selectedRows.value)
  try {
    for (let i = 0; i < files.length; i += 1) {
      const uploadRes = await uploadAttachmentApi(files[i])
      const fileId = uploadRes[0]?.fileId
      if (!fileId) continue
      await uploadDatumApi({ datumId, fileIds: [fileId] })
      ElMessage.success('上传成功！')
    }
    void loadData()
  } finally {
    // 对齐旧 Index.vue:346-347：重置 input，否则再次选择同一文件不触发 change
    target.value = ''
  }
}

/** 选择项目：打开项目弹窗 */
function handleAddBid() {
  projectModalVisible.value = true
}

/** 项目弹窗确认：添加项目资料文件夹（旧 Index.vue:275-284 onProjectOk） */
async function handleProjectConfirm(payload: { bidId: number | string }) {
  try {
    await addBidDatumApi([payload.bidId])
    ElMessage.success('项目添加成功！')
    void loadData()
  } catch {
    // 与旧 Index.vue:281-283 一致：失败仅静默（弹窗已由组件自身关闭），不刷新
  }
}

/**
 * 打开复制到 / 移动到目标文件夹弹窗（旧 Index.vue:244-259 onCopyDatum / onMoveDatum）
 * datumId 为 0 表示批量操作（取选中行），否则为行级操作
 */
function openFolderModal(isCopy: boolean, datumId: number | string) {
  copyMode.value = isCopy
  folderFromDatumIds.value = datumId === 0 ? collectDatumIds(selectedRows.value) : [datumId]
  folderModalVisible.value = true
}

/** 目标文件夹弹窗确认：复制或移动资料（旧 Index.vue:285-297 onDatumOk） */
async function handleFolderConfirm(payload: { datumId: number | string; datumName: string }) {
  const fromDatumIds = folderFromDatumIds.value
  try {
    const action = copyMode.value ? copyDatumApi : moveDatumApi
    await action({ fromDatumIds, toDatumId: payload.datumId })
    ElMessage.success(copyMode.value ? '资料复制成功！' : '资料移动成功！')
    void loadData()
  } catch {
    // 与旧 Index.vue:285-297 一致：失败时不刷新
  }
}

/** 打开重命名弹窗（旧 Index.vue:260-264 onReName） */
function handleRename(row: DatumItem) {
  renameForm.datumId = row.datumId ?? ''
  renameForm.toName = row.datumName ?? ''
  renameDialogVisible.value = true
}

/** 重命名确认（旧 Index.vue:301-315 onOk） */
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
    void loadData()
  } catch {
    renameDialogVisible.value = false
  }
}

/**
 * 删除资料（旧 Index.vue:412-430 onDelete）
 * datumId 为 0 表示批量删除选中行，否则删除单行
 */
async function handleDelete(datumId: number | string) {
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
  query.pageNo = 1
  selectedRows.value = []
  tableRef.value?.clearSelection()
  void loadData()
}

/** 日期区间联动（对齐旧 Index.vue:185-200 watch）：另一端非空且区间非法时清空当前字段并警告 */
watch(
  () => query.dateFrom,
  (val) => {
    if (!query.dateTo) return
    if (!isDateRangeValid(val, query.dateTo)) {
      query.dateFrom = ''
      ElMessage.warning('开始时间不能晚于结束时间')
    }
  }
)

watch(
  () => query.dateTo,
  (val) => {
    if (!query.dateFrom) return
    if (!isDateRangeValid(query.dateFrom, val)) {
      query.dateTo = ''
      ElMessage.warning('结束时间不能早于开始时间')
    }
  }
)

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="my-profile-list-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="资料名称：">
        <el-input v-model="query.datumName" placeholder="请输入资料名称" class="query-input" />
      </el-form-item>

      <el-form-item label="修改日期：">
        <el-date-picker
          v-model="query.dateFrom"
          type="date"
          placeholder="请选择开始时间"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>

      <el-form-item label="至：">
        <el-date-picker
          v-model="query.dateTo"
          type="date"
          placeholder="请选择结束时间"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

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
        <el-button
          type="primary"
          :icon="Upload"
          :disabled="selectedRows.length > 1"
          @click="triggerFileSelect"
        >
          上传
        </el-button>
        <el-button type="success" :icon="Plus" @click="handleAddBid">选择项目</el-button>
        <el-button
          type="success"
          :icon="CopyDocument"
          :disabled="hasFolderSelected(selectedRows) || selectedRows.length === 0"
          @click="openFolderModal(true, 0)"
        >
          批量复制到
        </el-button>
        <el-button
          type="warning"
          :icon="CopyDocument"
          :disabled="hasFolderSelected(selectedRows) || selectedRows.length === 0"
          @click="openFolderModal(false, 0)"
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
      </template>

      <el-table-column type="selection" width="50" align="center" />

      <el-table-column label="资料名称" min-width="280">
        <template #default="{ row }">
          <span v-if="isDatumFolder(row)" class="datum-name" title="点击可查看该项目资料列表">
            <el-icon class="datum-icon"><Folder /></el-icon>
            <span class="datum-link datum-link-folder" @click="handleFolderClick(row)">
              {{ row.datumName }}
            </span>
          </span>
          <span v-else class="datum-name">
            <el-icon class="datum-icon"><Document /></el-icon>
            <span class="datum-link" title="点击可预览" @click="handlePreview(row)">
              {{ row.datumName }}
            </span>
            <!-- LI-089：预览/下载按钮必须 @click.stop，严禁冒泡触发名称预览 -->
            <el-button link type="primary" @click.stop="handlePreview(row)">预览</el-button>
            <el-button link type="primary" @click.stop="handleDownload(row)">下载</el-button>
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="bidName" label="所属项目" min-width="160" show-overflow-tooltip />

      <el-table-column label="修改时间" min-width="170">
        <template #default="{ row }">
          <span>{{ formatDatumModifyTime(row.modifyTime) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="260" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <!-- 重命名/复制到/移动到仅普通文件显示，删除对所有行显示（对齐旧 Index.vue:66-69 的 v-if 规则） -->
            <template v-if="isDatumFile(row)">
              <el-button link type="primary" @click="handleRename(row)">重命名</el-button>
              <el-button link type="primary" @click="openFolderModal(true, row.datumId)">
                复制到
              </el-button>
              <el-button link type="primary" @click="openFolderModal(false, row.datumId)">
                移动到
              </el-button>
            </template>
            <el-button link type="danger" @click="handleDelete(row.datumId)">删除</el-button>
          </div>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 隐藏文件选择框：对齐旧 Index.vue:34 上传按钮内嵌 file 输入 -->
    <input ref="fileInputRef" type="file" multiple hidden @change="handleFileChange" />

    <DatumFolderModal
      v-model="folderModalVisible"
      :title="folderModalTitle"
      :from-datum-ids="folderFromDatumIds"
      @confirm="handleFolderConfirm"
    />

    <DatumProjectModal v-model="projectModalVisible" @confirm="handleProjectConfirm" />

    <!-- 重命名弹窗（对齐旧 Index.vue:97-101：标题「重命名资料」，确定文案「保存」） -->
    <OaDialog
      v-model="renameDialogVisible"
      title="重命名资料"
      confirm-text="保存"
      width="480px"
      @confirm="handleRenameConfirm"
    >
      <el-input v-model="renameForm.toName" maxlength="30" placeholder="输入资料名" />
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 200px;
}

.query-date {
  width: 200px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.datum-name {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;

  :deep(.el-button) {
    padding: 0 4px;
  }
}

.datum-icon {
  color: var(--muted);
}

.datum-link {
  cursor: pointer;
}

.datum-link-folder {
  color: var(--blue);
}
</style>
