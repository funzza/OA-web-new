<template>
  <div class="resign-attach-upload">
    <input
      ref="fileInputRef"
      type="file"
      class="visually-hidden"
      :disabled="readonly || uploading"
      @change="onFileChange"
    />

    <div
      v-if="!readonly"
      class="upload-area print-none"
      :class="{ 'is-disabled': uploading }"
      @click="triggerSelect"
    >
      <div class="upload-copy">
        <strong>上传附件</strong>
        <p>{{ uploading ? '正在上传中，请稍候...' : '请上传《离职申请表》附件' }}</p>
      </div>
      <el-button type="primary" size="small" :loading="uploading" :disabled="uploading">
        选择文件
      </el-button>
    </div>

    <div v-if="current" class="file-item">
      <span class="file-name" :title="current.fileName" @click="onPreview">
        {{ current.fileName }}
      </span>
      <div class="file-actions">
        <el-button link type="primary" size="small" @click="onPreview">预览</el-button>
        <el-button link type="primary" size="small" @click="onDownload">下载</el-button>
        <el-button
          v-if="!readonly"
          link
          type="danger"
          size="small"
          class="print-none"
          @click="onDelete"
        >
          删除
        </el-button>
      </div>
    </div>
    <div v-else-if="readonly" class="empty-tip">（无附件）</div>
  </div>
</template>

<script setup lang="ts">
/**
 * 《离职申请表》单附件上传
 * 对照旧前端 ResignApply.vue:157-175、1159-1189（上传 / 预览 / 下载 / 删除）；
 * 旧上传后自行拼接 url 字段（:1179），新实现收口至 @/api/file 既有工具
 */

import { computed, ref } from 'vue'
import {
  uploadAttachmentApi,
  getFileNameApi,
  buildOnlinePreviewUrl,
  buildNotLoginFilePreviewHashUrl,
  type UploadedFileItem
} from '@/api/file'
import { useAuthStore } from '@/stores/auth'

const props = withDefaults(
  defineProps<{
    modelValue: UploadedFileItem | null
    readonly?: boolean
  }>(),
  { readonly: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem | null): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const uploading = ref(false)
const current = computed(() => props.modelValue)

let authStore: ReturnType<typeof useAuthStore> | null = null
try {
  authStore = useAuthStore()
} catch {
  // 容错在未挂载 pinia 的隔离单测环境下
}

function triggerSelect() {
  if (props.readonly || uploading.value) return
  fileInputRef.value?.click()
}

async function onFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  uploading.value = true
  try {
    const uploaded = await uploadAttachmentApi(file)
    emit('update:modelValue', uploaded[0] ?? null)
  } catch {
    // 上传失败保持原状，错误由全局拦截器提示
  } finally {
    uploading.value = false
    // 旧 :1184-1188：重复选择同一文件不触发 change 的兼容处理
    if (fileInputRef.value) fileInputRef.value.value = ''
  }
}

function onPreview() {
  if (!current.value) return
  const url = buildOnlinePreviewUrl({
    fileId: current.value.fileId,
    token: authStore?.token ?? null,
    staffId: authStore?.userInfo?.staffId ?? null,
    entId: authStore?.userInfo?.entId ?? null
  })
  if (typeof window !== 'undefined') window.open(url, '_blank')
}

async function onDownload() {
  if (!current.value) return
  let fileName = current.value.fileName
  try {
    const fetched = await getFileNameApi(current.value.fileId)
    if (fetched) fileName = fetched
  } catch {
    // 接口容错回退现有文件名
  }
  const url = buildNotLoginFilePreviewHashUrl(current.value.fileId, fileName)
  if (typeof window !== 'undefined') window.open(url, '_blank')
}

function onDelete() {
  emit('update:modelValue', null)
}
</script>

<style scoped lang="scss">
.resign-attach-upload {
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

.upload-area {
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px dashed var(--attachment-border);
  border-radius: var(--radius-card);
  background-color: var(--attachment-bg);
  padding: 12px 16px;
  cursor: pointer;

  &:hover:not(.is-disabled) {
    border-color: var(--blue);
    background-color: var(--blue-pale);
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }

  .upload-copy {
    flex: 1;
    min-width: 0;

    strong {
      display: block;
      font-size: var(--font-size-small);
      font-weight: 600;
      color: var(--attachment-title);
    }

    p {
      margin: 2px 0 0;
      font-size: var(--font-size-mini);
      color: var(--muted);
    }
  }
}

.file-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  font-size: var(--font-size-small);
  border-bottom: 1px solid var(--line);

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
}

.empty-tip {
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
