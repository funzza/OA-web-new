<script setup lang="ts">
/**
 * 请款单附件分区组件（任务卡 T-0050 · 分片 C）
 * 对照旧前端 FinancialInvitationApply.vue:198-291：
 * showNewAttach==1 时渲染 4 个分区（attachType 1 资金申请单 / 2 合作方签字扫描件 /
 * 3 合作方签字照片 / 4 小视频），==0 时渲染单一“附件上传”（attachType 5）；
 * 上传成功后回补 attachType 与 fileType（旧 :786-789）；预览/下载/按索引删除
 * （旧 :751-759 直接 splice 无二次确认）由 OaAttachmentUpload 统一承载。
 */
import { computed } from 'vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import { FIN_PAY_ATTACH_TYPES } from '../types'
import { withAttachType } from '../composables/finPayStayPure'

const props = defineProps<{
  modelValue: UploadedFileItem[]
  attachTypes: number[]
  readonly: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem[]): void
}>()

/** 分区定义（标签取共享 FIN_PAY_ATTACH_TYPES，与旧模板逐字一致） */
const attachSections = computed(() =>
  props.attachTypes.map((type) => ({
    type,
    label: FIN_PAY_ATTACH_TYPES.find((item) => item.type === type)?.label || ''
  }))
)

/** 某分区下的附件（旧模板 v-for + v-if="item.attachType==N" 过滤语义） */
function filesOfType(type: number): UploadedFileItem[] {
  return props.modelValue.filter((item) => Number(item.attachType) === type)
}

/** 分区渲染条件：编辑态全渲染；只读态仅渲染有附件的分区（旧只读态空分区无任何文件项） */
function sectionVisible(type: number): boolean {
  return !props.readonly || filesOfType(type).length > 0
}

/** 分区列表变更回写全量附件：替换同类型项并补全 attachType/fileType */
function handleSectionUpdate(type: number, list: UploadedFileItem[]) {
  const patched = list.map((item) => withAttachType(item, type))
  const others = props.modelValue.filter((item) => Number(item.attachType) !== type)
  emit('update:modelValue', [...others, ...patched])
}
</script>

<template>
  <div class="finpay-attach-sections">
    <div v-for="sec in attachSections" :key="sec.type" class="attach-section">
      <template v-if="sectionVisible(sec.type)">
        <label class="attach-label">{{ sec.label }}：</label>
        <OaAttachmentUpload
          :model-value="filesOfType(sec.type)"
          :readonly="props.readonly"
          @update:model-value="(list: UploadedFileItem[]) => handleSectionUpdate(sec.type, list)"
        />
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
.finpay-attach-sections {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.attach-section {
  min-width: 0;
}

.attach-label {
  display: block;
  margin-bottom: 7px;
  font-size: var(--font-size-small);
  color: var(--muted);
  font-weight: 500;
}
</style>
