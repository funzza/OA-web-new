<script setup lang="ts">
/**
 * 证照附件管理弹窗（T-0028）
 * 对照旧前端：src/views/licenceManage/Maintain.vue:446-483（弹窗结构）、
 * :1020-1069（onImport 上传并绑定）、:1091-1115（deleteFile 删除）、
 * src/views/licenceManage/Search.vue:290-318（查看附件弹窗）
 * 上传链路：POST /upload 上传文件 → POST /licence/info/addAttachs 绑定证照（旧 onImport 原样保留）
 */
import { computed, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { addAttachsApi, listAttachsApi, removeAttachsApi } from '@/api/licence'
import type { LicenceAttachItem, LicenceInfoItem } from '@/api/licence'
import type { UploadedFileItem } from '@/api/file'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 当前证照行（旧 this.licence） */
    licence?: LicenceInfoItem | null
    /** 证照类别：1 公司证照 / 2 个人证照 */
    licenceType: number
    /**
     * 只读模式（证照查询页）：隐藏上传区与勾选列，底部仅保留关闭
     * （旧 Search.vue:290-318 证照附件弹窗为纯只读：仅展示 + 预览/下载）
     */
    readonly?: boolean
  }>(),
  { licence: null, readonly: false }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
  (e: 'preview', fileId: number | string): void
  (e: 'download', fileId: number | string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 附件列表（旧 attachs，元素为 { attInfo, seqId }） */
const attachs = ref<LicenceAttachItem[]>([])
/** 勾选的附件 seqId（旧 seqIds） */
const seqIds = ref<(number | string)[]>([])
const loading = ref(false)

/** 加载附件列表（旧 getListAttachs） */
async function loadAttachs() {
  const licenceId = props.licence?.licenceId
  if (licenceId === undefined || licenceId === null || licenceId === '') return
  loading.value = true
  try {
    attachs.value = (await listAttachsApi({ licenceId })) || []
  } finally {
    loading.value = false
  }
}

/** 勾选变化（旧 checkedChangeSeqId/isCheckedSeqId） */
function handleSelectionChange(rows: LicenceAttachItem[]) {
  seqIds.value = rows.map((row) => row.seqId ?? '')
}

/** 上传成功：绑定到当前证照并刷新（旧 Maintain.vue:1045-1060） */
async function handleUploadSuccess(items: UploadedFileItem[]) {
  const licenceId = props.licence?.licenceId
  if (licenceId === undefined || licenceId === null || licenceId === '') return
  const payload = items.map((item) => ({ licenceId, attachId: item.fileId }))
  if (payload.length === 0) return
  await addAttachsApi(payload)
  ElMessage.success({ message: '上传成功！', duration: 1500 })
  await loadAttachs()
  emit('saved')
}

/** 单行删除附件（修复 P1-4：对齐旧 Maintain.vue:474,1091-1115 deleteFile(seqId) 单行删除入口） */
async function handleDeleteSingle(seqId: number | string) {
  if (seqId === '' || seqId == null) return
  try {
    await ElMessageBox.confirm('您确认要删除该条数据？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeAttachsApi([seqId])
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  seqIds.value = seqIds.value.filter((id) => id !== seqId)
  await loadAttachs()
  emit('saved')
}

/** 删除勾选附件（旧 deleteFile(0)：removeAttachs 批量删除；修复 P1-4：未勾选时给出提示） */
async function handleDeleteChecked() {
  if (seqIds.value.length === 0) {
    ElMessage.warning({ message: '请先勾选要删除的附件', duration: 1500 })
    return
  }
  try {
    await ElMessageBox.confirm('您确认要删除选中的数据？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  await removeAttachsApi(seqIds.value)
  ElMessage.success({ message: '删除成功！', duration: 1500 })
  seqIds.value = []
  await loadAttachs()
  emit('saved')
}

watch(
  () => [props.modelValue, props.licence],
  ([val]) => {
    if (val) {
      seqIds.value = []
      attachs.value = []
      void loadAttachs()
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    title="证照附件"
    width="720px"
    :confirm-text="props.readonly ? '关闭' : '删除选中'"
    :show-cancel="!props.readonly"
    :confirm-loading="loading"
    @confirm="props.readonly ? (visible = false) : handleDeleteChecked()"
    @cancel="visible = false"
  >
    <div class="attach-info">
      <span v-if="licenceType == 2">姓名：{{ licence?.ownerName || '' }}</span>
      <span v-if="licenceType == 1">证照名称：{{ licence?.professionalName || '' }}</span>
      <span v-if="licenceType == 2">专业名词：{{ licence?.professionalName || '' }}</span>
      <span>证照类型：{{ licence?.cateName || '' }}</span>
    </div>

    <div v-if="!props.readonly" class="attach-upload">
      <OaAttachmentUpload
        :model-value="[]"
        upload-tip="文件选择框按住ctrl多选"
        @upload-success="handleUploadSuccess"
      />
    </div>

    <el-table
      v-loading="loading"
      :data="attachs"
      row-key="seqId"
      @selection-change="handleSelectionChange"
    >
      <el-table-column v-if="!props.readonly" type="selection" width="45" />
      <el-table-column label="附件名称" min-width="220">
        <template #default="{ row }">
          <span class="file-name" @click="emit('preview', row.attInfo?.fileId ?? '')">
            {{ row.attInfo?.fileName }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="180" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="emit('preview', row.attInfo?.fileId ?? '')"
            >预览</el-button
          >
          <el-button link type="primary" @click="emit('download', row.attInfo?.fileId ?? '')"
            >下载</el-button
          >
          <el-button
            v-if="!props.readonly"
            link
            type="danger"
            @click="handleDeleteSingle(row.seqId ?? '')"
            >删除</el-button
          >
        </template>
      </el-table-column>
    </el-table>
  </OaDialog>
</template>

<style scoped lang="scss">
.attach-info {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.attach-upload {
  margin-bottom: 12px;
}

.file-name {
  color: var(--blue);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}
</style>
