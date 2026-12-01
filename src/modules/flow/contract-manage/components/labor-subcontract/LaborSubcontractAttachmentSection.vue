<script setup lang="ts">
/**
 * 劳务分包合同附件章节组件（区块 07，编辑上传/删除与全态安全预览/下载）
 * 预览与下载统一走 @/core/platform/file 的 openProtectedFilePreview，严禁拼接 ?token=。
 * 内置 sessionKey 代际守卫，跨单切换时自动作废在途上传回包；亦支持外部接管上传。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Delete, Document, Download, Upload, View } from '@element-plus/icons-vue'
import { uploadAttachmentApi } from '@/api/file'
import { openProtectedFilePreview } from '@/core/platform/file'
import FlowSection from '@/flow/components/FlowSection.vue'
import type { FlowSectionStatus } from '@/flow/types'
import { useAuthStore } from '@/stores/auth'
import type { ContractAttachFileItem } from '../../types'
import { hasNonEmptyValue } from '../../utils/contractManagePure'

const props = withDefaults(
  defineProps<{
    modelValue: ContractAttachFileItem[]
    isFormEdit: boolean
    sessionKey?: number | string | null
    status?: FlowSectionStatus
    pendingCount?: number
    useExternalUpload?: boolean
    uploading?: boolean
  }>(),
  {
    sessionKey: undefined,
    status: undefined,
    pendingCount: undefined,
    useExternalUpload: false,
    uploading: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', list: ContractAttachFileItem[]): void
  (e: 'upload-files', files: File[]): void
  (e: 'delete', index: number, item: ContractAttachFileItem): void
  (e: 'preview', item: ContractAttachFileItem): void
  (e: 'download', item: ContractAttachFileItem): void
}>()

function useAuthStoreSafe() {
  try {
    return useAuthStore()
  } catch {
    return null
  }
}

const authStore = useAuthStoreSafe()
const fileInputRef = ref<HTMLInputElement | null>(null)
const internalUploading = ref(false)
let sessionSeq = 0
let uploadSeq = 0

const isUploading = computed(() =>
  props.useExternalUpload ? props.uploading : internalUploading.value
)

watch(
  () => props.sessionKey,
  (nextKey, prevKey) => {
    if (nextKey !== prevKey) {
      sessionSeq += 1
      uploadSeq += 1
      internalUploading.value = false
      if (fileInputRef.value) {
        fileInputRef.value.value = ''
      }
    }
  },
  { flush: 'sync' }
)

onBeforeUnmount(() => {
  sessionSeq += 1
  uploadSeq += 1
  internalUploading.value = false
})

function triggerUpload(): void {
  if (!props.isFormEdit || isUploading.value) return
  fileInputRef.value?.click()
}

async function handleFileChange(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement
  const files = target.files ? Array.from(target.files) : []
  target.value = ''
  if (files.length === 0) return

  if (props.useExternalUpload) {
    emit('upload-files', files)
    return
  }

  const reqSession = sessionSeq
  const reqSeq = ++uploadSeq
  internalUploading.value = true
  try {
    const uploaded = await uploadAttachmentApi(files)
    if (reqSeq !== uploadSeq || reqSession !== sessionSeq) return
    const appended: ContractAttachFileItem[] = uploaded.map((item) => ({
      fileId: item.fileId,
      fileName: item.fileName,
      filePath: item.filePath
    }))
    emit('update:modelValue', [...props.modelValue, ...appended])
  } catch {
    if (reqSeq !== uploadSeq || reqSession !== sessionSeq) return
    ElMessage.error('附件上传失败，请稍后重试')
  } finally {
    if (reqSeq === uploadSeq && reqSession === sessionSeq) {
      internalUploading.value = false
    }
  }
}

function handleRemove(index: number, item: ContractAttachFileItem): void {
  emit('delete', index, item)
  const next = [...props.modelValue]
  next.splice(index, 1)
  emit('update:modelValue', next)
}

async function handlePreview(item: ContractAttachFileItem): Promise<void> {
  if (!hasNonEmptyValue(item.fileId)) return
  emit('preview', item)
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName: item.fileName,
    mode: 'preview',
    staffId: authStore?.userInfo?.staffId ?? null,
    entId: authStore?.userInfo?.entId ?? null
  })
}

async function handleDownload(item: ContractAttachFileItem): Promise<void> {
  if (!hasNonEmptyValue(item.fileId)) return
  emit('download', item)
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName: item.fileName,
    mode: 'download'
  })
}
</script>

<template>
  <FlowSection
    id="section-attachments"
    number="07"
    title="合同附件"
    subtitle="相关资质、补充协议及其他证明材料"
    :status="props.status"
    :pending-count="props.pendingCount"
  >
    <div class="labor-attach-section">
      <el-alert
        class="labor-persist-alert print-none"
        type="info"
        :closable="false"
        show-icon
        title="后端劳务分包合同接口暂未提供附件持久化存储，当前上传的附件仅保留在本次页面会话中，保存并重新打开单据后将清空。"
      />

      <input
        ref="fileInputRef"
        type="file"
        multiple
        name="file"
        class="hidden-file-input"
        :disabled="!props.isFormEdit || isUploading"
        @change="handleFileChange"
      />

      <div v-if="props.isFormEdit" class="attach-toolbar print-none">
        <el-button type="primary" size="small" :loading="isUploading" @click="triggerUpload">
          <el-icon aria-hidden="true"><Upload /></el-icon>
          <span>{{ isUploading ? '上传中...' : '上传附件' }}</span>
        </el-button>
        <span class="upload-hint">支持按住 Ctrl 多选文件上传</span>
      </div>

      <ul v-if="props.modelValue.length > 0" class="attach-list">
        <li
          v-for="(item, index) in props.modelValue"
          :key="`${String(item.fileId ?? index)}-${index}`"
          class="attach-row"
        >
          <el-icon class="file-icon" aria-hidden="true"><Document /></el-icon>
          <span class="file-name" :title="item.fileName" @click="handlePreview(item)">
            {{ item.fileName }}
          </span>
          <div class="attach-ops print-none">
            <el-button link type="primary" size="small" @click="handlePreview(item)">
              <el-icon aria-hidden="true"><View /></el-icon>
              <span>预览</span>
            </el-button>
            <el-button link type="primary" size="small" @click="handleDownload(item)">
              <el-icon aria-hidden="true"><Download /></el-icon>
              <span>下载</span>
            </el-button>
            <el-button
              v-if="props.isFormEdit"
              link
              type="danger"
              size="small"
              @click="handleRemove(index, item)"
            >
              <el-icon aria-hidden="true"><Delete /></el-icon>
              <span>删除</span>
            </el-button>
          </div>
        </li>
      </ul>
      <div v-else class="attach-empty">暂无附件</div>
    </div>
  </FlowSection>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';

.labor-attach-section {
  display: flex;
  flex-direction: column;
  gap: calc(var(--nav-item-pad-x) * 2 / 3);
  width: 100%;
}

.hidden-file-input {
  display: none;
}

.attach-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(var(--nav-item-pad-x) * 2 / 3);
}

.upload-hint,
.attach-empty {
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.attach-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: calc(var(--nav-item-pad-x) / 2);
}

.attach-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: calc(var(--nav-item-pad-x) * 2 / 3);
  padding: calc(var(--nav-item-pad-x) * 2 / 3) var(--nav-item-pad-x);
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background: var(--surface-2);
  font-size: var(--font-size-small);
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

.attach-ops {
  display: inline-flex;
  align-items: center;
  gap: calc(var(--nav-item-pad-x) * 2 / 3);
  flex-shrink: 0;
}
</style>
