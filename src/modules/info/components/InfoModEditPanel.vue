<script setup lang="ts">
/**
 * 信息模板编辑面板（任务卡 T-0020，/info/mod 编辑态）
 * 对照旧前端：src/views/info/mod/Index.vue:60-102（编辑态结构）、
 * :225-256（附件上传）、:267-282（新增/编辑）、:350-363（保存）
 * 富文本统一使用 OaRichText（wangEditor 5 + Quill 适配层，D6.1 / LI-034）
 * 附件统一使用 OaAttachmentUpload（上传/预览/下载/删除行为与旧 util 一致）
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import type { UploadedFileItem } from '@/api/file'
import { saveInfoModApi, updateInfoModApi, type InfoModItem } from '@/api/info'
import { canSaveInfoMod } from '../composables/infoPure'
import OaRichText from './OaRichText.vue'

const props = defineProps<{
  /** 当前编辑的模板；infoModId 为空表示新增 */
  mod: InfoModItem
  /** 删除确认中（禁用保存按钮，避免重复提交） */
  removing?: boolean
}>()

const emit = defineEmits<{
  (e: 'saved'): void
  (e: 'removed'): void
  (e: 'cancel'): void
}>()

interface ModFormModel {
  infoModId: number | string
  modName: string
  modDesc: string
  infoDetail: string
  attachs: UploadedFileItem[]
}

/**
 * 模板编辑表单初始值工厂（T-0062）
 * 打开「新增」或切换编辑行时全量重置，杜绝残留上一条记录的 id 或附件数组
 */
function createInitialModForm(mod: InfoModItem | null | undefined): ModFormModel {
  return {
    infoModId: mod?.infoModId ?? '',
    modName: mod?.modName ?? '',
    modDesc: mod?.modDesc ?? '',
    infoDetail: mod?.infoDetail ?? '',
    // 后端 Jackson2Object 全局 null -> ""，附件数组同样可能为 null；深拷贝避免共享引用
    attachs: Array.isArray(mod?.attachs) ? [...(mod?.attachs ?? [])] : []
  }
}

const saving = ref(false)

const form = reactive<ModFormModel>(createInitialModForm(null))

/** 保存按钮可用性（旧 mod/Index.vue:193-195 的 ok computed） */
const canSave = computed(() => canSaveInfoMod(form))

/** 全量重置：新增态为空，编辑态回填当前行（T-0062） */
function resetForm() {
  Object.assign(form, createInitialModForm(props.mod))
}

watch(
  () => props.mod,
  () => resetForm(),
  { immediate: true, deep: true }
)

async function handleSave() {
  if (!canSave.value) return
  saving.value = true
  try {
    const payload: Partial<InfoModItem> = {
      infoModId: form.infoModId || undefined,
      modName: form.modName,
      modDesc: form.modDesc,
      infoDetail: form.infoDetail,
      attachs: form.attachs
    }
    if (form.infoModId) {
      await updateInfoModApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await saveInfoModApi(payload)
      ElMessage.success('保存成功！')
    }
    emit('saved')
  } catch {
    ElMessage.error(form.infoModId ? '修改失败！' : '保存失败！')
  } finally {
    saving.value = false
  }
}

function handleRemove() {
  if (!form.infoModId) return
  emit('removed')
}
</script>

<template>
  <div class="info-mod-edit-panel">
    <div class="panel-actions">
      <el-button type="primary" :icon="Document" @click="emit('cancel')">返回列表</el-button>
    </div>

    <el-form label-width="110px" class="mod-form">
      <el-form-item label="模板名称：" required>
        <el-input v-model="form.modName" placeholder="请输入.." maxlength="100" />
      </el-form-item>

      <el-form-item label="模板描述：" required>
        <el-input v-model="form.modDesc" placeholder="请输入.." maxlength="200" />
      </el-form-item>

      <el-form-item label="模板附件：">
        <OaAttachmentUpload v-model="form.attachs" title="模板附件" />
      </el-form-item>

      <el-form-item label="信息内容：">
        <OaRichText v-model="form.infoDetail" :height="460" />
      </el-form-item>

      <el-form-item label=" ">
        <el-button type="primary" :loading="saving" :disabled="!canSave" @click="handleSave">
          保存模板
        </el-button>
        <el-button
          v-if="form.infoModId"
          type="danger"
          plain
          :loading="props.removing"
          @click="handleRemove"
        >
          删除模板
        </el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.panel-actions {
  margin-bottom: 16px;
}

.mod-form {
  max-width: 960px;
}
</style>
