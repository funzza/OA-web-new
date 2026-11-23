<script setup lang="ts">
/**
 * 签章流程管理主视图（T-0029，/signatureManagement/SignFlowManage）
 * 对照旧前端：src/views/signatureManagement/SignFlowManage.vue:1-444 与 SignFlowDetailModal.vue
 * 落实 LI-104-②：关联 OA 流程跳转由纯函数剥离 '#' 前缀后走 router.resolve(path).href + window.open
 *   （旧 :428 硬编码 window.open('#' + flowPath + wfInstId)）；
 * 落实 LI-104-③：点击搜索时将 pageNo 重置为 1（旧 search 直接 getData 不重置页码）；
 * 差异说明：① 旧版无重置按钮（仅"搜索"），新实现按 W3-05 P2-2 补充标准 OaSearchBar 重置按钮，
 *             恢复默认五状态与当月时间范围并重新查询；
 *           ② 详情弹窗旧版先打开空窗再回填（isModalVisible 在 then 外置真），新实现等待详情返回后打开；
 *           ③ 催办/撤销成功后旧版 toast 800ms 再延迟 1s 刷新，新实现保留 1s 延迟刷新语义；
 *           ④ 附件预览/下载复用 src/api/file 链路（旧 util.previewFile/downLoadFile）
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import SignFlowDetailDialog from '../components/SignFlowDetailDialog.vue'
import {
  getSignFlowDetailApi,
  initiateSignRescissionApi,
  pageSignFlowApi,
  revokeSignFlowApi,
  urgeSignFlowApi,
  type SignFlowDetail,
  type SignFlowItem
} from '@/api/signature'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'
import { useAuthStore } from '@/stores/auth'
import {
  buildDefaultSignFlowQuery,
  buildSignFlowListParams,
  buildSignFlowPath,
  canRescindSignFlow,
  canUrgeOrRevokeSignFlow,
  normalizeHashPath,
  truncateText
} from '../composables/signaturePure'
import { SIGN_FLOW_STATUS_OPTIONS, type SignFlowQuery } from '../types'

const router = useRouter()
const authStore = useAuthStore()

/** 查询参数（对齐旧 SignFlowManage.vue:154-166 的 paramData：当月 1 日至当天、五状态全选） */
const query = reactive<SignFlowQuery>(buildDefaultSignFlowQuery())

const loading = ref(false)
const flowList = ref<SignFlowItem[]>([])
const total = ref(0)

/** 详情弹窗 */
const detailVisible = ref(false)
const currentDetail = ref<SignFlowDetail | null>(null)

async function loadData() {
  loading.value = true
  try {
    const res = await pageSignFlowApi(buildSignFlowListParams(query))
    flowList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 搜索：回第 1 页（LI-104-③；旧 :301-303 search 直接 getData 不重置页码） */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：恢复默认五状态、当月 1 日至当天范围与第 1 页并重新查询（W3-05 P2-2） */
function handleReset() {
  Object.assign(query, buildDefaultSignFlowQuery())
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/** 查看详情（旧 :305-313 showFlowDetail → POST /esignFlow/signFlowDetail；失败时不打开弹窗） */
async function handleViewDetail(row: SignFlowItem) {
  try {
    const detail = await getSignFlowDetailApi(row.flowId ?? '')
    currentDetail.value = typeof detail === 'object' && detail !== null ? detail : null
    detailVisible.value = true
  } catch {
    // 失败时不打开弹窗，错误提示由 http 统一拦截器弹出
  }
}

/** 催办（旧 :319-330 flowUrge：确认 → 接口 → toast → 延迟 1s 刷新） */
async function handleUrge(row: SignFlowItem) {
  try {
    await ElMessageBox.confirm('您确认要向该条流程签署方发送催签短信么？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await urgeSignFlowApi(row.flowId ?? '')
  } catch {
    // 失败时不提示成功、不刷新，错误提示由 http 统一拦截器弹出
    return
  }
  ElMessage.success('催签成功')
  setTimeout(() => {
    void loadData()
  }, 1000)
}

/** 撤销（旧 :332-346 flowRevoke：确认 → 接口 → toast → 延迟 1s 刷新） */
async function handleRevoke(row: SignFlowItem) {
  try {
    await ElMessageBox.confirm('您确认要撤销该条签署流程么？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  try {
    await revokeSignFlowApi(row.flowId ?? '')
  } catch {
    // 失败时不提示成功、不刷新，错误提示由 http 统一拦截器弹出
    return
  }
  ElMessage.success('撤销成功')
  setTimeout(() => {
    void loadData()
  }, 1000)
}

/** 发起解约（旧 :348-363 contractRescission：确认 → 接口 → window.open 解约签署地址） */
async function handleRescission(row: SignFlowItem) {
  try {
    await ElMessageBox.confirm(
      '您确认要解约该条合同么？ 确认后将为您跳转至e签宝平台签署解约协议。',
      '提示',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
  } catch {
    return
  }
  let rescissionUrl = ''
  try {
    const res = await initiateSignRescissionApi(row.flowId ?? '')
    rescissionUrl = res?.data?.rescissionUrl ?? ''
  } catch {
    // 失败时不跳转，错误提示由 http 统一拦截器弹出
    return
  }
  if (rescissionUrl) {
    window.open(rescissionUrl)
  } else {
    // 防御分支：接口成功但未返回解约地址时提示（旧版直接 window.open(undefined) 打开空白页）
    ElMessage.warning('未获取到解约签署地址，请稍后重试')
  }
}

/**
 * 查看关联 OA 流程（LI-104-②）
 * 旧 :416-429 showFlow 硬编码 window.open('#' + flowPath + wfInstId, '流程详情')；
 * 新实现先经纯函数映射路径并剥离前导 '#'，再以 router.resolve(normalized).href 跳转新窗口
 */
function handleOpenFlow(payload: { wfId: number | string; wfInstId: number | string }) {
  const normalized = normalizeHashPath(buildSignFlowPath(payload.wfId, payload.wfInstId))
  if (!normalized) return
  window.open(router.resolve(normalized).href, '流程详情')
}

/** 预览：已登录在线预览（旧 util.js:519-542 previewFile） */
function handlePreview(fileId: number | string) {
  const url = buildOnlinePreviewUrl({
    fileId,
    token: authStore.token,
    staffId: authStore.userInfo?.staffId,
    entId: authStore.userInfo?.entId
  })
  window.open(url, '_blank')
}

/** 下载：先取真实文件名，再走同源免登预览页（旧 util.js:468-485 downLoadFile） */
async function handleDownload(fileId: number | string) {
  let fileName = ''
  try {
    fileName = await getFileNameApi(fileId)
  } catch {
    fileName = ''
  }
  window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')
}

onMounted(() => {
  void loadData()
})
</script>

<template>
  <div class="sign-flow-manage-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="签署状态：">
        <el-checkbox-group v-model="query.signFlowStatus">
          <el-checkbox
            v-for="option in SIGN_FLOW_STATUS_OPTIONS"
            :key="option.value"
            :value="option.value"
          >
            {{ option.text }}
          </el-checkbox>
        </el-checkbox-group>
      </el-form-item>
      <el-form-item label="流程发起时间范围：">
        <el-date-picker
          v-model="query.signFlowStartTimeFrom"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择开始时间"
          clearable
          class="query-date"
        />
        <span class="range-sep">--</span>
        <el-date-picker
          v-model="query.signFlowStartTimeTo"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择结束时间"
          clearable
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="签署完成时间范围：">
        <el-date-picker
          v-model="query.signFlowFinishTimeFrom"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择开始时间"
          clearable
          class="query-datetime"
        />
        <span class="range-sep">--</span>
        <el-date-picker
          v-model="query.signFlowFinishTimeTo"
          type="datetime"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="选择结束时间"
          clearable
          class="query-datetime"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="flowList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="flowId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <div class="row-actions">
            <el-link type="primary" underline="never" @click="handleViewDetail(row)">查看</el-link>
            <el-link
              v-if="canUrgeOrRevokeSignFlow(row.flowStatus)"
              type="warning"
              underline="never"
              @click="handleUrge(row)"
            >
              催签
            </el-link>
            <el-link
              v-if="canUrgeOrRevokeSignFlow(row.flowStatus)"
              type="danger"
              underline="never"
              @click="handleRevoke(row)"
            >
              撤销
            </el-link>
            <el-link
              v-if="canRescindSignFlow(row.flowStatus)"
              type="danger"
              underline="never"
              @click="handleRescission(row)"
            >
              解约
            </el-link>
          </div>
        </template>
      </el-table-column>
      <el-table-column
        prop="flowStatusStr"
        label="签署流程状态"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column prop="flowType" label="签署类别" min-width="120" show-overflow-tooltip />
      <el-table-column prop="flowTitle" label="签署主题" min-width="220" show-overflow-tooltip />
      <el-table-column label="我方签章企业" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">{{ truncateText(row.orgInitiatorName, 12) }}</template>
      </el-table-column>
      <el-table-column
        prop="flowStartTime"
        label="发起时间"
        min-width="170"
        show-overflow-tooltip
      />
      <el-table-column prop="flowEndTime" label="完结时间" min-width="170" show-overflow-tooltip />
    </OaTable>

    <SignFlowDetailDialog
      v-model="detailVisible"
      :detail="currentDetail"
      @preview="handlePreview"
      @download="handleDownload"
      @open-flow="handleOpenFlow"
    />
  </div>
</template>

<style scoped lang="scss">
.query-date {
  width: 150px;
}

.query-datetime {
  width: 210px;
}

.range-sep {
  margin: 0 8px;
  color: var(--date-range-sep);
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px;
}
</style>
