<script setup lang="ts">
/**
 * 投标/中标流程分类附件上传区
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BidProject.vue:173-235（招标公告截图 attachType=1 / 招标文件 2 / 清单文件 3 三个独立上传框）
 * - BidResult.vue:224-393（中标公告 1 / 招标文件 2 / 投标文件 3 / 清单文件 4 / 资格预审文件 5 / 投标参与单位 6）
 * 复用共享 OaAttachmentUpload（v-model + readonly），在上传成功回写时按 attachType 打标，
 * 使同一 attachs 列表可按类别拆分展示与校验（旧代码 onImport 的 res[0].attachType = idx 语义）。
 */
import { computed } from 'vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'

const props = withDefaults(
  defineProps<{
    /** 全量附件列表（含各 attachType） */
    modelValue: UploadedFileItem[]
    /** 本分类的附件类型编码（旧 onImport 的 idx） */
    attachType: number
    /** 只读态（旧 isFormEdit 反向控制上传与删除） */
    readonly?: boolean
    /** 分类标题（旧 label 文案） */
    title?: string
    /** 上传提示文案 */
    uploadTip?: string
  }>(),
  {
    readonly: false,
    title: '',
    uploadTip: '点击或选择文件上传，支持按住 Ctrl 多选'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem[]): void
}>()

/** 本分类附件（旧 v-for + v-if="item.attachType==N" 过滤语义） */
const categoryItems = computed(() =>
  (props.modelValue || []).filter((item) => item.attachType === props.attachType)
)

/** 分类列表变更回写：新上传项补 attachType，其余分类原样保留 */
function onCategoryUpdate(next: UploadedFileItem[]) {
  const tagged = next.map((item) =>
    item.attachType === undefined || item.attachType === null
      ? { ...item, attachType: props.attachType }
      : item
  )
  const others = (props.modelValue || []).filter((item) => item.attachType !== props.attachType)
  emit('update:modelValue', [...others, ...tagged])
}
</script>

<template>
  <div class="bid-attach-section">
    <label v-if="title" class="attach-label">{{ title }}</label>
    <OaAttachmentUpload
      :model-value="categoryItems"
      :readonly="readonly"
      :upload-tip="uploadTip"
      @update:model-value="onCategoryUpdate"
    />
  </div>
</template>

<style scoped lang="scss">
.bid-attach-section {
  width: 100%;

  .attach-label {
    display: block;
    font-size: var(--font-size-small);
    color: var(--muted);
    margin-bottom: 7px;
    min-height: 18px;
  }
}
</style>
