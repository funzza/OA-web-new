<script setup lang="ts">
/**
 * 上传资料（资料详细）列表主视图（T-0021，/filedown/index）
 * 对照旧前端：src/views/filedown/Index.vue:1-447（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）
 * 落实 LI-089：默认查询状态与重置均带 createman: ''（旧 paramData 缺失该字段，重置后查询不带）；
 *              预览/下载按钮 @click.stop 事件隔离（严禁冒泡触发名称预览）；
 *              工具栏无上传按钮（旧 filedown/Index.vue:37-40 上传块已注释），无所属项目列（旧 :175 已注释）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CopyDocument, Delete, Document, Folder, Plus } from '@element-plus/icons-vue'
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
  type DatumItem
} from '@/api/profile-entrust'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'
import { useAuthStore } from '@/stores/auth'
import {
  buildDatumDeleteConfirmTip,
  buildFiledownQuery,
  collectDatumIds,
  formatDatumModifyTime,
  hasFolderSelected,
  isDateRangeValid,
  isDatumFile,
  isDatumFolder,
  validateDatumRenameForm
} from '../composables/profileEntrustPure'
import { DEFAULT_FILEDOWN_QUERY, type DatumRenameFormModel } from '../types'
import DatumFolderModal from '../components/DatumFolderModal.vue'
import DatumProjectModal from '../components/DatumProjectModal.vue'

const router = useRouter()
const authStore = useAuthStore()

/** 查询参数（对齐旧 filedown/Index.vue:117-123 的 paramData，LI-089 补 createman: ''） */
const query = reactive({ ...DEFAULT_FILEDOWN_QUERY })

const loading = ref(false)
const datumList = ref<DatumItem[]>([])
const total = ref(0)
const selectedRows = ref<DatumItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)

/** 目标文件夹弹窗状态（复制到 / 移动到共用，旧 filedown/Index.vue:185-188） */
const folderModalVisible = ref(false)
const folderFromDatumIds = ref<Array<number | string>>([])
const copyMode = ref(true)
const folderModalTitle = computed(() => (copyMode.value ? '复制到' : '移动到'))

/** 选择项目弹窗状态（旧 filedown/Index.vue:185 showProModal） */
const projectModalVisible = ref(false)

/** 重命名弹窗表单（对齐旧 filedown/Index.vue:168-171 的 form） */
const renameDialogVisible = ref(false)
const renameForm = reactive<DatumRenameFormModel>({ datumId: '', toName: '' })

/** 加载列表：每次请求前清空选中行（对齐旧 filedown/Index.vue:365 pageDatumList 开头 datumIds = []） */
async function loadData() {
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageDatumApi(buildFiledownQuery(query))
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

/** 重置：完整回空筛选条件（含 createman）并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_FILEDOWN_QUERY)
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

/** 预览：已登录在线预览（旧 filedown/Index.vue:247-249 onPreview → 旧 util.js:519-542 previewFile） */
function handlePreview(row: DatumItem) {
  const url = buildOnlinePreviewUrl({
    fileId: row.attachId as number | string,
    token: authStore.token,
    staffId: authStore.userInfo?.staffId,
    entId: authStore.userInfo?.entId
  })
  window.open(url, '_blank')
}

/** 下载：先取真实文件名，再走同源免登预览页（旧 filedown/Index.vue:243-245 → 旧 util.js:468-485 downLoadFile） */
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

/** 文件夹行点击：跳转该项目资料详情（旧 filedown/Index.vue:271-277 linkMoreDatum） */
function handleFolderClick(row: DatumItem) {
  if (!isDatumFolder(row)) return
  const datumName = encodeURIComponent(row.datumName ?? '')
  void router.push(`/myProfile/detail?datumId=${row.datumId}&datumName=${datumName}`)
}

/** 选择项目：打开项目弹窗 */
function handleAddBid() {
  projectModalVisible.value = true
}

/** 项目弹窗确认：添加项目资料文件夹（旧 filedown/Index.vue:281-290 onProjectOk） */
async function handleProjectConfirm(payload: { bidId: number | string }) {
  try {
    await addBidDatumApi([payload.bidId])
    ElMessage.success('项目添加成功！')
    void loadData()
  } catch {
    // 与旧 filedown/Index.vue:287-289 一致：失败仅静默（弹窗已由组件自身关闭），不刷新
  }
}

/**
 * 打开复制到 / 移动到目标文件夹弹窗（旧 filedown/Index.vue:250-265 onCopyDatum / onMoveDatum）
 * datumId 为 0 表示批量操作（取选中行），否则为行级操作
 */
function openFolderModal(isCopy: boolean, datumId: number | string) {
  copyMode.value = isCopy
  folderFromDatumIds.value = datumId === 0 ? collectDatumIds(selectedRows.value) : [datumId]
  folderModalVisible.value = true
}

/** 目标文件夹弹窗确认：复制或移动资料（旧 filedown/Index.vue:291-303 onDatumOk） */
async function handleFolderConfirm(payload: { datumId: number | string; datumName: string }) {
  const fromDatumIds = folderFromDatumIds.value
  try {
    const action = copyMode.value ? copyDatumApi : moveDatumApi
    await action({ fromDatumIds, toDatumId: payload.datumId })
    ElMessage.success(copyMode.value ? '资料复制成功！' : '资料移动成功！')
    void loadData()
  } catch {
    // 与旧 filedown/Index.vue:291-303 一致：失败时不刷新
  }
}

/** 打开重命名弹窗（旧 filedown/Index.vue:266-270 onReName） */
function handleRename(row: DatumItem) {
  renameForm.datumId = row.datumId ?? ''
  renameForm.toName = row.datumName ?? ''
  renameDialogVisible.value = true
}

/** 重命名确认（旧 filedown/Index.vue:307-321 onOk） */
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
 * 删除资料（旧 filedown/Index.vue:421-439 onDelete）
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

/** 日期区间联动（对齐旧 filedown/Index.vue:191-206 watch）：另一端非空且区间非法时清空当前字段并警告 */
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
  <div class="filedown-list-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="资料名称：">
        <el-input v-model="query.datumName" placeholder="请输入资料名称" class="query-input" />
      </el-form-item>

      <el-form-item label="上传者：">
        <el-input v-model="query.createman" placeholder="请输入上传者" class="query-input" />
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

      <el-table-column prop="createman" label="上传者" min-width="140" show-overflow-tooltip />

      <el-table-column label="修改时间" min-width="170">
        <template #default="{ row }">
          <span>{{ formatDatumModifyTime(row.modifyTime) }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" min-width="260" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <!-- 重命名/复制到/移动到仅普通文件显示，删除对所有行显示（对齐旧 filedown/Index.vue:70-74 的 v-if 规则） -->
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

    <DatumFolderModal
      v-model="folderModalVisible"
      :title="folderModalTitle"
      :from-datum-ids="folderFromDatumIds"
      @confirm="handleFolderConfirm"
    />

    <DatumProjectModal v-model="projectModalVisible" @confirm="handleProjectConfirm" />

    <!-- 重命名弹窗（对齐旧 filedown/Index.vue:102-106：标题「重命名资料」，确定文案「保存」） -->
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
