<script setup lang="ts">
/**
 * 签章记录主视图（T-0029，/signatureManagement/SignRecord）
 * 对照旧前端：src/views/signatureManagement/SignRecord.vue:1-353
 * 落实 LI-104-②：关联流程名称点击改走 router.push(buildSignFlowPath(...))（旧为 $router.push 裸串，
 *   无匹配映射时旧代码会跳转数字路径落入 404，新实现守卫不跳转）；
 * 落实 LI-104-③：点击查询/重置时将 pageNo 重置为 1（旧 getData/resetData 不重置页码）；
 * 查询交互：旧版查询/重置按钮即时触发，新实现按仓库标准模式统一为 OaSearchBar（placeholder 与筛选项全保留）；
 * 附件预览/下载：复用 src/api/file 在线预览与免登下载链路（旧 util.previewFile/downLoadFile）
 */
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import AttachFileListDialog from '../components/AttachFileListDialog.vue'
import {
  listOrgApi,
  pageSignRecordApi,
  type OrgIdAndNameItem,
  type SignAttachItem,
  type SignRecordItem
} from '@/api/signature'
import { buildNotLoginFilePreviewHashUrl, buildOnlinePreviewUrl, getFileNameApi } from '@/api/file'
import { useAuthStore } from '@/stores/auth'
import { buildSignFlowPath, buildSignRecordQuery, truncateText } from '../composables/signaturePure'
import { CONTRACT_CATEGORY_OPTIONS, CONTRACT_WF_ID_LIST, DEFAULT_SIGN_RECORD_QUERY } from '../types'

const router = useRouter()
const authStore = useAuthStore()

/** 查询参数（对齐旧 SignRecord.vue:142-155 的 paramData） */
const query = reactive({ ...DEFAULT_SIGN_RECORD_QUERY })

const loading = ref(false)
const recordList = ref<SignRecordItem[]>([])
const total = ref(0)
const orgList = ref<OrgIdAndNameItem[]>([])

/** 附件弹窗（旧 :116-134 的两个 b-modal） */
const originalDialogVisible = ref(false)
const signedDialogVisible = ref(false)
const originalFiles = ref<SignAttachItem[]>([])
const signedFiles = ref<SignAttachItem[]>([])

async function loadData() {
  loading.value = true
  try {
    const res = await pageSignRecordApi(buildSignRecordQuery(query))
    // 铁律④：后端 null→"" 后 list 可能是空串/undefined，Array.isArray 显式守卫后渲染空列表
    recordList.value = Array.isArray(res.list) ? res.list : []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

/** 机构下拉（旧 :334-338 getOrgList → GET /sm/org/listOrg） */
async function loadOrgList() {
  orgList.value = await listOrgApi()
}

/** 查询：回第 1 页（LI-104-③） */
function handleSearch() {
  query.pageNo = 1
  void loadData()
}

/** 重置：完整回空筛选条件并回第 1 页 */
function handleReset() {
  Object.assign(query, DEFAULT_SIGN_RECORD_QUERY)
  void loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  void loadData()
}

/**
 * 查看关联 OA 流程（LI-104-②）
 * 旧 :297-311 仅映射 8 个合同类 wfId，无匹配时 push 拼接出的数字路径；新实现无匹配不跳转
 */
function handleViewFlow(row: SignRecordItem) {
  const path = buildSignFlowPath(row.wfId, row.wfInstId)
  if (!path) return
  void router.push(path)
}

/** 查看原件列表（旧 :314-317；铁律④：附件列表经 Array.isArray 守卫，空串降级为空列表） */
function handleViewOriginal(row: SignRecordItem) {
  originalFiles.value = Array.isArray(row.originalAttachList) ? row.originalAttachList : []
  originalDialogVisible.value = true
}

/** 查看已签署文件列表（旧 :318-321；铁律④：附件列表经 Array.isArray 守卫，空串降级为空列表） */
function handleViewSigned(row: SignRecordItem) {
  signedFiles.value = Array.isArray(row.signedAttachList) ? row.signedAttachList : []
  signedDialogVisible.value = true
}

/** 预览：已登录在线预览（旧 :328-332 onPreview → 旧 util.js:519-542 previewFile） */
function handlePreview(fileId: number | string) {
  const url = buildOnlinePreviewUrl({
    fileId,
    token: authStore.token,
    staffId: authStore.userInfo?.staffId,
    entId: authStore.userInfo?.entId
  })
  window.open(url, '_blank')
}

/** 下载：先取真实文件名，再走同源免登预览页（旧 :324-326 onDownload → 旧 util.js:468-485 downLoadFile） */
async function handleDownload(fileId: number | string) {
  let fileName = ''
  try {
    fileName = await getFileNameApi(fileId)
  } catch {
    // 与旧 util.js:474-482 一致：取名称失败时回退空串，仍打开预览页
    fileName = ''
  }
  window.open(buildNotLoginFilePreviewHashUrl(fileId, fileName), '_blank')
}

onMounted(() => {
  void loadData()
  void loadOrgList()
})
</script>

<template>
  <div class="sign-record-view">
    <OaSearchBar :search-loading="loading" @search="handleSearch" @reset="handleReset">
      <el-form-item label="签章申请人：">
        <el-input
          v-model.trim="query.createName"
          placeholder="签章申请人"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="申请人所属部门：">
        <el-select
          v-model="query.createOrgId"
          placeholder="请选择部门"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in orgList"
            :key="String(item.orgId)"
            :label="item.orgName"
            :value="item.orgId ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="关联流程类别：">
        <el-select v-model="query.wfId" placeholder="请选择流程类别" clearable class="query-select">
          <el-option
            v-for="item in CONTRACT_WF_ID_LIST"
            :key="String(item.wfId)"
            :label="item.wfName"
            :value="item.wfId"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="关联流程名称：">
        <el-input
          v-model.trim="query.wfInstName"
          placeholder="关联流程名称"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="关联项目名称：">
        <el-input
          v-model.trim="query.projectName"
          placeholder="关联项目名称"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="合同类别：">
        <el-select
          v-model="query.contractCategory"
          placeholder="请选择合同类别"
          clearable
          class="query-select"
        >
          <el-option
            v-for="item in CONTRACT_CATEGORY_OPTIONS"
            :key="item"
            :label="item"
            :value="item"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="合同名称：">
        <el-input
          v-model.trim="query.contractName"
          placeholder="合同名称"
          clearable
          class="query-input"
        />
      </el-form-item>
      <el-form-item label="申请时间：">
        <el-date-picker
          v-model="query.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="开始日期"
          clearable
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="至：">
        <el-date-picker
          v-model="query.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="结束日期"
          clearable
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="recordList"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="wfInstId"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column type="index" label="序号" width="60" align="center" />
      <el-table-column
        prop="createManName"
        label="签章申请人"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column
        prop="createOrgName"
        label="申请部门"
        min-width="110"
        show-overflow-tooltip
      />
      <el-table-column prop="wfType" label="关联流程类别" min-width="120" show-overflow-tooltip />
      <el-table-column label="关联流程名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="handleViewFlow(row)">
            {{ truncateText(row.wfInstName, 12) }}
          </el-link>
        </template>
      </el-table-column>
      <el-table-column label="关联项目名称" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ row.projectName ? truncateText(row.projectName, 12) : '/' }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="contractCategoryName"
        label="合同类别"
        min-width="95"
        show-overflow-tooltip
      />
      <el-table-column prop="contractName" label="合同名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="createTime" label="申请日期" min-width="155" show-overflow-tooltip />
      <el-table-column prop="signFileNum" label="签章文件数量" min-width="110" align="center" />
      <el-table-column label="原件" width="72" align="center" fixed="right">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="handleViewOriginal(row)">查看</el-link>
        </template>
      </el-table-column>
      <el-table-column label="已签章文件" width="100" align="center" fixed="right">
        <template #default="{ row }">
          <el-link type="primary" underline="never" @click="handleViewSigned(row)">查看</el-link>
        </template>
      </el-table-column>
    </OaTable>

    <AttachFileListDialog
      v-model="originalDialogVisible"
      title="原件列表"
      :files="originalFiles"
      @preview="handlePreview"
      @download="handleDownload"
    />
    <AttachFileListDialog
      v-model="signedDialogVisible"
      title="已签署文件列表"
      :files="signedFiles"
      @preview="handlePreview"
      @download="handleDownload"
    />
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 190px;
}

.query-date {
  width: 150px;
}
</style>
