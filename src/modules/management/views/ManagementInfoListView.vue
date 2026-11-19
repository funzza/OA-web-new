<script setup lang="ts">
/**
 * 租客项目列表页（T-0031，/managementinfo/index，meta.skipMenuAuth 白名单路由）
 * 对照旧前端：src/views/managementinfo/index.vue:1-457
 *
 * LI-110 落实：
 * - ① 旧 3 处硬编码 https://192.168.3.247:443/management_*.php 收敛至 src/api/management
 *   （基地址环境变量 VITE_MANAGEMENT_API_BASE_URL）；
 * - ② 旧 4 处未注册 <vue-datepicker-local>（:58,63,189,194）替换为 el-date-picker；
 * - ③ 旧 9 个列插槽误写 slot="type"（:211-248）致状态列失效，新仓标准
 *   el-table-column prop="types" + formatProjectTypeText（0→在建中 / 1→已完结）；
 * - ④ 旧 :331-332 param 与 params 同一对象引用污染，且 onSearch/onReset/changeCurrPage/
 *   goToCurrPage 均未定义；新仓查询参数经浅拷贝构造（不污染表单状态），
 *   查询（重置 pageNo=1）/重置/分页切换/页码跳转完整实现。
 *
 * 契约差异（任务卡 §6.1 重建，已在 docs/checklists/management.md 第八节登记）：
 * 旧 getDetail 往 management_select.php POST 字符串 '1'、搜索字段从未随请求发送、
 * 删除传裸 serialNumber；新仓按任务卡以 { projectName, pageNo, pageSize } 查询、
 * 以 { projectId } 删除、弹窗提交 projectNo/projectName/types/remarks。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  deleteManagementProjectApi,
  saveManagementProjectApi,
  selectManagementProjectApi,
  type ManagementProjectItem
} from '@/api/management'
import {
  buildProjectPageQuery,
  fillProjectDialogForm,
  formatCellText,
  formatProjectTypeText,
  isGoOk,
  normalizeLegacyList,
  validateProjectDialogForm
} from '../composables/useManagementPure'
import {
  createProjectDialogForm,
  DEFAULT_PROJECT_PAGE_QUERY,
  PROJECT_TYPE_OPTIONS,
  type ProjectDialogForm
} from '../types'

const router = useRouter()

/** 筛选关键字（项目名称，仅作输入态；请求参数另经浅拷贝构造，杜绝旧引用污染） */
const keyword = ref('')

/** 查询参数状态（对齐旧 selectData 的 pageNo/pageSize 语义） */
const query = reactive({ ...DEFAULT_PROJECT_PAGE_QUERY })

const loading = ref(false)
const list = ref<ManagementProjectItem[]>([])
const total = ref(0)
const pages = ref(0)

/** 页码跳转（对齐旧 :259-266 的 toPage / isGoOk / goToCurrPage） */
const toPage = ref<string | number>('')
const jumpEnabled = computed(() => isGoOk(toPage.value, pages.value))

/** 序号列（跨页连续序号） */
const serializedList = computed(() =>
  list.value.map((item, index) => ({
    ...item,
    _serialNumber: (query.pageNo - 1) * query.pageSize + index + 1
  }))
)

async function loadData() {
  loading.value = true
  try {
    const res = await selectManagementProjectApi(buildProjectPageQuery(query))
    const normalized = normalizeLegacyList(res, query.pageSize)
    list.value = normalized.list
    total.value = normalized.total
    pages.value = normalized.pages
  } finally {
    loading.value = false
  }
}

/** 查询：携带最新关键字并重置 pageNo = 1（LI-110④） */
function handleSearch() {
  query.projectName = keyword.value.trim()
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复初始查询条件并回第 1 页 */
function handleReset() {
  keyword.value = ''
  Object.assign(query, DEFAULT_PROJECT_PAGE_QUERY)
  void loadData()
}

/** 分页切换（LI-110④：旧 changeCurrPage 未定义） */
function handlePageChange(pageNo: number) {
  query.pageNo = pageNo
  void loadData()
}

/** 页码跳转（越界时按钮禁用） */
function goToCurrPage() {
  if (!jumpEnabled.value) return
  query.pageNo = Number(toPage.value)
  toPage.value = ''
  void loadData()
}

/* ------------------------------------------------------------------ */
/* 项目新增/修改弹窗                                                    */
/* ------------------------------------------------------------------ */

const dialogVisible = ref(false)
const saving = ref(false)
const dialogForm = ref<ProjectDialogForm>(createProjectDialogForm())

function openCreateDialog() {
  dialogForm.value = createProjectDialogForm()
  dialogVisible.value = true
}

function openEditDialog(row: ManagementProjectItem) {
  dialogForm.value = fillProjectDialogForm(row)
  dialogVisible.value = true
}

async function saveDialog() {
  const check = validateProjectDialogForm(dialogForm.value)
  if (!check.valid) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await saveManagementProjectApi({ ...dialogForm.value })
    ElMessage.success('保存成功！')
    dialogVisible.value = false
    await loadData()
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------------ */
/* 删除与跳转                                                          */
/* ------------------------------------------------------------------ */

/** 删除项目（任务卡 §6.1：传 { projectId }，确认文案对齐旧 :434） */
async function handleDelete(row: ManagementProjectItem) {
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await deleteManagementProjectApi(row.projectId ?? '')
  ElMessage.success('删除成功！')
  void loadData()
}

/** 查看只读详情（任务卡 §6.1：isScan=true） */
function goDetail(row: ManagementProjectItem) {
  void router.push({
    path: '/management/index',
    query: { projectId: String(row.projectId ?? ''), isScan: 'true' }
  })
}

/** 进入编辑（任务卡 §6.1：isScan=false） */
function goEdit(row: ManagementProjectItem) {
  void router.push({
    path: '/management/index',
    query: { projectId: String(row.projectId ?? ''), isScan: 'false' }
  })
}

onMounted(loadData)
</script>

<template>
  <div class="management-info-list-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <template #extra>
        <el-button type="success" @click="openCreateDialog">新增</el-button>
      </template>
      <el-form-item label="项目名称：">
        <el-input
          v-model="keyword"
          placeholder="请输入项目名称"
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="serializedList"
      :total="total"
      :loading="loading"
      :show-pagination="false"
      row-key="projectId"
    >
      <el-table-column prop="_serialNumber" label="序号" width="70" align="center" />
      <el-table-column prop="projectNo" label="项目编号" min-width="140" show-overflow-tooltip />
      <el-table-column label="项目名称" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button link type="primary" @click="goDetail(row)">
            {{ formatCellText(row.projectName) }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="项目状态" min-width="100">
        <template #default="{ row }">
          <span>{{ formatProjectTypeText(row.types) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="备注" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatCellText(row.remarks) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="170" align="center" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="goEdit(row)">编辑</el-button>
          <el-button link type="primary" @click="openEditDialog(row)">修改</el-button>
          <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <div class="table-pagination">
      <el-pagination
        :current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        background
        @current-change="handlePageChange"
      />
      <el-input v-model="toPage" style="width: 90px" placeholder="页码" />
      <el-button :disabled="!jumpEnabled" @click="goToCurrPage">跳转</el-button>
      <span class="total-text">{{ query.pageSize }}条/页 | 共 {{ total }} 条</span>
    </div>

    <OaDialog
      v-model="dialogVisible"
      title="租客项目"
      width="520px"
      :confirm-loading="saving"
      @confirm="saveDialog"
    >
      <el-form label-width="90px">
        <el-form-item label="项目编号：">
          <el-input v-model="dialogForm.projectNo" placeholder="请输入项目编号" maxlength="64" />
        </el-form-item>
        <el-form-item label="项目名称：">
          <el-input v-model="dialogForm.projectName" placeholder="请输入项目名称" maxlength="128" />
        </el-form-item>
        <el-form-item label="项目状态：">
          <el-select v-model="dialogForm.types" placeholder="请选择项目状态">
            <el-option
              v-for="item in PROJECT_TYPE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="备注：">
          <el-input
            v-model="dialogForm.remarks"
            type="textarea"
            :rows="3"
            placeholder="请输入备注"
            maxlength="256"
          />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 220px;
}

.table-pagination {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--table-border);
}

.total-text {
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
