<script setup lang="ts">
/**
 * 员工管理-人员附件面板（T-0022：/crm/staff 详细信息页签）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue:110-138（附件类型分段 + 上传/预览/下载/删除）、
 * :412-421（选择附件类型弹窗）、:806-815（保存）
 * 附件上传/预览/下载复用公共组件 OaAttachmentUpload。
 */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import type { StaffFileAttachItem } from '@/api/crm/hr'

const props = defineProps<{
  /** 字典 staffFileInfoType 全部选项 */
  attachTypeItems: Array<{ keyValue?: string | number; valueName?: string }>
  /** 已添加的附件类型（切换员工时重置，修旧跨员工累积） */
  usedAttachTypes: Array<{ keyValue: string; valueName: string }>
  /** 当前员工全部附件（含 attachType） */
  attachs: StaffFileAttachItem[]
}>()

const emit = defineEmits<{
  (e: 'add-types', keys: string[]): void
  (e: 'update-attachs', typeKey: string, items: StaffFileAttachItem[]): void
  (e: 'save'): void
}>()

/** 附件类型选择弹窗 */
const typeDialogVisible = ref(false)
const checkedTypes = ref<string[]>([])

/** 候选类型（过滤已添加） */
const typeOptions = computed(() => {
  const used = new Set(props.usedAttachTypes.map((item) => String(item.keyValue)))
  return props.attachTypeItems
    .map((item) => ({
      keyValue: String(item.keyValue ?? ''),
      valueName: String(item.valueName ?? '')
    }))
    .filter((item) => item.keyValue && !used.has(item.keyValue))
})

function openTypeDialog() {
  checkedTypes.value = []
  typeDialogVisible.value = true
}

function confirmTypeDialog() {
  if (checkedTypes.value.length === 0) {
    ElMessage.warning('请至少选择一种附件类型')
    return
  }
  emit('add-types', checkedTypes.value)
  typeDialogVisible.value = false
}

/** 某类型下的附件（旧 :124 v-if="item.attachType == sub.keyValue"） */
function attachsFor(typeKey: string): UploadedFileItem[] {
  return props.attachs
    .filter((item) => String(item.attachType ?? '') === String(typeKey))
    .map((item) => ({
      fileId: item.fileId,
      fileName: item.fileName ?? '',
      filePath: item.filePath
    }))
}

/**
 * 上传回填 → 人员附件契约（旧 Staff.vue:1236-1238 onImportFileInfo 原样 push 上传结果对象后补 attachType）
 * 按后端 StaffFileAttachDto（FileInfo + attachType/attachTypeName）保留同构字段，不做任何强制类型转换
 */
function toAttachItems(items: UploadedFileItem[]): StaffFileAttachItem[] {
  return items.map((item) => ({ ...item }))
}
</script>

<template>
  <div class="staff-attachment-panel">
    <div class="panel-toolbar">
      <span class="panel-title">人员附件</span>
      <div class="toolbar-actions">
        <el-button type="success" size="small" @click="openTypeDialog">附件类型</el-button>
        <el-button type="primary" size="small" @click="emit('save')">保存</el-button>
      </div>
    </div>

    <div v-if="usedAttachTypes.length === 0" class="empty-tip">
      请先点击「附件类型」选择附件分类
    </div>

    <div v-for="sub in usedAttachTypes" :key="sub.keyValue" class="attach-type-block">
      <div class="attach-type-title">{{ sub.valueName }}</div>
      <OaAttachmentUpload
        :model-value="attachsFor(sub.keyValue)"
        :title="`${sub.valueName}附件`"
        upload-tip="点击或选择文件上传，支持按住 Ctrl 多选"
        @update:model-value="(items) => emit('update-attachs', sub.keyValue, toAttachItems(items))"
      />
    </div>

    <el-dialog v-model="typeDialogVisible" title="选择附件类型" width="460px" append-to-body>
      <el-checkbox-group v-model="checkedTypes" class="type-check-group">
        <el-checkbox v-for="item in typeOptions" :key="item.keyValue" :value="item.keyValue">
          {{ item.valueName }}
        </el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="typeDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmTypeDialog">保存</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.staff-attachment-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;

  .panel-title {
    font-size: var(--font-size-small);
    font-weight: 600;
    color: var(--text);
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
}

.empty-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.attach-type-block {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 12px 14px;
}

.attach-type-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
  margin-bottom: 8px;
}

.type-check-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
