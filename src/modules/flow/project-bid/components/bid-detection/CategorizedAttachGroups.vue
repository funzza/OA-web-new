<script setup lang="ts">
/**
 * 分类附件组（投标立项 3 类 / 中标反馈 6 类共用）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BidProject.vue:173-235（招标公告截图 1 / 招标文件 2 / 清单文件 3）
 * - BidResult.vue:224-393（中标公告 1 / 招标文件 2 / 投标文件 3 / 清单文件 4 / 资格预审文件 5 / 投标参与单位 6）
 * 每组复用 BidAttachUploadSection（按 attachType 打标），删除旧前端逐类重复的上传框模板。
 */
import { computed } from 'vue'
import BidAttachUploadSection from './BidAttachUploadSection.vue'
import type { UploadedFileItem } from '@/api/file'

/** 附件分类配置 */
export interface AttachGroupItem {
  /** 附件类型编码（旧 onImport 的 idx） */
  attachType: number
  /** 分类标题（旧 label 文案） */
  title: string
  /** 上传提示文案（可选） */
  uploadTip?: string
}

const props = withDefaults(
  defineProps<{
    /** 全量附件列表（含各 attachType） */
    modelValue: UploadedFileItem[]
    /** 分类配置（按旧界面顺序排列） */
    groups: AttachGroupItem[]
    /** 只读态（旧 isFormEdit / isSave 反向控制上传与删除） */
    readonly?: boolean
  }>(),
  {
    groups: () => [],
    readonly: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem[]): void
}>()

/** 保持同一响应式附件数组，供父级闭包读取 */
const attachList = computed({
  get: () => props.modelValue,
  set: (val: UploadedFileItem[]) => emit('update:modelValue', val)
})
</script>

<template>
  <div class="categorized-attach-groups">
    <BidAttachUploadSection
      v-for="group in groups"
      :key="group.attachType"
      v-model="attachList"
      :attach-type="group.attachType"
      :title="group.title"
      :upload-tip="group.uploadTip"
      :readonly="readonly"
    />
  </div>
</template>

<style scoped lang="scss">
.categorized-attach-groups {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
</style>
