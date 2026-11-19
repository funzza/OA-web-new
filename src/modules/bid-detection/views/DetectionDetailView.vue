<script setup lang="ts">
/**
 * 检测业务详情主视图（T-0030，/detectionServiceManagement/detail）
 * 对照旧前端：src/views/detectionServiceManagement/detail.vue:1-425
 * - 初始化：仅当 query.wfInstId 存在时并发加载项目详情、科目列表、报告明细列表（旧 :303-312）
 * - 项目基本信息：GET /busi/lab/getDetail?wfInstId=（旧 :314-331）
 * - 检测科目：POST /busi/lab/getSubjectList（旧 :346-357，projectId 实传 wfInstId）
 * - 报告明细：POST /busi/lab/subjectReport/getReportDetailList（旧 :333-344）
 * - 报告用印记录：POST /busi/lab/subjectReport/getReportList（旧 :359-376）
 * - 报告附件：GET /busi/lab/subjectReport/getAttach?wfInstId=（旧 :388-395）
 * - 结束科目：GET /busi/lab/subjectReport/finishSubject?subjectId=（旧 :396-407）
 * - 铁律5：同路由 ?wfInstId= 切换（SPA 不重筑组件）必须全字段重置后按新项目重载，
 *   严禁残留上一条项目的表单 / 科目 / 报告 / 附件 / 面板态
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import DetectionSubjectPanel from '../components/DetectionSubjectPanel.vue'
import DetectionReportPanel from '../components/DetectionReportPanel.vue'
import DetectionAttachDialog from '../components/DetectionAttachDialog.vue'
import {
  finishSubjectApi,
  getLabDetailApi,
  getLabSubjectListApi,
  getReportAttachApi,
  getReportDetailListApi,
  getReportListApi,
  type BidDetectionFileItem,
  type LabCcDetail,
  type LabCcSubjectItem,
  type LabCcSubjectReportItem
} from '@/api/bid-detection'
import { createDetectionDetailForm, type DetectionDetailForm } from '../types'
import { formatDateText } from '../composables/useBidDetectionPure'
import {
  buildDetectionSubjectQuery,
  buildFinishSubjectConfirmMessage,
  buildReportDetailQuery,
  buildReportListQuery,
  pickIdValue,
  toRecordList
} from '../composables/detectionPure'
import { useBidFileActions } from '../composables/useBidFileActions'

const route = useRoute()
const { preview, download } = useBidFileActions()

/** 旧 init 仅在有 wfInstId 时发起请求（detail.vue:305-311）；计算属性感知同路由 query 切换 */
const wfInstId = computed(() => (route.query.wfInstId ? String(route.query.wfInstId) : ''))

const form = reactive<DetectionDetailForm>(createDetectionDetailForm())
const attachList = ref<BidDetectionFileItem[]>([])
const subjectList = ref<LabCcSubjectItem[]>([])
const reportList = ref<LabCcSubjectReportItem[]>([])
const loading = reactive({ detail: false, subject: false, report: false })

/** 面板切换（旧 :292-293 初值：显示检测范围） */
const showSubject = ref(true)
const showReport = ref(false)

/** 报告附件弹窗（旧 :294-295） */
const attachDialog = reactive({ visible: false, list: [] as BidDetectionFileItem[] })

/** 字符串化后端值 */
function toText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

/**
 * 全量重置（铁律5：弹窗重开与路由切换严禁 Object.assign 局部覆盖残留）
 * createDetectionDetailForm() 重建全部表单字段，子表 / 附件 / 面板态 / 加载态一并清零
 */
function resetDetailState() {
  Object.assign(form, createDetectionDetailForm())
  attachList.value = []
  subjectList.value = []
  reportList.value = []
  loading.detail = false
  loading.subject = false
  loading.report = false
  showSubject.value = true
  showReport.value = false
  attachDialog.visible = false
  attachDialog.list = []
}

/** 项目详情回填（旧 :314-331） */
function applyDetail(detail: LabCcDetail) {
  form.projectName = toText(detail.projectName)
  form.projectAddr = toText(detail.projectAddr)
  form.totalServiceFee = toText(detail.totalServiceFee)
  form.payType = toText(detail.payType)
  form.contractTypeName = toText(detail.contractTypeName)
  form.projectLeader = toText(detail.projectLeader)
  form.projectContents = toText(detail.projectContents)
  form.dateContract = formatDateText(detail.dateContract)
  attachList.value = Array.isArray(detail.attaches) ? detail.attaches : []
}

/** 加载项目详情 */
async function getProjectDetail() {
  loading.detail = true
  try {
    const detail = await getLabDetailApi(wfInstId.value)
    applyDetail(detail || {})
  } catch {
    // 错误提示由 http 统一拦截器弹出
  } finally {
    loading.detail = false
  }
}

/** 加载检测科目列表 */
async function getSubjectList() {
  loading.subject = true
  try {
    const res = await getLabSubjectListApi(buildDetectionSubjectQuery(wfInstId.value))
    subjectList.value = toRecordList(res.list)
  } catch {
    subjectList.value = []
  } finally {
    loading.subject = false
  }
}

/** 加载项目维度报告明细列表（旧 getReportList，detail.vue:333-344） */
async function loadDetailReports() {
  loading.report = true
  try {
    const res = await getReportDetailListApi(buildReportDetailQuery(wfInstId.value))
    reportList.value = toRecordList(res.list)
  } catch {
    reportList.value = []
  } finally {
    loading.report = false
  }
}

/** 查看指定科目的报告用印记录（旧 :359-376 getSubjectReport） */
async function getSubjectReport(subjectId: number | string) {
  loading.report = true
  try {
    const res = await getReportListApi(buildReportListQuery(subjectId))
    reportList.value = toRecordList(res.list)
    showReport.value = true
    showSubject.value = false
  } catch {
    reportList.value = []
  } finally {
    loading.report = false
  }
}

/** 切换到报告面板（旧 :378-381 showReportList：不重新请求） */
function showReportList() {
  showReport.value = true
  showSubject.value = false
}

/** 切换到科目面板（旧 :382-386 showSubjectList：重载项目维度报告明细） */
async function showSubjectList() {
  await loadDetailReports()
  showSubject.value = true
  showReport.value = false
}

/** 查看报告附件（旧 :388-395 getAttach） */
async function getAttach(row: LabCcSubjectReportItem) {
  // 主键判空：后端 Jackson2Object 把 null 序列化为空串，空值不开弹窗
  const targetWfInstId = pickIdValue(row.wfInstId)
  if (targetWfInstId === null) return
  // 先清空：请求失败也不残留上一条报告的附件列表
  attachDialog.list = []
  try {
    const list = await getReportAttachApi(targetWfInstId)
    attachDialog.list = toRecordList(list)
    attachDialog.visible = true
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 结束科目（旧 :396-407 finishSubject） */
async function finishSubject(row: LabCcSubjectItem) {
  // 主键判空：空值不下发完结请求
  const subjectId = pickIdValue(row.seqId)
  if (subjectId === null) return
  const message = buildFinishSubjectConfirmMessage(row.reportState)
  try {
    await ElMessageBox.confirm(message, '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await finishSubjectApi(subjectId)
    await getSubjectList()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 附件预览（空 fileId 不下发，useBidFileActions 内部同款判空） */
function previewAttach(item: BidDetectionFileItem) {
  const fileId = pickIdValue(item.fileId)
  if (fileId === null) return
  preview(fileId)
}

/** 附件下载（空 fileId 不下发，useBidFileActions 内部同款判空） */
function downloadAttach(item: BidDetectionFileItem) {
  const fileId = pickIdValue(item.fileId)
  if (fileId === null) return
  download(fileId)
}

/**
 * 路由 ?wfInstId= 切换（铁律5）：SPA 同路由切换不重筑组件，
 * 先全量重置再按新项目重载，严禁残留上一条项目的明细 / 附件 / 面板态
 */
watch(wfInstId, (next) => {
  resetDetailState()
  if (!next) return
  void getProjectDetail()
  void getSubjectList()
  void loadDetailReports()
})

/** 附件弹窗关闭即清空列表：重开 / 切换项目时严禁残留上一条报告的附件 */
watch(
  () => attachDialog.visible,
  (visible) => {
    if (!visible) attachDialog.list = []
  }
)

onMounted(() => {
  if (!wfInstId.value) return
  void getProjectDetail()
  void getSubjectList()
  void loadDetailReports()
})
</script>

<template>
  <div class="detection-detail-view">
    <div class="detail-card">
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">项目名称：</label>
            <el-input :model-value="form.projectName" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">项目地址：</label>
            <el-input :model-value="form.projectAddr" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">合同签订时间：</label>
            <el-input :model-value="form.dateContract" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">合同金额：</label>
            <el-input :model-value="form.totalServiceFee" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">支付方式：</label>
            <el-input :model-value="form.payType" readonly />
          </div>
        </el-col>
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">合同类别：</label>
            <el-input :model-value="form.contractTypeName" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12">
          <div class="field-group">
            <label class="field-label important">项目负责人：</label>
            <el-input :model-value="form.projectLeader" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="24">
          <div class="field-group">
            <label class="field-label important">备注：</label>
            <el-input :model-value="form.projectContents" type="textarea" :rows="3" readonly />
          </div>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :xs="24" :sm="24">
          <div class="field-group">
            <label class="field-label important">合同附件：</label>
            <div class="file-list">
              <div v-for="(item, index) in attachList" :key="index" class="file-item">
                <span class="file-name" @click="previewAttach(item)">{{ item.fileName }}</span>
                <el-button link type="primary" size="small" @click="previewAttach(item)"
                  >预览</el-button
                >
                <el-button link type="primary" size="small" @click="downloadAttach(item)"
                  >下载</el-button
                >
              </div>
            </div>
          </div>
        </el-col>
      </el-row>

      <div class="panel-switch">
        <el-button v-show="showReport" link type="primary" @click="showSubjectList"
          >查看检测范围</el-button
        >
        <el-button v-show="showSubject" link type="primary" @click="showReportList"
          >查看检测报告</el-button
        >
      </div>

      <div v-show="showSubject" class="panel-card">
        <DetectionSubjectPanel
          :subjects="subjectList"
          :loading="loading.subject"
          @view-report="getSubjectReport"
          @finish-subject="finishSubject"
        />
      </div>

      <div v-show="showReport" class="panel-card">
        <DetectionReportPanel
          :reports="reportList"
          :loading="loading.report"
          @view-attach="getAttach"
        />
      </div>
    </div>

    <DetectionAttachDialog v-model="attachDialog.visible" :attaches="attachDialog.list" />
  </div>
</template>

<style scoped lang="scss">
.detection-detail-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.detail-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;

    &.important {
      font-weight: 600;
    }
  }
}

.file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-small);

  .file-name {
    color: var(--text);
    cursor: pointer;
    word-break: break-all;

    &:hover {
      color: var(--blue);
      text-decoration: underline;
    }
  }
}

.panel-switch {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.panel-card {
  width: 100%;
}
</style>
