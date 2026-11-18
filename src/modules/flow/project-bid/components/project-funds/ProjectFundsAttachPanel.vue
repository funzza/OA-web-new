<script setup lang="ts">
/**
 * 工程项目请款申请·项目附件分类面板
 * 对照旧前端 ProjectFundsApply.vue（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 附件类型字典与"新增"弹窗：:222-242（模板）、:686-705（onAddAtta/onAddAttaOk）
 * - 分组上传（按 attachType 归属）：:229-241、:725-741（onImport 回写 attachType/fileType）
 * - 详情回填后按 attachType 反选类型分组：:776-789
 * 上传/预览/下载统一走通用 OaAttachmentUpload（D18：页面不直调上传接口）
 */
import { ref } from 'vue'
import { Plus } from '@element-plus/icons-vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import type { ProjectBidDictItem } from '../../types'

const props = withDefaults(
  defineProps<{
    /** 全部附件（含 attachType） */
    modelValue: UploadedFileItem[]
    /** 附件类型字典全量（旧 attachTypeList） */
    typeList: ProjectBidDictItem[]
    /** 已选附件类型分组（旧 selAttaList） */
    selectedTypes: ProjectBidDictItem[]
    isFormEdit: boolean
  }>(),
  {
    modelValue: () => [],
    typeList: () => [],
    selectedTypes: () => [],
    isFormEdit: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: UploadedFileItem[]): void
  (e: 'update:selectedTypes', val: ProjectBidDictItem[]): void
}>()

const dialogVisible = ref(false)
// 弹窗内勾选值为字典 keyValue（el-checkbox-group 模型为标量数组），确认时再映射回字典项
const checkedTypes = ref<Array<string | number>>([])

/** 旧 onAddAtta：打开附件类型选择弹窗 */
function openTypeDialog() {
  checkedTypes.value = []
  dialogVisible.value = true
}

/** 旧 onAddAttaOk：勾选类型去重并入已选分组 */
function confirmTypes() {
  const merged = [...props.selectedTypes]
  checkedTypes.value.forEach((keyValue) => {
    const type = props.typeList.find((item) => String(item.keyValue) === String(keyValue))
    if (type && !merged.some((item) => String(item.keyValue) === String(type.keyValue))) {
      merged.push(type)
    }
  })
  emit('update:selectedTypes', merged)
  dialogVisible.value = false
}

/** 某附件类型下的附件行（旧 v-if item.attachType == sub.keyValue） */
function itemsOfType(keyValue: unknown): UploadedFileItem[] {
  return props.modelValue.filter((item) => String(item.attachType) === String(keyValue))
}

/** 旧 onImport：上传结果回写 attachType 后合入全量列表 */
function replaceTypeItems(keyValue: ProjectBidDictItem['keyValue'], list: UploadedFileItem[]) {
  const next = props.modelValue.filter((item) => String(item.attachType) !== String(keyValue))
  list.forEach((item) => next.push({ ...item, attachType: keyValue }))
  emit('update:modelValue', next)
}
</script>

<template>
  <div class="project-funds-attach-panel">
    <div class="panel-header print-none no-print">
      <span class="panel-title">项目附件</span>
      <el-button v-if="isFormEdit" link type="primary" size="small" @click="openTypeDialog">
        <el-icon><Plus /></el-icon> 新增
      </el-button>
    </div>

    <div
      v-for="(sub, subIdx) in selectedTypes"
      :key="String(sub.keyValue ?? subIdx)"
      class="type-group"
    >
      <div class="type-group-label">{{ sub.valueName }}</div>
      <OaAttachmentUpload
        :model-value="itemsOfType(sub.keyValue)"
        :readonly="!isFormEdit"
        @update:model-value="(list) => replaceTypeItems(sub.keyValue, list)"
      />
    </div>

    <div v-if="selectedTypes.length === 0" class="empty-tip">尚未选择附件类型</div>

    <!-- 附件类型选择弹窗（旧"选择附件类型"b-modal，多选） -->
    <el-dialog
      v-model="dialogVisible"
      title="选择附件类型"
      width="420px"
      center
      destroy-on-close
      class="attach-type-dialog"
    >
      <el-checkbox-group v-model="checkedTypes">
        <el-checkbox
          v-for="(item, idx) in typeList"
          :key="String(item.keyValue ?? idx)"
          :value="item.keyValue ?? ''"
          :disabled="selectedTypes.some((s) => String(s.keyValue) === String(item.keyValue))"
        >
          {{ item.valueName }}
        </el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :disabled="checkedTypes.length === 0" @click="confirmTypes">
          保存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.project-funds-attach-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;

  .panel-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--blue);
  }
}

.type-group {
  display: flex;
  flex-direction: column;
  gap: 6px;

  .type-group-label {
    font-size: var(--font-size-small);
    color: var(--text);
    font-weight: 500;
  }
}

.empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.attach-type-dialog {
  :deep(.el-checkbox-group) {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
}
</style>
