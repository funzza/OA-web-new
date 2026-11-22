<script setup lang="ts">
/**
 * 信息管理视图（任务卡 T-0020，/info/manage）
 * 对照旧前端：src/views/info/manage/Index.vue:1-104（查询栏与表格）、:109-118（paramData）、
 * :179-194（起止时间互校验）、:223-304（加载/重置/勾选/删除/修改/详情）
 * 说明：
 * - 旧代码「重要程度」筛选项被整段注释（:18-26），属死代码不迁移；
 * - 旧「发布日期」列渲染 createTime（:69 slot），新实现保持列语义不变；
 * - startTime/endTime 按旧契约传 'YYYY-MM-DD'（:227-228 formatTime）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { getSmDictValByKeyCodeApi } from '@/api/sys/dict'
import { pageInfoApi, removeInfoApi, type InfoListItem } from '@/api/info'
import type { PageResult } from '@/types/api'
import { buildInfoListQuery, toDictOptions } from '../composables/infoPure'
import { DEFAULT_INFO_MANAGE_QUERY, type InfoDictOption } from '../types'

const router = useRouter()

const loading = ref(false)
const infoPage = ref<PageResult<InfoListItem>>({ list: [], total: 0, pageSize: 10, pages: 0 })
const selectedRows = ref<InfoListItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
const toPage = ref<number | string>('')
/** 信息类别字典（GET /sm/dict/getDictValByKeyCode?keyCode=infoBigCate，旧 :215-217） */
const bigCateDict = ref<InfoDictOption[]>([])

const query = reactive({ ...DEFAULT_INFO_MANAGE_QUERY })

/** 已勾选的信息 id（旧 infoIds） */
const infoIds = computed(() => selectedRows.value.map((row) => row.infoId ?? ''))

const isGoOk = computed(() => {
  const target = Number(toPage.value)
  return Number.isFinite(target) && target >= 1 && target <= (infoPage.value.pages || 0)
})

/**
 * 起止时间互校验（T-0062 补齐，旧 :179-194：开始不能晚于结束，结束不能早于开始）
 * 范式与 CommManageView.vue:42-63 完全一致：另一端非空且区间倒置时清空当前字段并警告
 */
watch(
  () => query.startTime,
  (val) => {
    if (query.endTime === '' || !val) return
    if (String(val) > String(query.endTime)) {
      query.startTime = ''
      ElMessage.warning('开始时间不能晚于结束时间')
    }
  }
)

watch(
  () => query.endTime,
  (val) => {
    if (query.startTime === '' || !val) return
    if (String(val) < String(query.startTime)) {
      query.endTime = ''
      ElMessage.warning('结束时间不能早于开始时间')
    }
  }
)

/** 拉取信息列表（旧 :223-235）：每次拉取前清空勾选（旧 :224 的 infoIds = []） */
async function loadData() {
  // T-0062：对齐旧 manage/Index.vue:223-224，每次请求前清空选中行与表格勾选态，
  // 杜绝翻页/查询后旧勾选残留导致批量删除误删（范式同 MyProfileDetailView.vue:78-81）
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageInfoApi(buildInfoListQuery(query, 'manage'))
    infoPage.value = res ?? { list: [], total: 0, pageSize: 10, pages: 0 }
  } catch {
    infoPage.value = { list: [], total: 0, pageSize: 10, pages: 0 }
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  query.pageNo = 1
  toPage.value = ''
  void loadData()
}

/** 拉取信息类别字典（旧 :215-217，失败时保持空字典） */
async function loadBigCateDict() {
  try {
    const res = await getSmDictValByKeyCodeApi('infoBigCate')
    bigCateDict.value = toDictOptions(res)
  } catch {
    bigCateDict.value = []
  }
}

function handleReset() {
  Object.assign(query, DEFAULT_INFO_MANAGE_QUERY)
  toPage.value = ''
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  toPage.value = ''
  void loadData()
}

function goToCurrPage() {
  if (!isGoOk.value) return
  query.pageNo = Number(toPage.value)
  void loadData()
}

function handleSelectionChange(selection: unknown[]) {
  selectedRows.value = selection as InfoListItem[]
}

function onUpdate(wfInstId: number | string | undefined) {
  router.push({ path: '/info/update', query: { wfInstId: String(wfInstId ?? '') } })
}

function onScan(wfInstId: number | string | undefined) {
  router.push({ path: '/info/detail', query: { wfInstId: String(wfInstId ?? '') } })
}

/**
 * 删除信息（旧 :282-301）
 * id 为 0 表示批量删除已勾选数据，否则删除单条；确认后回第 1 页并清空勾选
 */
async function onDelete(id: number | string) {
  // T-0062 铁律④：批量哨兵严格判 id === 0，严禁 Number(id) === 0
  // （后端 null -> "" 后空串会被 Number("") === 0 误判为批量删除）
  const isBatch = id === 0
  // 单条删除主键为空串/null/undefined 时直接早退，严禁弹确认框与发起请求
  if (!isBatch && (id === '' || id === null || id === undefined)) return
  const tipMsg = isBatch ? '您确认要删除选中的数据?' : '您确认要删除该条数据?'
  const ids = isBatch ? [...infoIds.value] : [id]
  if (isBatch && ids.length === 0) return

  try {
    await ElMessageBox.confirm(tipMsg, '提示', { type: 'warning' })
  } catch {
    return
  }

  try {
    await removeInfoApi(ids)
    ElMessage.success('删除成功！')
    query.pageNo = 1
    selectedRows.value = []
    await loadData()
  } catch {
    // 失败提示由 http 拦截器统一处理
  }
}

onMounted(() => {
  void loadBigCateDict()
  void loadData()
})
</script>

<template>
  <div class="info-manage-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="发布时间：">
        <el-date-picker
          v-model="query.startTime"
          type="date"
          placeholder="请选择开始时间"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>

      <el-form-item label="至：">
        <el-date-picker
          v-model="query.endTime"
          type="date"
          placeholder="请选择结束时间"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>

      <el-form-item label="信息标题：">
        <el-input
          v-model="query.infoTitle"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="发布人：">
        <el-input
          v-model="query.issueManName"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="信息类别：">
        <el-select
          v-model="query.bigCate"
          placeholder="请选择信息类别"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in bigCateDict"
            :key="String(item.keyValue)"
            :label="item.valueName"
            :value="item.keyValue"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="infoPage.list"
      :total="infoPage.total || 0"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      :show-pagination="false"
      row-key="infoId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <el-button type="danger" :disabled="infoIds.length === 0" @click="onDelete(0)">
          批量删除
        </el-button>
      </template>

      <el-table-column type="selection" width="50" align="center" />

      <el-table-column label="标题" min-width="220" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="title-link" @click="onScan(row.wfInstId)">{{ row.infoTitle }}</span>
        </template>
      </el-table-column>

      <!-- 旧列名为「发布日期」，实际渲染 createTime（manage/Index.vue:69） -->
      <el-table-column prop="createTime" label="发布日期" min-width="170" show-overflow-tooltip />

      <el-table-column prop="issueManName" label="发布人" min-width="120" show-overflow-tooltip />

      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" @click="onUpdate(row.wfInstId)"
            >修改</el-button
          >
          <el-button link type="danger" size="small" @click="onDelete(row.infoId)">删除</el-button>
          <el-button link type="success" size="small" @click="onScan(row.wfInstId)">详情</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <div class="page-jumper-bar">
      <el-pagination
        :current-page="query.pageNo"
        :page-size="query.pageSize"
        :total="infoPage.total || 0"
        layout="prev, pager, next"
        background
        prev-text="上页"
        next-text="下页"
        @current-change="
          (val: number) => handlePaginationChange({ pageNo: val, pageSize: query.pageSize })
        "
      />
      <div class="page-jumper">
        <el-input v-model="toPage" type="number" placeholder="页码" class="to-page-input" />
        <el-button
          type="primary"
          :disabled="!isGoOk"
          :title="isGoOk ? `跳转至第${toPage}页` : '页码范围超出'"
          @click="goToCurrPage"
        >
          跳转
        </el-button>
      </div>
      <span class="page-total">{{ query.pageSize }}条/页 | 共 {{ infoPage.total || 0 }} 条</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.info-manage-view {
  :deep(.query-input) {
    width: 180px;
  }

  :deep(.query-select) {
    width: 150px;
  }

  :deep(.query-date.el-date-editor) {
    --el-date-editor-width: 160px;
    width: 160px;
  }
}

.title-link {
  color: var(--blue);
  cursor: pointer;
}

.page-jumper-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 16px;
}

.page-jumper {
  display: flex;
  align-items: center;
  gap: 8px;
}

.to-page-input {
  width: 90px;
}

.page-total {
  margin-left: auto;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
