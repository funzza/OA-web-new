<script setup lang="ts">
/**
 * 发票查验主视图（T-0024，/financialManagement/InvoiceVerification）
 * 对照旧前端：src/views/financialManagement/InvoiceVerification.vue:1-700
 * LI-091 落实：
 * - 摘要列"购方识别号"绑定 buyerTaxId || buyerName || '-'（旧 :92 只绑 buyerName）；
 * - 核验结果列仅外层单次 @click 绑定 showDetail（旧 :109/:115 内外层重复绑定触发两次弹窗）；
 * - 详情弹窗失败态标签使用合法 type="danger"（旧 :140 传非法 'error'，见 InvoiceDetailDialog）；
 * - 日期与金额经纯函数格式化（旧 :151-153 过滤器多传参失灵）；
 * - 清空队列时 unSupportFileList 重置为空数组 []（旧 :334-336 误赋空串 ''）；
 * - 移除 dompurify 依赖，文件名净化与提示渲染改用纯函数/纯文本（旧 :168,281,297）
 * 行为改进（核对表已记录）：批量查验逐项 try/catch，单文件失败不再中断整体；
 * 文件列表 key 改用 fileId（旧 :34 的 file.uid 对服务端返回对象恒为 undefined）
 */
import { computed, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { CircleCheck, CircleClose } from '@element-plus/icons-vue'
import type { InvoiceVerificationItem } from '@/api/financial'
import { uploadInvoiceFileApi, validateInvoiceApi } from '@/api/financial'
import {
  formatInvoiceAmount,
  invoiceBuyerTaxIdText,
  isInvoiceVerified,
  sanitizeFileName,
  validateInvoiceFile,
  type InvoiceFileInvalidReason
} from '../composables/financialPure'
import { INVOICE_STAGE_WEIGHTS, type InvoiceProcessStages, type InvoiceQueueFile } from '../types'
import InvoiceDetailDialog from '../components/InvoiceDetailDialog.vue'
import InvoiceUploadPanel from '../components/InvoiceUploadPanel.vue'

/** 结果表行（核验响应 + originalName 自造字段 + 状态） */
interface InvoiceResultRow extends InvoiceVerificationItem {
  originalName?: string
  status: 'success' | 'error'
}

/** 不支持的文件登记项 */
interface UnSupportedFile {
  name: string
  reason: InvoiceFileInvalidReason
}

const fileList = ref<InvoiceQueueFile[]>([])
const results = ref<InvoiceResultRow[]>([])
const unSupportFileList = ref<UnSupportedFile[]>([])
const stages = ref<InvoiceProcessStages | null>(null)
const detailVisible = ref(false)
const currentDetail = ref<InvoiceVerificationItem | null>(null)
const processing = ref(false)
const messageTimer = ref<number | null>(null)
let unmounted = false
let stageTimer: number | null = null
let stageResolve: (() => void) | null = null

/** 不支持文件原因文案（对齐旧 :213-217 的 errorReasonsMap） */
const ERROR_REASON_TEXTS: Record<InvoiceFileInvalidReason, string> = {
  invalidType: '格式不支持',
  sizeExceed: '超过4MB限制',
  duplicate: '存在同名文件'
}

/** 总进度按 stageWeights 加权（旧 :197-203 的 totalProgress） */
const totalProgress = computed(() => {
  if (!stages.value) return 0
  const upload = stages.value.upload.progress * INVOICE_STAGE_WEIGHTS.upload
  const parse = stages.value.parse.progress * INVOICE_STAGE_WEIGHTS.parse
  const verify = stages.value.verify.progress * INVOICE_STAGE_WEIGHTS.verify
  return Math.round(upload + parse + verify)
})

const processingStatus = computed(() => (totalProgress.value === 100 ? 'success' : ''))

onUnmounted(() => {
  unmounted = true
  if (messageTimer.value !== null) {
    window.clearTimeout(messageTimer.value)
    messageTimer.value = null
  }
  if (stageTimer !== null) {
    window.clearTimeout(stageTimer)
    stageTimer = null
  }
  stageResolve?.()
  stageResolve = null
})

/** 延迟分组提示不支持的文件（对齐旧 :263-292 的 changeTimer 批处理语义） */
function scheduleUnSupportMessage() {
  if (unmounted) return
  if (messageTimer.value !== null) window.clearTimeout(messageTimer.value)
  messageTimer.value = window.setTimeout(() => {
    flushUnSupportMessage()
  }, 300)
}

/** 渲染不支持文件分组提示并重置为空数组（LI-091：旧误赋空串 ''） */
function flushUnSupportMessage() {
  if (messageTimer.value !== null) {
    window.clearTimeout(messageTimer.value)
    messageTimer.value = null
  }
  if (unmounted || unSupportFileList.value.length === 0) return
  const grouped = new Map<InvoiceFileInvalidReason, string[]>()
  unSupportFileList.value.forEach((item) => {
    const names = grouped.get(item.reason) || []
    names.push(item.name)
    grouped.set(item.reason, names)
  })
  const detail = Array.from(grouped.entries())
    .map(([reason, names]) => `${ERROR_REASON_TEXTS[reason]}：${names.join('、')}`)
    .join('；')
  ElMessage.warning({
    message: `有不支持的文件：${detail}`,
    duration: 8000,
    showClose: true
  })
  unSupportFileList.value = []
}

/** 选择/拖入文件：逐项校验 → 上传 → 入队（对齐旧 :231-261 的 addFiles/realUploadFile） */
async function handleAddFiles(file: { raw?: File }) {
  const raw = file.raw
  if (!raw || unmounted) return
  const check = validateInvoiceFile(
    { name: raw.name, size: raw.size },
    fileList.value.map((item) => String(item.fileName ?? ''))
  )
  if (!check.valid && check.reason) {
    unSupportFileList.value.push({ name: sanitizeFileName(raw.name), reason: check.reason })
    scheduleUnSupportMessage()
    return
  }
  try {
    const uploaded = await uploadInvoiceFileApi(raw)
    if (unmounted) return
    const fileInfo = uploaded[0]
    if (!fileInfo) return
    fileList.value.push({ ...fileInfo, verifiedStatus: undefined })
  } catch {
    // 上传失败由 http 统一拦截器提示，不入队
  }
}

/** 移除队列文件（旧 :331-333） */
function handleRemoveFile(index: number) {
  fileList.value.splice(index, 1)
}

/** 清空队列：文件、结果、阶段进度与不支持清单全部重置（旧 :339-344，LI-091 补 unSupportFileList=[]） */
function handleClearAll() {
  if (processing.value) return
  fileList.value = []
  results.value = []
  stages.value = null
  unSupportFileList.value = []
}

/** 可卸载中断的阶段步进等待（Carbon #207：卸载即清定时器并结束循环） */
function waitStageStep(interval: number): Promise<void> {
  return new Promise((resolve) => {
    if (unmounted) {
      resolve()
      return
    }
    stageResolve = resolve
    stageTimer = window.setTimeout(() => {
      stageTimer = null
      stageResolve = null
      resolve()
    }, interval)
  })
}

/** 阶段进度模拟：净效果对齐旧 :419-487 的 batchProcessStage（分组串行、组内并发推进至 100） */
async function runStageSimulation(
  stageKey: 'upload' | 'parse',
  duration: number,
  interval: number
) {
  if (unmounted) return
  const stage = stages.value?.[stageKey]
  if (!stage) return
  const groupCount = Math.max(1, Math.ceil(fileList.value.length / 5))
  const steps = Math.max(1, Math.round((duration * groupCount) / interval))
  for (let step = 1; step <= steps; step += 1) {
    await waitStageStep(interval)
    if (unmounted) return
    stage.progress = Math.min(100, Math.round((step / steps) * 100))
  }
  if (unmounted) return
  stage.progress = 100
  stage.active = false
}

/** 结果表按 fileId 去重写入（对齐旧 :396-400） */
function pushResult(row: InvoiceResultRow) {
  const index = results.value.findIndex((item) => String(item.fileId) === String(row.fileId))
  if (index >= 0) {
    results.value[index] = row
    return
  }
  results.value.push(row)
}

/**
 * 批量核验：并发调用 validateInvoice，逐项 try/catch
 * 对照旧 :373-417（旧版 Promise.all 任一 reject 即整体中断且无 catch，此处为行为改进）
 */
async function batchVerify() {
  if (unmounted) return
  const stage = stages.value?.verify
  if (stage) stage.active = true
  const files = [...fileList.value]
  let completed = 0
  await Promise.all(
    files.map(async (file) => {
      try {
        const data = await validateInvoiceApi({ fileId: file.fileId })
        if (unmounted) return
        const verified = isInvoiceVerified(data)
        file.verifiedStatus = verified ? 'success' : 'error'
        pushResult({ ...data, originalName: file.fileName, status: verified ? 'success' : 'error' })
      } catch {
        if (unmounted) return
        file.verifiedStatus = 'error'
        pushResult({ originalName: file.fileName, status: 'error', verificationResult: '核验失败' })
      } finally {
        completed += 1
        if (!unmounted && stage) {
          stage.progress = Math.round((completed / Math.max(1, files.length)) * 100)
        }
      }
    })
  )
  if (!unmounted && stage) {
    stage.progress = 100
    stage.active = false
  }
}

/** 开始处理：初始化三阶段 → 模拟上传/解析 → 批量核验（对齐旧 :347-371） */
async function handleStartProcessing() {
  if (unmounted || processing.value || fileList.value.length === 0) return
  flushUnSupportMessage()
  processing.value = true
  stages.value = {
    upload: { label: '上传', progress: 0, active: true },
    parse: { label: '解析', progress: 0, active: false },
    verify: { label: '核验', progress: 0, active: false }
  }
  try {
    await runStageSimulation('upload', 800, 50)
    if (unmounted) return
    if (stages.value) stages.value.parse.active = true
    await runStageSimulation('parse', 1200, 60)
    if (unmounted) return
    await batchVerify()
  } finally {
    if (!unmounted) processing.value = false
  }
}

/** 查看详情（LI-091：核验结果列仅绑定一次，旧内外层重复触发两次弹窗） */
function showDetail(row: InvoiceResultRow) {
  currentDetail.value = row
  detailVisible.value = true
}
</script>

<template>
  <div class="invoice-verification-view">
    <div class="layout-grid">
      <InvoiceUploadPanel
        :file-list="fileList"
        :processing="processing"
        :stages="stages"
        :total-progress="totalProgress"
        :processing-status="processingStatus"
        @add-files="handleAddFiles"
        @remove-file="handleRemoveFile"
        @clear-all="handleClearAll"
        @start-processing="handleStartProcessing"
      />

      <div class="process-panel">
        <el-card class="panel-card">
          <el-table :data="results" class="result-table">
            <el-table-column label="核验状态" width="80" align="center">
              <template #default="{ row }">
                <el-icon v-if="row.status === 'success'" class="status-success"
                  ><CircleCheck
                /></el-icon>
                <el-icon v-else class="status-error"><CircleClose /></el-icon>
              </template>
            </el-table-column>

            <el-table-column label="摘要信息" min-width="220" align="left">
              <template #default="{ row }">
                <div class="compact-info">
                  <div class="filename">发票文件：{{ row.originalName }}</div>
                  <div v-if="row.invoiceNumber">发票号码：{{ row.invoiceNumber }}</div>
                  <div v-if="row.invoiceName">
                    发票类型：{{ row.invoiceName }}｜{{ row.consumptionType }}
                  </div>
                  <!-- LI-091：购方识别号改绑 buyerTaxId，缺失回退 buyerName，再缺失显示 '-' -->
                  <div>购方识别号：{{ invoiceBuyerTaxIdText(row) }}</div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="金额信息" width="148" align="left">
              <template #default="{ row }">
                <div class="amount-info">
                  <div v-if="row.amountTotal">合计：{{ formatInvoiceAmount(row.amountTotal) }}</div>
                  <div v-if="row.taxAmount">税额：{{ formatInvoiceAmount(row.taxAmount) }}</div>
                  <div v-if="!row.amountTotal && !row.taxAmount">/</div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="核验结果" width="124">
              <template #default="{ row }">
                <div class="result-tag" @click="showDetail(row as InvoiceResultRow)">
                  <el-tooltip placement="top" content="点击查看详细核验信息">
                    <el-tag :type="row.status === 'success' ? 'success' : 'danger'" effect="dark">
                      {{ row.status === 'success' ? '核验正确' : '核验失败' }}
                    </el-tag>
                  </el-tooltip>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </div>
    </div>

    <InvoiceDetailDialog v-model="detailVisible" :detail="currentDetail" />
  </div>
</template>

<style scoped lang="scss">
.layout-grid {
  display: grid;
  grid-template-columns: 340px minmax(0, 1fr);
  gap: 16px;
  align-items: start;

  @media (max-width: 1080px) {
    grid-template-columns: minmax(0, 1fr);
  }
}

.process-panel {
  min-width: 0;
}

.result-table {
  width: 100%;
}

.panel-card {
  border-radius: var(--radius-card);
}

.compact-info {
  font-size: var(--font-size-small);
  line-height: 1.7;
  color: var(--text);

  .filename {
    color: var(--muted);
  }
}

.amount-info {
  font-size: var(--font-size-small);
  line-height: 1.7;
  color: var(--text);
}

.result-tag {
  cursor: pointer;
}

.status-success {
  color: var(--green);
}

.status-error {
  color: var(--red);
}
</style>
