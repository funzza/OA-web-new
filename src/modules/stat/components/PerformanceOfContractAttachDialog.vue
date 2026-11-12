<script setup lang="ts">
/**
 * 履约出场附件弹窗（T-0036 流程费用组）
 * 对照旧前端 src/views/stat/PerformanceOfContract/Index.vue:121-137（b-modal「查看附件」）：
 * - 「附件区域：」标签 + 附件列表；文件名点击与「预览」均调 onPreview(fileId)（title 点击预览），
 *   「下载」调 onDownload(fileId)（title 点击下载）；文件类型徽标旧已注释，仅显示 fileName
 * - 附件由视图经 GET /rpt/performanceOfContract/getAttaches 取得后传入（契约 #61）；
 *   预览/下载动作由视图注入（usePerformanceOfContract 复用 src/api/file 既有封装）
 * 弹窗形态先例：bid-detection 的 DetectionAttachDialog.vue（T-0030）。
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { PerformanceAttachItem } from '@/api/stat'

const props = defineProps<{
  modelValue: boolean
  /** 附件行（res.data 直接为数组） */
  attaches: PerformanceAttachItem[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'preview', fileId: number | string | undefined): void
  (e: 'download', fileId: number | string | undefined): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})
</script>

<template>
  <OaDialog v-model="visible" title="查看附件" width="720px" @confirm="visible = false">
    <div class="performance-attach-body">
      <span class="performance-attach-label">附件区域：</span>
      <div class="performance-attach-list">
        <div v-for="(item, index) in props.attaches" :key="index" class="file-item">
          <span class="file-name" title="点击预览" @click="emit('preview', item.fileId)">
            {{ item.fileName }}
          </span>
          <el-button
            link
            type="success"
            size="small"
            title="点击预览"
            @click="emit('preview', item.fileId)"
          >
            预览
          </el-button>
          <el-button
            link
            type="primary"
            size="small"
            title="点击下载"
            @click="emit('download', item.fileId)"
          >
            下载
          </el-button>
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.performance-attach-body {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.performance-attach-label {
  flex-shrink: 0;
  font-size: var(--font-size-small);
  color: var(--text);
}

.performance-attach-list {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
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
</style>
