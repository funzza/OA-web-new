<script setup lang="ts">
/**
 * 发文字号管理视图（任务卡 T-0020，/info/officialDocument）
 * 对照旧前端：src/views/info/officialDocument/officialDocument.vue:1-67（工具栏与表格）、
 * :150-162（初始化）、:164-168（添加）、:246-262（列表查询与企业名称兜底）、
 * :263-274（删除）、:275-284（编辑回填）、:285-293（顺序号归零）
 * LI-088 落实：
 * - 新增/修改弹窗校验未通过必须 return 拦截提交（见 OfficialWordDialog，旧 :182-188 漏写 return）
 * - 编辑按钮改用编辑样式图标（旧 :26 误用删除样式 fa-trash）
 * - 补齐表格分页支持（旧 :246-253 固定 pageNo=1/pageSize=10，无分页器）
 */
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { EditPen, Plus } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  makeZeroOfficialWordApi,
  pageOfficialWordApi,
  removeOfficialWordApi,
  type OfficialWordItem
} from '@/api/info'
import { resolveOfficialWordOrgName, toNumberOrZero } from '../composables/infoPure'
import { DEFAULT_OFFICIAL_WORD_QUERY } from '../types'
import OfficialWordDialog from '../components/OfficialWordDialog.vue'

const loading = ref(false)
const dialogVisible = ref(false)
const currentRow = ref<OfficialWordItem | null>(null)
const wordList = ref<OfficialWordItem[]>([])
const total = ref(0)

const query = reactive({ ...DEFAULT_OFFICIAL_WORD_QUERY })

/** 机关名称展示：orgId == 0 时兜底企业名称（旧 :255-260） */
function orgNameText(row: OfficialWordItem): string {
  return resolveOfficialWordOrgName(row.orgId, row.orgName)
}

async function getWord() {
  loading.value = true
  try {
    const res = await pageOfficialWordApi({ ...query })
    const pageInfo = res?.pageInfo
    wordList.value = Array.isArray(pageInfo?.list) ? pageInfo.list : []
    total.value = toNumberOrZero(pageInfo?.total)
  } catch {
    wordList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  const sizeChanged = params.pageSize !== query.pageSize
  query.pageNo = sizeChanged ? 1 : params.pageNo
  query.pageSize = params.pageSize
  void getWord()
}

/** 添加（旧 :164-168） */
function onAddWord() {
  currentRow.value = null
  dialogVisible.value = true
}

/** 编辑（旧 :275-284）：回填当前行 */
function onEditWord(row: OfficialWordItem) {
  currentRow.value = row
  dialogVisible.value = true
}

/** 删除（旧 :263-274） */
async function removeWord(row: OfficialWordItem) {
  try {
    await ElMessageBox.confirm('您确认删除该代字记录嘛？', '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await removeOfficialWordApi(row.seqId ?? '')
    ElMessage.success('删除成功')
    await getWord()
  } catch {
    // 失败提示由 http 拦截器统一处理
  }
}

/** 顺序号批量归零（旧 :285-293） */
async function makeZeroSerial() {
  try {
    await ElMessageBox.confirm('所有顺序号都会归零!', '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await makeZeroOfficialWordApi()
    ElMessage.success('顺序号重置成功')
    await getWord()
  } catch {
    // 失败提示由 http 拦截器统一处理
  }
}

function handleDialogSaved() {
  void getWord()
}

onMounted(() => {
  void getWord()
})
</script>

<template>
  <div class="official-document-view">
    <div class="toolbar-card">
      <el-button type="primary" :icon="Plus" @click="onAddWord">添加机关代字</el-button>
      <el-button type="warning" plain @click="makeZeroSerial">重置顺序号</el-button>
    </div>

    <OaTable
      :list="wordList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="seqId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column label="机关名称" min-width="260" show-overflow-tooltip>
        <template #default="{ row }">
          {{ orgNameText(row) }}
        </template>
      </el-table-column>

      <el-table-column prop="word" label="机关代字" min-width="160" show-overflow-tooltip />

      <el-table-column prop="serial" label="顺序号" min-width="120" align="center" />

      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" size="small" :icon="EditPen" @click="onEditWord(row)">
            编辑
          </el-button>
          <el-button link type="danger" size="small" @click="removeWord(row)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <OfficialWordDialog v-model="dialogVisible" :row="currentRow" @saved="handleDialogSaved" />
  </div>
</template>

<style scoped lang="scss">
.toolbar-card {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
</style>
