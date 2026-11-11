<script setup lang="ts">
/**
 * 投标招标公告截图附件区（任务卡 T-0030）
 * 对照旧前端 src/views/bid/Detail.vue:142-159 与 src/views/bid/Edit.vue:142-158
 * - 旧上传走 util.uploadFile 至 /upload（图片类型），预览/下载走 onlinePreview 与同源免登通道
 * - 新仓复用通用组件 OaAttachmentUpload（上传/预览/下载/删除），不拼明文 token（LI-027/LI-054）
 * - 只读态（详情页）不渲染上传区与删除按钮（旧 isFormEdit=false 时同样隐藏）
 */
import { computed } from 'vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { BidAttachItem } from '@/api/bid-detection'

const props = defineProps<{
  attachs: BidAttachItem[]
  readonly: boolean
}>()

const emit = defineEmits<{
  (e: 'update:attachs', value: BidAttachItem[]): void
}>()

const attachModel = computed({
  get: () => props.attachs,
  set: (val: BidAttachItem[]) => emit('update:attachs', val)
})
</script>

<template>
  <div class="bid-attach-section">
    <label class="field-label">招标公告截图：</label>
    <OaAttachmentUpload
      v-model="attachModel"
      :readonly="props.readonly"
      title="招标公告截图"
      upload-tip="点击或选择文件上传，支持按住 Ctrl 多选"
    />
  </div>
</template>

<style scoped lang="scss">
.bid-attach-section {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .field-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}
</style>
