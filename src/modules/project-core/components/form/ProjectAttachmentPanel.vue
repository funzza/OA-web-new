<script setup lang="ts">
/**
 * 项目附件分组与上传面板（T-0032）
 * 对照旧 Edit.vue:679-712、Detail.vue:674-703。
 * LI-111④：上传统一 uploadAttachmentApi，预览/下载走 useProjectFileActions，无明文 token。
 */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { uploadAttachmentApi } from '@/api/file'
import { useDict } from '@/components/dict/useDict'
import { useProjectFileActions } from '../../composables/useProjectFileActions'
import type { ProjectAttachmentRow } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{ modelValue?: ProjectAttachmentRow[]; readonly?: boolean }>(),
  { modelValue: () => [], readonly: false }
)
const emit = defineEmits<{ (e: 'update:modelValue', rows: ProjectAttachmentRow[]): void }>()

const { items: attachTypeItems } = useDict('custom', () => 'attachType')
const { preview, download } = useProjectFileActions()
const dialogVisible = ref(false)
const checkedTypes = ref<Array<string | number>>([])
const extraTypes = ref<Array<{ keyValue: string | number; valueName: string }>>([])
const fileInputRef = ref<HTMLInputElement | null>(null)
const activeAttachType = ref<string | number>('')
const rows = computed(() => props.modelValue)

const groups = computed(() => {
  const result: Array<{ keyValue: string | number; valueName: string }> = []
  const seen = new Set<string>()
  const add = (keyValue: string | number, valueName: string) => {
    const key = String(keyValue)
    if (!key || seen.has(key)) return
    seen.add(key)
    result.push({ keyValue, valueName })
  }
  rows.value.forEach((row) => {
    if (row.attachType !== undefined && row.attachType !== '') {
      add(row.attachType, String(row.attachTypeName ?? row.attachType))
    }
  })
  extraTypes.value.forEach((item) => add(item.keyValue, item.valueName))
  return result
})

function groupFiles(attachType: string | number): ProjectAttachmentRow[] {
  return rows.value.filter((row) => String(row.attachType) === String(attachType))
}

function updateRows(next: ProjectAttachmentRow[]): void {
  emit('update:modelValue', next)
}

function openTypeDialog(): void {
  checkedTypes.value = []
  dialogVisible.value = true
}

function confirmTypes(): void {
  attachTypeItems.value
    .filter((item) => checkedTypes.value.map(String).includes(String(item.keyValue)))
    .forEach((item) => {
      const exists = groups.value.some((group) => String(group.keyValue) === String(item.keyValue))
      if (!exists)
        extraTypes.value.push({
          keyValue: item.keyValue ?? '',
          valueName: String(item.valueName ?? '')
        })
    })
  dialogVisible.value = false
}

function triggerUpload(attachType: string | number): void {
  activeAttachType.value = attachType
  fileInputRef.value?.click()
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  if (files.length === 0) return
  const uploaded = await uploadAttachmentApi(files)
  const next = [...rows.value]
  uploaded.forEach((file) => {
    // 仅写入后端 ProjectAttach 契约字段（fileId/fileName/filePath/attachType/attachTypeName，
    // 见 backend dto/ProjectAttach.java:11-13 与 sys/dto/FileInfo.java:12-14），
    // 不转发上传接口附带的 fileType/url 等非契约字段。
    next.push({
      fileId: file.fileId,
      fileName: file.fileName,
      filePath: file.filePath,
      attachType: activeAttachType.value,
      attachTypeName:
        groups.value.find((group) => String(group.keyValue) === String(activeAttachType.value))
          ?.valueName ?? String(activeAttachType.value)
    })
  })
  updateRows(next)
  input.value = ''
  ElMessage.success({ message: '上传成功', duration: 1200 })
}

function removeFile(row: ProjectAttachmentRow): void {
  updateRows(rows.value.filter((item) => item !== row))
}
</script>

<template>
  <div class="project-table-card">
    <div class="project-table-toolbar">
      <p class="project-table-title">项目附件</p>
      <el-button v-if="!props.readonly" type="primary" size="small" @click="openTypeDialog"
        >新增附件类型</el-button
      >
    </div>
    <input
      ref="fileInputRef"
      class="hidden-file-input"
      type="file"
      multiple
      @change="onFileChange"
    />
    <div v-if="groups.length === 0" class="project-empty">暂无附件</div>
    <div v-for="group in groups" :key="String(group.keyValue)" class="attachment-group">
      <div class="attachment-group-header">
        <span class="attachment-group-title">{{ group.valueName }}</span>
        <el-button
          v-if="!props.readonly"
          type="primary"
          link
          size="small"
          @click="triggerUpload(group.keyValue)"
          >上传附件</el-button
        >
      </div>
      <div
        v-for="row in groupFiles(group.keyValue)"
        :key="String(row.fileId ?? row.fileName)"
        class="attachment-row"
      >
        <span class="attachment-name">{{ row.fileName }}</span>
        <el-button type="primary" link size="small" @click="preview(row.fileId)">预览</el-button>
        <el-button type="primary" link size="small" @click="download(row.fileId)">下载</el-button>
        <el-button v-if="!props.readonly" type="danger" link size="small" @click="removeFile(row)"
          >删除</el-button
        >
      </div>
    </div>
    <el-dialog v-model="dialogVisible" title="选择附件类型" width="520px">
      <el-checkbox-group v-model="checkedTypes">
        <el-checkbox
          v-for="item in attachTypeItems"
          :key="String(item.keyValue)"
          :value="item.keyValue"
        >
          {{ item.valueName }}
        </el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :disabled="checkedTypes.length === 0" @click="confirmTypes"
          >保存</el-button
        >
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';

.hidden-file-input {
  display: none;
}

.attachment-group {
  padding: 8px 0;
  border-top: 1px solid var(--line);
}

.attachment-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.attachment-group-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.attachment-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
}

.attachment-name {
  font-size: var(--font-size-small);
  color: var(--blue);
  cursor: pointer;
}
</style>
