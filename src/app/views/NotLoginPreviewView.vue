<script setup lang="ts">
/**
 * 免登录文件授权下载申请页
 * 依据 docs/tasks/T-0006.md、D15、LI-013、LI-027、LI-043
 * 对照旧系统：src/views/notLoginOnlineFilePreview/Index.vue:1-214
 * 特性：独立于 AppShell 不挂水印，按 D15 仅保留下载通道；严格清理定时器防止内存泄漏 (LI-013)
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Download } from '@element-plus/icons-vue'
import { openProtectedFilePreview } from '@/core/platform/file'
import { requestFileAccessApi, getFileAccessResultApi } from '@/api/file'

const route = useRoute()

const fileId = ref('')
const fileName = ref('')
const requesterName = ref('')
const requestPhoneNumber = ref('')
const reason = ref('')

const reqId = ref<number | string>('')
const authorized = ref(0)
const disabled = ref(false)
const wait = ref(false)
const seconds = ref(300)

let pollTimer: ReturnType<typeof setInterval> | null = null
let countdownTimer: ReturnType<typeof setInterval> | null = null
let downloadDelayTimer: ReturnType<typeof setTimeout> | null = null

const countText = computed(() => `${seconds.value}秒`)

function clearAllTimers() {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  if (downloadDelayTimer) {
    clearTimeout(downloadDelayTimer)
    downloadDelayTimer = null
  }
}

function reset() {
  clearAllTimers()
  requesterName.value = ''
  requestPhoneNumber.value = ''
  reason.value = ''
  reqId.value = ''
  authorized.value = 0
  disabled.value = false
  wait.value = false
  seconds.value = 300
}

function startCountdown() {
  seconds.value = 300
  countdownTimer = setInterval(() => {
    if (seconds.value > 0) {
      seconds.value -= 1
    } else {
      clearAllTimers()
      ElMessage.error('抱歉！此次请求已超时，您可与管理员联系沟通后再次使用本页面发起申请！')
      reset()
    }
  }, 1000)
}

/** 识别会话级取消异常（避免静默取消后误弹失败红框） */
function isCanceledError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false
  if ('code' in err && err.code === 'ERR_CANCELED') return true
  if ('name' in err && (err.name === 'CanceledError' || err.name === 'AbortError')) return true
  return false
}

/**
 * 授权通过后的延迟下载（T-0082 收口裸窗口跳转 + T-0083 补齐异常捕获）：
 * 经平台受保护文件通道触发一次性授权下载（对齐后端 FileController.java:363-375
 * isExecuted 一次性语义，由平台转 Blob 另存，跳转地址不再落入新窗口），
 * 底层 downloadBlob 设 skipInterceptor: true 跳过全局错误提示，故此处显式捕获非取消异常并弹窗，
 * 完成或失败后均重置页面状态，保持 2.5 秒延迟与提示语业务语义不变。
 */
async function triggerAuthorizedDownload(requestId: number | string): Promise<void> {
  try {
    await openProtectedFilePreview({
      fileId: fileId.value,
      fileName: fileName.value,
      mode: 'authorized-download',
      reqId: requestId
    })
  } catch (err: unknown) {
    if (!isCanceledError(err)) {
      ElMessage.error(
        err instanceof Error && err.message ? err.message : '文件下载失败，请稍后重试'
      )
    }
  } finally {
    reset()
  }
}

function startPolling(requestId: number | string) {
  pollTimer = setInterval(async () => {
    if (authorized.value !== 0) {
      if (pollTimer) clearInterval(pollTimer)
      return
    }

    try {
      const res = await getFileAccessResultApi(requestId)
      authorized.value = res

      if (authorized.value === 0) {
        return
      }

      clearAllTimers()

      switch (authorized.value) {
        case 1: {
          // 授权通过（按 D15 仅保留下载通道）
          ElMessage.success('恭喜！已获得管理员授权，正在为您跳转文件下载，请勿关闭页面！')
          downloadDelayTimer = setTimeout(() => {
            void triggerAuthorizedDownload(requestId)
          }, 2500)
          break
        }
        case 2: {
          // 授权被拒绝
          ElMessage.error('抱歉！未获得管理员授权，您可与管理员联系沟通后再次使用本页面发起申请！')
          reset()
          break
        }
        case 3: {
          // 用户取消请求（落实 LI-013 补齐明确中文提示并彻底重置）
          ElMessage.warning('此次文件申请已被取消，您可与管理员联系沟通后再次使用本页面发起申请！')
          reset()
          break
        }
        case 4: {
          // 请求超时
          ElMessage.error('抱歉！此次请求已超时，您可与管理员联系沟通后再次使用本页面发起申请！')
          reset()
          break
        }
        default:
          reset()
          break
      }
    } catch {
      // 轮询异常时容错继续等待下一次重试
    }
  }, 3000)
}

async function onRequestDownload() {
  if (!requesterName.value.trim()) {
    ElMessage.error('请按要求填写姓名、申请理由等信息！')
    return
  }

  disabled.value = true
  wait.value = true

  try {
    const resId = await requestFileAccessApi({
      fileId: fileId.value,
      requesterName: requesterName.value.trim(),
      requestPhoneNumber: requestPhoneNumber.value.trim() || undefined,
      reason: reason.value.trim() || undefined,
      accessType: 1
    })

    reqId.value = resId
    ElMessage.success('请求已提交！请勿关闭页面，等待管理员授权！')

    startCountdown()
    startPolling(resId)
  } catch (err) {
    disabled.value = false
    wait.value = false
    const msg = err instanceof Error ? err.message : '申请提交失败，请稍后重试'
    ElMessage.error(msg)
  }
}

onMounted(() => {
  const queryFileId = route.query.fileId
  const queryFileName = route.query.fileName

  if (queryFileId) {
    fileId.value = Array.isArray(queryFileId) ? String(queryFileId[0]) : String(queryFileId)
  }
  if (queryFileName) {
    fileName.value = Array.isArray(queryFileName) ? String(queryFileName[0]) : String(queryFileName)
  }
})

onBeforeUnmount(() => {
  clearAllTimers()
})
</script>

<template>
  <div class="not-login-preview-container">
    <div class="preview-card card">
      <h1 class="preview-title">公司内部文件查阅申请</h1>

      <div v-if="wait" class="wait-alert">
        <p class="wait-countdown">等待授权：{{ countText }}</p>
        <p class="wait-desc">
          我们已经将您的授权请求发送给管理员，请耐心等待。在等待期间，请不要关闭或最小化当前页面，也不要打开其他标签页或刷新页面，否则可能会导致授权请求不能得到及时处理。请您耐心等待并留意页面提示。
        </p>
      </div>

      <div class="preview-divider" />

      <div class="form-item-row">
        <label class="form-label">文件名：</label>
        <div class="form-control-wrap">
          <el-input :model-value="fileName" disabled class="field-disabled" />
        </div>
      </div>

      <div class="form-item-row">
        <label class="form-label required">姓名：</label>
        <div class="form-control-wrap">
          <el-input
            v-model="requesterName"
            placeholder="请输入您的真实姓名"
            :disabled="disabled"
            clearable
          />
        </div>
      </div>

      <div class="form-item-row">
        <label class="form-label">手机号：</label>
        <div class="form-control-wrap">
          <el-input
            v-model="requestPhoneNumber"
            placeholder="请输入联系手机号"
            :disabled="disabled"
            clearable
          />
        </div>
      </div>

      <div class="form-item-row">
        <label class="form-label">申请理由：</label>
        <div class="form-control-wrap">
          <el-input
            v-model="reason"
            type="textarea"
            :rows="4"
            placeholder="请输入查阅或下载文件的申请理由"
            :disabled="disabled"
          />
        </div>
      </div>

      <div class="preview-divider" />

      <div class="action-row">
        <el-button
          type="primary"
          :disabled="disabled"
          class="download-submit-btn"
          @click="onRequestDownload"
        >
          <el-icon><Download /></el-icon>
          <span>下载文件</span>
        </el-button>
      </div>
    </div>

    <div class="safety-tip">
      <p>
        为保障公司文件安全，现已关闭常规文件直接下载通道。如需下载文件，请填写上方信息发起申请。授权通过后将自动为您下载文件。
      </p>
    </div>
  </div>
</template>

<style scoped lang="scss">
.not-login-preview-container {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: var(--bg);
  padding: 30px 20px;
  box-sizing: border-box;
}

.preview-card {
  width: 100%;
  max-width: 600px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 32px 36px;
  box-shadow: var(--shadow-base);
}

.preview-title {
  font-size: var(--font-size-base);
  font-weight: 600;
  text-align: center;
  color: var(--text);
  margin: 0 0 20px;
}

.wait-alert {
  background-color: var(--blue-pale);
  border: 1px solid var(--blue-light-7);
  border-radius: var(--radius-card);
  padding: 14px 18px;
  margin-bottom: 20px;

  .wait-countdown {
    margin: 0 0 6px;
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--blue);
  }

  .wait-desc {
    margin: 0;
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.6;
  }
}

.preview-divider {
  height: 1px;
  background-color: var(--line);
  margin: 20px 0;
}

.form-item-row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 16px;

  .form-label {
    width: 90px;
    padding-top: 6px;
    font-size: var(--font-size-small);
    color: var(--text);
    flex-shrink: 0;

    &.required::after {
      content: '*';
      color: var(--red);
      margin-left: 4px;
    }
  }

  .form-control-wrap {
    flex: 1;
    min-width: 0;
  }
}

.field-disabled {
  :deep(.el-input__wrapper) {
    background-color: var(--input-readonly-bg);
    box-shadow: 0 0 0 1px var(--input-readonly-border) inset;
  }

  :deep(.el-input__inner) {
    color: var(--input-readonly-text);
  }
}

.action-row {
  display: flex;
  justify-content: flex-end;
}

.download-submit-btn {
  min-width: 120px;
  min-height: 38px;
  font-size: var(--font-size-small);
  border-radius: var(--radius-button);
}

.safety-tip {
  max-width: 600px;
  margin-top: 18px;
  text-align: center;

  p {
    margin: 0;
    font-size: var(--font-size-mini);
    color: var(--muted);
    line-height: 1.6;
  }
}
</style>
