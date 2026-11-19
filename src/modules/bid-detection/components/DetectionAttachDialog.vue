<script setup lang="ts">
/**
 * 检测报告附件弹窗（任务卡 T-0030）
 * 对照旧前端 src/views/detectionServiceManagement/detail.vue:157-174
 * - 报告附件列表：点击文件名 / 「预览」→ onlinePreview；「下载」→ 同源免登下载通道
 * - 附件经 GET /busi/lab/subjectReport/getAttach?wfInstId= 获取（旧 :388-395）
 * - 纯展示弹窗：附件列表由调用方（详情视图）全量控制，重开 / 切换项目时的列表重置
 *   见 DetectionDetailView 的 resetDetailState 与弹窗关闭监听
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import type { BidDetectionFileItem } from '@/api/bid-detection'
import { useBidFileActions } from '../composables/useBidFileActions'
import { pickIdValue } from '../composables/detectionPure'

const props = defineProps<{
  modelValue: boolean
  attaches: BidDetectionFileItem[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const { preview, download } = useBidFileActions()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 附件预览（空 fileId 不下发，useBidFileActions 内部同款判空） */
function previewAttach(item: BidDetectionFileItem) {
  const fileId = pickIdValue(item.fileId)
  if (fileId === null) return
  preview(fileId)
}

/** 附件下载（空 fileId 不下发，useBidFileActions 内部同款判空） */
function downloadAttach(item: BidDetectionFileItem) {
  const fileId = pickIdValue(item.fileId)
  if (fileId === null) return
  download(fileId)
}
</script>

<template>
  <!-- DEFECT-04（T-0058）：纯展示附件列表弹窗，公共层 OaDialog 的 onConfirm 只派发
       confirm 事件不自动关窗（表单弹窗依赖该校验/保存成功后手动关窗，严禁改公共层），
       故此处补绑 @confirm 让「确定」关闭弹窗。 -->
  <OaDialog
    v-model="visible"
    title="报告附件"
    width="720px"
    confirm-text="确定"
    :show-cancel="false"
    @confirm="visible = false"
  >
    <div class="report-attach-body">
      <div v-for="(item, index) in attaches" :key="index" class="file-item">
        <span class="file-name" @click="previewAttach(item)">{{ item.fileName }}</span>
        <el-button link type="primary" size="small" @click="previewAttach(item)">预览</el-button>
        <el-button link type="primary" size="small" @click="downloadAttach(item)">下载</el-button>
      </div>
      <div v-if="!attaches.length" class="empty-tip">暂无附件</div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.report-attach-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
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

.empty-tip {
  padding: 16px 0;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
