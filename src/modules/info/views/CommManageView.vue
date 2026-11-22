<script setup lang="ts">
/**
 * 消息管理视图（任务卡 T-0020，/info/commmanage）
 * 对照旧前端：src/views/info/comm/publish/Commmanage.vue:1-83（查询栏与表格）、
 * :91-99（paramData）、:166-175（消息状态选项）、:182-198（起止时间互校验）、
 * :218-241（分页查询）、:251-288（勾选）、:290-308（删除）、:339-369（详情跳转）
 * LI-088 落实：
 * - 搜索框与日期框回车绑定有效查询方法（旧 :20,31 绑定不存在的 search 方法，回车无响应）
 * - 清理重复声明的 checkedChange（旧 :251 与 :273 同名方法，后者覆盖前者）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageMsgApi, removeMsgApi, type MsgListItem } from '@/api/info'
import { getProcByWfInstIdApi } from '@/api/flow/task'
import { listUnreadMsgApi } from '@/api/msg'
import { buildCommMsgQuery, buildFlowMsgJumpUrl } from '../composables/infoCommPure'
import { toNumberOrZero } from '../composables/infoPure'
import { DEFAULT_MSG_QUERY, MSG_STATE_OPTIONS } from '../types'

const router = useRouter()

const loading = ref(false)
const msgLists = ref<MsgListItem[]>([])
const totalRows = ref(0)
const pages = ref(1)
const selectedRows = ref<MsgListItem[]>([])
const tableRef = ref<InstanceType<typeof OaTable> | null>(null)
const toPage = ref<number | string>('')

const param = reactive({ ...DEFAULT_MSG_QUERY })

/** 已勾选的消息 id（旧 msgIds） */
const msgIds = computed(() => selectedRows.value.map((row) => row.msgId ?? ''))

const isGoOk = computed(() => {
  const target = Number(toPage.value)
  return Number.isFinite(target) && target >= 1 && target <= pages.value
})

/** 起止时间互校验（旧 :182-198：开始不能晚于结束，结束不能早于开始） */
watch(
  () => param.startTime,
  (val) => {
    if (param.endTime === '' || !val) return
    if (String(val) > String(param.endTime)) {
      param.startTime = ''
      ElMessage.warning('开始时间不能晚于结束时间')
    }
  }
)

watch(
  () => param.endTime,
  (val) => {
    if (param.startTime === '' || !val) return
    if (String(val) < String(param.startTime)) {
      param.endTime = ''
      ElMessage.warning('结束时间不能早于开始时间')
    }
  }
)

/** 分页查询（旧 :223-241）：每次拉取前清空勾选（旧 :224 的 msgIds = []） */
async function getPageMsg(pageNo?: number) {
  // T-0062：对齐旧 Commmanage.vue:223-224，每次请求前清空选中行与表格勾选态，
  // 杜绝翻页/查询后旧勾选残留导致批量删除误删（范式同 MyProfileDetailView.vue:78-81）
  selectedRows.value = []
  tableRef.value?.clearSelection()
  if (pageNo) toPage.value = ''
  param.pageNo = pageNo || param.pageNo || 1
  loading.value = true
  try {
    const res = await pageMsgApi(buildCommMsgQuery(param))
    msgLists.value = Array.isArray(res?.list) ? res.list : []
    totalRows.value = toNumberOrZero(res?.total)
    pages.value = toNumberOrZero(res?.pages)
  } catch {
    msgLists.value = []
    totalRows.value = 0
    pages.value = 1
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  void getPageMsg(1)
}

function handleReset() {
  Object.assign(param, DEFAULT_MSG_QUERY)
  toPage.value = ''
  void getPageMsg(1)
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  toPage.value = ''
  void getPageMsg(params.pageNo)
}

function goToCurrPage() {
  if (!isGoOk.value) return
  void getPageMsg(Number(toPage.value))
}

function handleSelectionChange(selection: unknown[]) {
  selectedRows.value = selection as MsgListItem[]
}

/** 删除（旧 :290-308）：id 为 0 表示批量删除 */
async function deleteMsg(id: number | string) {
  // T-0062 铁律④：批量哨兵严格判 id === 0，严禁 Number(id) === 0
  // （后端 null -> "" 后空串会被 Number("") === 0 误判为批量删除）
  const isBatch = id === 0
  // 单条删除主键为空串/null/undefined 时直接早退，严禁弹确认框与发起请求
  if (!isBatch && (id === '' || id === null || id === undefined)) return
  const tipMsg = isBatch ? '您确认要删除选中的数据?' : '您确认要删除该条数据?'
  const ids = isBatch ? [...msgIds.value] : [id]
  if (isBatch && ids.length === 0) return

  try {
    await ElMessageBox.confirm(tipMsg, '提示', { type: 'warning' })
  } catch {
    return
  }

  try {
    await removeMsgApi(ids)
    ElMessage.success('删除成功！')
    selectedRows.value = []
    await getPageMsg(1)
  } catch {
    // 失败提示由 http 拦截器统一处理
  }
}

/** 详情跳转（旧 :339-369）：流程消息走流程地址，其余走寻呼详情 */
async function onScan(msg: MsgListItem) {
  if (Number(msg.msgType) === 2 && msg.wfInstId) {
    try {
      const row = await getProcByWfInstIdApi({ wfInstId: msg.wfInstId, msgId: msg.msgId ?? '' })
      const jumpUrl = buildFlowMsgJumpUrl(row)
      if (jumpUrl) {
        router.push({ path: jumpUrl })
      } else {
        router.push({ path: '/info/detail?msgId=' + msg.msgId })
      }
    } catch {
      router.push({ path: '/info/detail?msgId=' + msg.msgId })
    } finally {
      // 旧 :363-365 跳转后刷新未读（msgType 0 为 falsy，旧实现实际传空串）
      void listUnreadMsgApi('')
    }
    return
  }
  router.push({ path: '/info/detail?msgId=' + msg.msgId })
}

onMounted(() => {
  void getPageMsg()
})
</script>

<template>
  <div class="comm-manage-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="消息标题：">
        <el-input
          v-model="param.msgTitle"
          placeholder=""
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="发送人：">
        <el-input
          v-model="param.fromUserName"
          placeholder=""
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>

      <el-form-item label="消息状态：">
        <el-select v-model="param.msgState" placeholder="请选择消息状态" class="query-select">
          <el-option
            v-for="item in MSG_STATE_OPTIONS"
            :key="item.value"
            :label="item.text"
            :value="item.value"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="发布时间：">
        <el-date-picker
          v-model="param.startTime"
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
          v-model="param.endTime"
          type="date"
          placeholder="请选择结束时间"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          clearable
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      ref="tableRef"
      :list="msgLists"
      :total="totalRows"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      :show-pagination="false"
      row-key="msgId"
      @pagination-change="handlePaginationChange"
      @selection-change="handleSelectionChange"
    >
      <template #toolbar-left>
        <el-button type="danger" :disabled="msgIds.length === 0" @click="deleteMsg(0)">
          批量删除
        </el-button>
      </template>

      <el-table-column type="selection" width="50" align="center" />
      <el-table-column prop="msgTitle" label="标题" min-width="240" show-overflow-tooltip />
      <el-table-column prop="fromUserName" label="发送人" min-width="120" show-overflow-tooltip />
      <el-table-column prop="sendTime" label="发送时间" min-width="170" show-overflow-tooltip />

      <el-table-column label="操作" width="160" fixed="right">
        <template #default="{ row }">
          <el-button link type="danger" size="small" @click="deleteMsg(row.msgId)">删除</el-button>
          <el-button link type="success" size="small" @click="onScan(row)">详情</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <div class="page-jumper-bar">
      <el-pagination
        :current-page="param.pageNo"
        :page-size="param.pageSize"
        :total="totalRows"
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
      <span class="page-total">{{ param.pageSize }}条/页 | 共{{ totalRows || 0 }}条</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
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
