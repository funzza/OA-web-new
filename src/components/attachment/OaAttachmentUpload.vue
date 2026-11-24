<script setup lang="ts">
/**
 * 通用附件上传与列表管理组件
 * 视觉对齐样板 styles.css:12,53 (.attachment-area / .attachment-list)
 * 行为收敛旧 AttachmentSection.vue 与 HolidayApply.vue:1462-1485
 */
import { ref } from 'vue'
import { uploadAttachmentApi, getFileNameApi, type UploadedFileItem } from '@/api/file'
import { openProtectedFilePreview } from '@/core/platform/file'
import { useAuthStore } from '@/stores/auth'
import { Document, Upload, View, Download, Delete } from '@element-plus/icons-vue'

const props = withDefaults(
  defineProps<{
    modelValue?: UploadedFileItem[]
    readonly?: boolean
    disabled?: boolean
    uploadTip?: string
    title?: string
  }>(),
  {
    modelValue: () => [],
    readonly: false,
    disabled: false,
    uploadTip: '点击或选择文件上传，支持按住 Ctrl 多选',
    title: '附件列表'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem[]): void
  (e: 'upload-success', items: UploadedFileItem[]): void
  (e: 'delete', index: number, item: UploadedFileItem): void
  (e: 'preview', item: UploadedFileItem): void
  (e: 'download', item: UploadedFileItem): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const uploading = ref(false)

let authStore: ReturnType<typeof useAuthStore> | null = null
try {
  authStore = useAuthStore()
} catch {
  // 容错在未挂载 pinia 的隔离单测环境下
}

function triggerFileSelect() {
  if (props.readonly || props.disabled || uploading.value) return
  fileInputRef.value?.click()
}

async function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const files = target.files
  if (!files || files.length === 0) return

  const fileArray = Array.from(files)
  uploading.value = true
  try {
    const uploadedList = await uploadAttachmentApi(fileArray)
    const nextList = [...props.modelValue, ...uploadedList]
    emit('update:modelValue', nextList)
    emit('upload-success', uploadedList)
  } finally {
    uploading.value = false
    // 解决旧 HolidayApply.vue:1479 重复选择同一文件不触发 change 的缺陷
    if (fileInputRef.value) {
      fileInputRef.value.value = ''
    }
  }
}

async function onPreview(item: UploadedFileItem) {
  emit('preview', item)
  const token = authStore?.token ?? null
  const staffId = authStore?.userInfo?.staffId ?? null
  const entId = authStore?.userInfo?.entId ?? null
  // T-0082 收口：经平台受保护文件通道打开在线预览（受限运行环境安全降级）；
  // token 入参仅为过渡兼容保留，平台层输出在线预览地址时按 SEC-006 收口忽略
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName: item.fileName,
    mode: 'preview',
    token,
    staffId,
    entId
  })
}

async function onDownload(item: UploadedFileItem) {
  emit('download', item)
  let fileName = item.fileName
  try {
    const fetchedName = await getFileNameApi(item.fileId)
    if (fetchedName) {
      fileName = fetchedName
    }
  } catch {
    // 接口容错回退现有文件名
  }
  // T-0082 收口：经平台受保护文件通道跳转免登下载页（保留 getFileNameApi 文件名回源语义）
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName,
    mode: 'download'
  })
}

function onDelete(index: number, item: UploadedFileItem) {
  emit('delete', index, item)
  const nextList = [...props.modelValue]
  nextList.splice(index, 1)
  emit('update:modelValue', nextList)
}
</script>

<template>
  <div class="oa-attachment-container" :class="{ 'is-readonly': props.readonly }">
    <!-- 隐藏式文件原生输入框 -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      name="file"
      class="visually-hidden"
      :disabled="props.readonly || props.disabled"
      @change="onFileChange"
    />

    <!-- 上传触发区（只读态隐藏，打印样式内置 print-none） -->
    <div
      v-if="!props.readonly"
      class="attachment-area print-none"
      :class="{ 'is-disabled': props.disabled || uploading }"
      @click="triggerFileSelect"
    >
      <div class="attachment-icon">
        <el-icon :size="24"><Upload /></el-icon>
      </div>
      <div class="attachment-copy">
        <strong>上传附件</strong>
        <p>{{ uploading ? '正在上传中，请稍候...' : props.uploadTip }}</p>
      </div>
      <el-button
        type="primary"
        size="small"
        class="file-button"
        :loading="uploading"
        :disabled="props.disabled"
      >
        选择文件
      </el-button>
    </div>

    <!-- 附件列表区 -->
    <div v-if="props.modelValue && props.modelValue.length > 0" class="attachment-list-wrapper">
      <ul class="attachment-list">
        <li v-for="(item, index) in props.modelValue" :key="String(item.fileId ?? index)">
          <el-icon class="file-icon"><Document /></el-icon>
          <span class="file-name" :title="item.fileName" @click="onPreview(item)">
            {{ item.fileName }}
          </span>
          <div class="file-actions">
            <el-button link type="primary" size="small" class="op-btn" @click="onPreview(item)">
              <el-icon><View /></el-icon>
              <span>预览</span>
            </el-button>
            <el-button link type="primary" size="small" class="op-btn" @click="onDownload(item)">
              <el-icon><Download /></el-icon>
              <span>下载</span>
            </el-button>
            <el-button
              v-if="!props.readonly"
              link
              type="danger"
              size="small"
              class="op-btn del-btn print-none"
              @click="onDelete(index, item)"
            >
              <el-icon><Delete /></el-icon>
              <span>删除</span>
            </el-button>
          </div>
        </li>
      </ul>
    </div>
    <div v-else-if="props.readonly" class="readonly-empty-tip">
      <span>（无附件）</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.oa-attachment-container {
  width: 100%;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.attachment-area {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px dashed var(--attachment-border);
  border-radius: var(--radius-card);
  background-color: var(--attachment-bg);
  padding: 14px 18px;
  cursor: pointer;
  transition:
    border-color 0.16s,
    background-color 0.16s;

  &:hover:not(.is-disabled) {
    border-color: var(--blue);
    background-color: var(--blue-pale);
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
}

.attachment-icon {
  color: var(--attachment-icon);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.attachment-copy {
  flex: 1;
  min-width: 0;

  strong {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--attachment-title);
    display: block;
  }

  p {
    margin: 2px 0 0;
    font-size: var(--font-size-mini);
    color: var(--muted);
  }
}

.file-button {
  border-radius: var(--radius-button);
}

.attachment-list-wrapper {
  margin-top: 10px;
}

.attachment-list {
  list-style: none;
  margin: 0;
  padding: 0;

  li {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    font-size: var(--font-size-small);
    border-bottom: 1px solid var(--line);
    border-radius: 4px;

    &:hover {
      background-color: var(--table-hover-bg);
    }
  }
}

.file-icon {
  color: var(--attachment-item-icon);
  flex-shrink: 0;
}

.file-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  cursor: pointer;

  &:hover {
    color: var(--blue);
  }
}

.file-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  margin-left: auto;
}

.op-btn {
  font-size: var(--font-size-mini);
  padding: 0 4px;
}

.del-btn {
  color: var(--red);

  &:hover {
    color: var(--red-dark-2);
  }
}

.readonly-empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
  padding: 4px 0;
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
