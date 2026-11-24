<script setup lang="ts">
/**
 * VForm file-upload / picture-upload widget 渲染（T-0035 / T-0083 安全加固 SEC-003）
 *
 * - 复用 src/core/ 既有上传链路（uploadAttachmentApi → POST /upload）；
 * - 持久化模型形态：`{ name, fileId, url? }[]`，严禁写入带查询串凭据的 URL；
 *   上传后优先落免鉴权无凭据 buildFileUrlByPath(first.filePath)，回退仅存无查询串规范路径
 *   buildFileUrlById(first.fileId)；
 * - picture-upload 缩略图对受保护 `/dlid/` 或仅含 fileId 的项统一经 `useProtectedFileObjectUrl`
 *   拉取会话内 `blob:` ObjectURL 展示，组件卸载或移除时自动回收引用计数；
 * - file-upload 列表取消裸 `<a :href="item.url" target="_blank">`，改调 `openProtectedFilePreview`。
 */
import { computed, effectScope, onBeforeUnmount, reactive, ref, watch, type EffectScope } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import { ElMessage } from 'element-plus'
import { Plus, Close } from '@element-plus/icons-vue'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById, buildFileUrlByPath } from '@/api/file-url'
import { openProtectedFilePreview } from '@/core/platform/file'
import { useProtectedFileObjectUrl } from '@/core/platform/protectedMedia'
import { hasProtectedDlidSegment } from '@/core/utils/sanitizeHtml'
import { stripQueryTokenFromUrl } from '@/components/rich-text/quillCompat'
import { extractProtectedDlidFileId } from '@/components/rich-text/useProtectedRichHtmlHydrator'
import type { UploadWidgetItem } from '../types'

const props = withDefaults(
  defineProps<{
    /** 模型值：上传项数组 */
    modelValue?: UploadWidgetItem[] | null
    /** picture-upload 形态（缩略图卡片） */
    picture?: boolean
    /** 禁用/只读：隐藏上传与删除入口 */
    disabled?: boolean
    /** 接受的文件类型（input accept） */
    accept?: string
    /** 最大个数限制，0 不限 */
    limit?: number
  }>(),
  {
    modelValue: () => [],
    picture: false,
    disabled: false,
    accept: '',
    limit: 0
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadWidgetItem[]): void
  (e: 'change', val: UploadWidgetItem[]): void
}>()

const uploading = ref(false)
/** 受保护图片 fileId → 会话内 blob: URL 映射表 */
const protectedUrlMap = reactive<Record<string, string>>({})
const protectedScopes = new Map<string, EffectScope>()

/** 归一化模型值（null/undefined/非数组兜底为空数组） */
const items = computed<UploadWidgetItem[]>(() =>
  Array.isArray(props.modelValue) ? props.modelValue : []
)

/** 解析项对应的 fileId（优先显式 fileId，其次从历史 /dlid/{id}/1 地址提取） */
function resolveItemFileId(item: UploadWidgetItem): string | null {
  if (item.fileId !== undefined && item.fileId !== null && item.fileId !== '') {
    return String(item.fileId)
  }
  return extractProtectedDlidFileId(item.url)
}

/** 判断图片项是否需要走受保护 Header 鉴权 Blob 通道（覆盖分号矩阵参数与编码混淆路径） */
function needsProtectedPictureBlob(item: UploadWidgetItem): boolean {
  if (!item.url) return resolveItemFileId(item) !== null
  return extractProtectedDlidFileId(item.url) !== null || hasProtectedDlidSegment(item.url)
}

/** 获取单张图片的最终安全展示地址（绝不暴露历史查询串凭据） */
function resolvePictureSrc(item: UploadWidgetItem): string {
  if (needsProtectedPictureBlob(item)) {
    const fileId = resolveItemFileId(item)
    return fileId ? (protectedUrlMap[fileId] ?? '') : ''
  }
  return item.url ? stripQueryTokenFromUrl(item.url) : ''
}

function syncProtectedPictures() {
  const neededIds = new Set<string>()
  if (props.picture) {
    for (const item of items.value) {
      if (!needsProtectedPictureBlob(item)) continue
      const fileId = resolveItemFileId(item)
      if (fileId) neededIds.add(fileId)
    }
  }

  for (const fileId of neededIds) {
    if (protectedScopes.has(fileId)) continue
    const scope = effectScope(true)
    scope.run(() => {
      const state = useProtectedFileObjectUrl(() => fileId)
      watch(
        state.url,
        (nextUrl) => {
          protectedUrlMap[fileId] = nextUrl
        },
        { immediate: true }
      )
    })
    protectedScopes.set(fileId, scope)
  }

  for (const [fileId, scope] of protectedScopes.entries()) {
    if (!neededIds.has(fileId)) {
      scope.stop()
      protectedScopes.delete(fileId)
      delete protectedUrlMap[fileId]
    }
  }
}

watch([items, () => props.picture], syncProtectedPictures, { immediate: true, deep: true })

onBeforeUnmount(() => {
  for (const scope of protectedScopes.values()) {
    scope.stop()
  }
  protectedScopes.clear()
})

/** 归一化单个待发射附件项：创建新对象并剥离历史 url 残留的查询串凭据与矩阵参数混淆（SEC-003，零原地修改） */
function toSanitizedUploadItem(item: UploadWidgetItem): UploadWidgetItem {
  const cleanedUrl = item.url ? stripQueryTokenFromUrl(item.url).trim() : ''
  const sanitized: UploadWidgetItem = { name: item.name }
  if (item.fileId !== undefined) sanitized.fileId = item.fileId
  if (cleanedUrl) {
    const protectedId = extractProtectedDlidFileId(cleanedUrl)
    if (protectedId) {
      sanitized.url = buildFileUrlById(protectedId)
    } else if (!hasProtectedDlidSegment(cleanedUrl)) {
      sanitized.url = cleanedUrl
    }
  }
  return sanitized
}

function emitItems(next: UploadWidgetItem[]) {
  const sanitized = next.map(toSanitizedUploadItem)
  emit('update:modelValue', sanitized)
  emit('change', sanitized)
}

/** 自定义上传：走后端统一上传接口，持久化模型严禁写入任何查询串凭据（SEC-003） */
async function handleUpload(options: UploadRequestOptions) {
  if (props.disabled || uploading.value) return
  if (props.limit > 0 && items.value.length >= props.limit) {
    ElMessage.warning(`最多上传 ${props.limit} 个文件`)
    return
  }
  uploading.value = true
  try {
    const uploadedList = await uploadAttachmentApi(options.file as File)
    const first = uploadedList[0]
    if (!first || first.fileId === undefined || first.fileId === null) return
    const cleanUrl = first.filePath
      ? buildFileUrlByPath(first.filePath)
      : buildFileUrlById(first.fileId)
    const next: UploadWidgetItem[] = [
      ...items.value,
      {
        name: first.fileName || options.file.name,
        fileId: first.fileId,
        url: cleanUrl || undefined
      }
    ]
    emitItems(next)
  } catch {
    // 失败时由 http 拦截器统一提示，模型保持原状
  } finally {
    uploading.value = false
  }
}

function handleOpenFile(item: UploadWidgetItem) {
  const fileId = resolveItemFileId(item)
  if (!fileId) return
  void openProtectedFilePreview({
    fileId,
    fileName: item.name,
    mode: 'download'
  })
}

function handleRemove(index: number) {
  if (props.disabled) return
  const next = items.value.filter((_, i) => i !== index)
  emitItems(next)
}
</script>

<template>
  <div class="vfj-upload" :class="{ 'vfj-upload-picture': props.picture }">
    <el-upload
      v-if="!props.disabled"
      :accept="props.accept || undefined"
      :show-file-list="false"
      :http-request="handleUpload"
      :disabled="uploading || props.disabled"
      class="vfj-upload-trigger"
    >
      <template v-if="props.picture">
        <div class="vfj-upload-tile">
          <el-icon><Plus /></el-icon>
        </div>
      </template>
      <el-button v-else size="small" :loading="uploading">
        {{ uploading ? '正在上传中...' : '上传附件' }}
      </el-button>
    </el-upload>

    <!-- picture 形态：缩略图卡片 -->
    <div v-if="props.picture && items.length > 0" class="vfj-upload-cards">
      <div
        v-for="(item, index) in items"
        :key="`${item.fileId ?? item.name}-${index}`"
        class="vfj-upload-card"
      >
        <el-image
          v-if="resolvePictureSrc(item)"
          :src="resolvePictureSrc(item)"
          :preview-src-list="[resolvePictureSrc(item)]"
          fit="cover"
          class="vfj-upload-card-image"
        />
        <el-icon v-if="!props.disabled" class="vfj-upload-card-remove" @click="handleRemove(index)">
          <Close />
        </el-icon>
      </div>
    </div>

    <!-- file 形态：受控文件下载列表（取消裸 <a :href> 直链，统一走 openProtectedFilePreview） -->
    <ul v-else-if="!props.picture && items.length > 0" class="vfj-upload-list">
      <li
        v-for="(item, index) in items"
        :key="`${item.fileId ?? item.name}-${index}`"
        class="vfj-upload-list-item"
      >
        <button
          v-if="resolveItemFileId(item)"
          type="button"
          class="vfj-upload-list-link"
          @click="handleOpenFile(item)"
        >
          {{ item.name }}
        </button>
        <span v-else>{{ item.name }}</span>
        <el-icon v-if="!props.disabled" class="vfj-upload-list-remove" @click="handleRemove(index)">
          <Close />
        </el-icon>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.vfj-upload {
  width: 100%;
}

.vfj-upload-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border: 1px dashed var(--input-border);
  border-radius: var(--radius-input);
  color: var(--muted);
}

.vfj-upload-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.vfj-upload-card {
  position: relative;
  width: 80px;
  height: 80px;
  border: 1px solid var(--input-border);
  border-radius: var(--radius-input);
  overflow: hidden;
}

.vfj-upload-card-image {
  width: 100%;
  height: 100%;
}

.vfj-upload-card-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  color: var(--muted);
  background-color: var(--card);
  border-radius: 50%;
  cursor: pointer;
}

.vfj-upload-list {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.vfj-upload-list-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 0;
}

.vfj-upload-list-link {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--blue);
  font: inherit;
  text-align: left;
  text-decoration: none;
  word-break: break-all;
  cursor: pointer;
}

.vfj-upload-list-remove {
  color: var(--muted);
  cursor: pointer;
  flex-shrink: 0;
}
</style>
