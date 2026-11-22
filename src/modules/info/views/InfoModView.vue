<script setup lang="ts">
/**
 * 信息模板管理视图（任务卡 T-0020，/info/mod）
 * 对照旧前端：src/views/info/mod/Index.vue:1-105（列表与编辑双态）、:165-169（paramData）、
 * :206-222（列表加载）、:257-266（查询）、:267-282（新增/编辑）、
 * :283-298（勾选）、:300-319（删除）、:347-363（预览与保存）
 * 富文本统一使用 OaRichText（D6.1 / LI-034），编辑面板下沉至 InfoModEditPanel
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaTable from '@/components/table/OaTable.vue'
import { getInfoModApi, pageInfoModApi, removeInfoModApi, type InfoModItem } from '@/api/info'
import type { PageResult } from '@/types/api'
import { DEFAULT_INFO_MOD_QUERY } from '../types'
import InfoModEditPanel from '../components/InfoModEditPanel.vue'

const router = useRouter()

const loading = ref(false)
const removing = ref(false)
const isEdit = ref(false)
const infoPageMod = ref<PageResult<InfoModItem>>({ list: [], total: 0, pageSize: 10, pages: 0 })
const selectedRows = ref<InfoModItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
const toPage = ref<number | string>('')
const currRowMod = ref<InfoModItem>({ attachs: [] })

const param = reactive({ ...DEFAULT_INFO_MOD_QUERY })

/** 已勾选的模板 id（旧 infoModIds） */
const infoModIds = computed(() => selectedRows.value.map((row) => row.infoModId ?? ''))

const isGoOk = computed(() => {
  const target = Number(toPage.value)
  return Number.isFinite(target) && target >= 1 && target <= (infoPageMod.value.pages || 0)
})

async function getList() {
  // T-0062：对齐旧 mod/Index.vue:210-211，每次拉取前清空选中行与表格勾选态，
  // 杜绝翻页/查询后旧勾选残留导致批量删除误删（范式同 MyProfileDetailView.vue:78-81）
  selectedRows.value = []
  tableRef.value?.clearSelection()
  loading.value = true
  try {
    const res = await pageInfoModApi({ ...param })
    infoPageMod.value = res ?? { list: [], total: 0, pageSize: 10, pages: 0 }
  } catch {
    infoPageMod.value = { list: [], total: 0, pageSize: 10, pages: 0 }
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  param.pageNo = 1
  toPage.value = ''
  void getList()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  toPage.value = ''
  void getList()
}

function goToCurrPage() {
  if (!isGoOk.value) return
  param.pageNo = Number(toPage.value)
  void getList()
}

function handleSelectionChange(selection: unknown[]) {
  selectedRows.value = selection as InfoModItem[]
}

/** 新增（旧 :268-273） */
function onAdd() {
  currRowMod.value = { attachs: [] }
  isEdit.value = true
}

/** 编辑（旧 :275-281） */
async function onEdit(infoModId: number | string | undefined) {
  isEdit.value = true
  try {
    const res = await getInfoModApi(infoModId ?? '')
    currRowMod.value = {
      ...(res ?? {}),
      attachs: Array.isArray(res?.attachs) ? res.attachs : []
    }
  } catch {
    currRowMod.value = { attachs: [] }
  }
}

/** 预览（旧 :347-349） */
function onScan(infoModId: number | string | undefined) {
  router.push({ path: '/info/detail', query: { infoModId: String(infoModId ?? '') } })
}

/** 删除（旧 :300-319）：id 为 0 表示批量删除 */
async function onDelete(id: number | string) {
  // T-0062 铁律④：批量哨兵严格判 id === 0，严禁 Number(id) === 0
  // （后端 null -> "" 后空串会被 Number("") === 0 误判为批量删除）
  const isBatch = id === 0
  // 单条删除主键为空串/null/undefined 时直接早退，严禁弹确认框与发起请求
  if (!isBatch && (id === '' || id === null || id === undefined)) return
  const tipMsg = isBatch ? '您确认要删除选中的数据?' : '您确认要删除该条数据?'
  const ids = isBatch ? [...infoModIds.value] : [id]
  if (isBatch && ids.length === 0) return

  try {
    await ElMessageBox.confirm(tipMsg, '提示', { type: 'warning' })
  } catch {
    return
  }

  removing.value = true
  try {
    await removeInfoModApi(ids)
    ElMessage.success('删除成功！')
    param.pageNo = 1
    selectedRows.value = []
    await getList()
  } catch {
    // 失败提示由 http 拦截器统一处理
  } finally {
    removing.value = false
  }
}

/** 编辑面板保存 / 删除成功（旧 :350-363 后回到列表） */
function handlePanelSaved() {
  isEdit.value = false
  void getList()
}

function handlePanelRemoved() {
  // T-0062 铁律④：infoModId 缺失时传空串，由 onDelete 的单条主键早退拦截，
  // 严禁传 0（旧实现的 ?? 0 会把空主键误送进批量删除分支）
  void onDelete(currRowMod.value.infoModId ?? '')
}

function handlePanelCancel() {
  isEdit.value = false
}

onMounted(() => {
  void getList()
})
</script>

<template>
  <div class="info-mod-view">
    <template v-if="!isEdit">
      <div class="list-toolbar">
        <el-button type="success" @click="onAdd">添加</el-button>
        <div class="search-box">
          <el-input
            v-model="param.modName"
            placeholder="请输入模板名称关键字搜索.."
            clearable
            class="search-input"
            @keyup.enter="handleSearch"
          />
          <el-button type="primary" @click="handleSearch">查询</el-button>
        </div>
      </div>

      <OaTable
        ref="tableRef"
        :list="infoPageMod.list"
        :total="infoPageMod.total || 0"
        :loading="loading"
        :page-no="param.pageNo"
        :page-size="param.pageSize"
        :show-pagination="false"
        row-key="infoModId"
        @pagination-change="handlePaginationChange"
        @selection-change="handleSelectionChange"
      >
        <template #toolbar-left>
          <el-button type="danger" :disabled="infoModIds.length === 0" @click="onDelete(0)">
            批量删除
          </el-button>
        </template>

        <el-table-column type="selection" width="50" align="center" />
        <el-table-column prop="modName" label="模板名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="modDesc" label="模板描述" min-width="240" show-overflow-tooltip />
        <el-table-column prop="createTime" label="修改时间" min-width="170" show-overflow-tooltip />

        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="danger" size="small" @click="onDelete(row.infoModId)"
              >删除</el-button
            >
            <el-button link type="primary" size="small" @click="onEdit(row.infoModId)"
              >编辑</el-button
            >
            <el-button link type="success" size="small" @click="onScan(row.infoModId)"
              >预览</el-button
            >
          </template>
        </el-table-column>
      </OaTable>

      <div class="page-jumper-bar">
        <el-pagination
          :current-page="param.pageNo"
          :page-size="param.pageSize"
          :total="infoPageMod.total || 0"
          layout="prev, pager, next"
          background
          prev-text="上页"
          next-text="下页"
          @current-change="
            (val: number) => handlePaginationChange({ pageNo: val, pageSize: param.pageSize })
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
        <span class="page-total"
          >{{ param.pageSize }}条/页 | 共 {{ infoPageMod.total || 0 }} 条</span
        >
      </div>
    </template>

    <InfoModEditPanel
      v-else
      :mod="currRowMod"
      :removing="removing"
      @saved="handlePanelSaved"
      @removed="handlePanelRemoved"
      @cancel="handlePanelCancel"
    />
  </div>
</template>

<style scoped lang="scss">
.list-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-input {
  width: 260px;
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
