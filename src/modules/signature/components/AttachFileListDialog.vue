<script setup lang="ts">
/**
 * 附件列表弹窗（T-0029，签章记录页「原件 / 已签章文件」查看）
 * 对照旧前端：src/views/signatureManagement/SignRecord.vue:116-134 的两个 b-modal
 * 差异说明：旧弹窗 footer 为「取消/保存」（保存无实际动作），新实现仅保留取消；
 *           预览/下载统一上抛父组件，经 src/api/file 的在线预览与免登下载链路处理
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { SignAttachItem } from '@/api/signature'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 弹窗标题（原件列表 / 已签署文件列表） */
    title: string
    /** 附件列表 */
    files?: SignAttachItem[]
  }>(),
  {
    files: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'preview', fileId: number | string): void
  (e: 'download', fileId: number | string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="title"
    width="600px"
    :show-confirm="false"
    :append-to-body="false"
  >
    <div v-if="files.length" class="attach-file-list">
      <div v-for="(item, index) in files" :key="index" class="file-item">
        <span class="file-name" :title="item.fileName">{{ item.fileName }}</span>
        <el-button link type="primary" @click="emit('preview', item.fileId ?? '')">预览</el-button>
        <el-button link type="primary" @click="emit('download', item.fileId ?? '')">下载</el-button>
      </div>
    </div>
    <div v-else class="attach-file-empty">暂无文件</div>
  </OaDialog>
</template>

<style scoped lang="scss">
.attach-file-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.file-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 0;
}

.file-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  font-size: var(--font-size-small);
}

.attach-file-empty {
  padding: 16px 0;
  color: var(--muted);
  font-size: var(--font-size-small);
}
</style>
