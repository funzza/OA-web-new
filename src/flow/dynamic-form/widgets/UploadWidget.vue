<script setup lang="ts">
/**
 * VForm file-upload / picture-upload widget 渲染（T-0035）
 *
 * - 复用 src/core/ 既有上传链路（uploadAttachmentApi → POST /upload，
 *   src/core/http/transfer.ts），不新建上传通道，不引入旧 bundle 的
 *   七牛云/又拍云 SDK；
 * - 模型形态：`{ name, fileId, url }[]`（url 为 fileId 换取的访问地址）。
 *   旧 bundle 走第三方 SDK 直传并存储外链，真实业务模板未使用这两类
 *   widget（fixture-stats.json 佐证），该差异已在核对表三.3.4 登记；
 * - picture-upload 以 picture-card 缩略图展示，file-upload 以链接列表展示；
 * - disabled/只读态隐藏上传与删除入口，仅保留列表。
 */
import { computed, ref } from 'vue'
import type { UploadRequestOptions } from 'element-plus'
import { ElMessage } from 'element-plus'
import { Plus, Close } from '@element-plus/icons-vue'
import { uploadAttachmentApi } from '@/api/file'
import { buildFileUrlById } from '@/api/file-url'
import { useAuthStore } from '@/stores/auth'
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

/** 归一化模型值（null/undefined/非数组兜底为空数组） */
const items = computed<UploadWidgetItem[]>(() =>
  Array.isArray(props.modelValue) ? props.modelValue : []
)

function currentToken(): string | undefined {
  try {
    const authStore = useAuthStore()
    return authStore.token ?? undefined
  } catch {
    return undefined
  }
}

function emitItems(next: UploadWidgetItem[]) {
  emit('update:modelValue', next)
  emit('change', next)
}

/** 自定义上传：走后端统一上传接口，成功后按 fileId 落访问地址 */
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
    const next: UploadWidgetItem[] = [
      ...items.value,
      {
        name: first.fileName || options.file.name,
        fileId: first.fileId,
        url: buildFileUrlById(first.fileId, currentToken())
      }
    ]
    emitItems(next)
  } catch {
    // 失败时由 http 拦截器统一提示，模型保持原状
  } finally {
    uploading.value = false
  }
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
          v-if="item.url"
          :src="item.url"
          :preview-src-list="[item.url]"
          fit="cover"
          class="vfj-upload-card-image"
        />
        <el-icon v-if="!props.disabled" class="vfj-upload-card-remove" @click="handleRemove(index)">
          <Close />
        </el-icon>
      </div>
    </div>

    <!-- file 形态：链接列表 -->
    <ul v-else-if="!props.picture && items.length > 0" class="vfj-upload-list">
      <li
        v-for="(item, index) in items"
        :key="`${item.fileId ?? item.name}-${index}`"
        class="vfj-upload-list-item"
      >
        <a
          v-if="item.url"
          :href="item.url"
          target="_blank"
          rel="noopener"
          class="vfj-upload-list-link"
        >
          {{ item.name }}
        </a>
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
  color: var(--blue);
  text-decoration: none;
  word-break: break-all;
}

.vfj-upload-list-remove {
  color: var(--muted);
  cursor: pointer;
  flex-shrink: 0;
}
</style>
