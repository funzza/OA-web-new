<script setup lang="ts">
/**
 * 环节新增/编辑弹窗（/flow/tache）
 * 对照旧前端：src/views/flow/manage/tache/TacheEdit.vue:1-243
 * 字段与校验：环节名称必填（maxlength 30）、环节编码/环节描述/监听器/监听器描述选填，
 * 启用状态默认 1、环节类型默认 2（旧 formData 默认值原样承接）；
 * 保存入参对齐后端 TfmTache 实体字段（无 memo/seqId）。
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  addTacheApi,
  updateTacheApi,
  type TacheItem,
  type TacheSavePayload
} from '@/api/flow/engineManage'
import { validateTacheForm, type TacheEditFormModel } from '../composables/useTacheManage'
import { normalizeEngineNumber } from '../composables/engineManagePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    tache?: TacheItem | null
    appendToBody?: boolean
  }>(),
  {
    tache: null,
    appendToBody: true
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const saveLoading = ref(false)

/** 表单默认值（旧 TacheEdit.vue:43-83 formData 默认值原样承接） */
function createTacheForm(): TacheEditFormModel {
  return {
    tacheId: undefined,
    tacheName: '',
    tacheCode: '',
    tacheType: 2,
    state: 1,
    tacheDesc: '',
    listenerList: '',
    listenerDesc: ''
  }
}

const form = reactive<TacheEditFormModel>(createTacheForm())

/** 启用状态选项（旧 TacheEdit.vue:99-105 stateOptions） */
const stateOptions = [
  { value: 1, label: '启用' },
  { value: 0, label: '停用' }
]

/** 弹窗打开时加载数据，关闭时重置表单（对齐旧 watch editorModal） */
watch(
  () => [props.modelValue, props.tache],
  ([val]) => {
    if (val) {
      loadFormFieldData()
    } else {
      Object.assign(form, createTacheForm())
    }
  },
  { immediate: true }
)

/** 回填编辑数据（对齐旧 loadFormFieldData，防御空串 ""） */
function loadFormFieldData() {
  const base = createTacheForm()
  if (props.tache) {
    base.tacheId = props.tache.tacheId
    base.tacheName = props.tache.tacheName || ''
    base.tacheCode = props.tache.tacheCode || ''
    base.tacheDesc = props.tache.tacheDesc || ''
    base.tacheType = normalizeEngineNumber(props.tache.tacheType, 2)
    base.listenerList = props.tache.listenerList == null ? '' : String(props.tache.listenerList)
    base.listenerDesc = props.tache.listenerDesc == null ? '' : String(props.tache.listenerDesc)
    base.state = normalizeEngineNumber(props.tache.state, 1)
  }
  Object.assign(form, base)
}

/** 提交保存：有 tacheId 走修改接口，否则走新增接口 */
async function handleSubmit() {
  const error = validateTacheForm(form)
  if (error) {
    ElMessage.warning(error)
    return
  }

  const payload: TacheSavePayload = {
    tacheName: form.tacheName.trim(),
    tacheCode: form.tacheCode,
    tacheDesc: form.tacheDesc,
    tacheType: form.tacheType,
    listenerList: form.listenerList,
    listenerDesc: form.listenerDesc,
    state: form.state
  }
  if (form.tacheId) {
    payload.tacheId = form.tacheId
  }

  saveLoading.value = true
  try {
    if (payload.tacheId) {
      await updateTacheApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await addTacheApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    emit('update:modelValue', false)
  } catch (err: unknown) {
    // 失败提示以后端返回 message 为准（对齐旧 TacheEdit.vue:210/221）
    const fallback = payload.tacheId ? '修改失败！' : '添加失败！'
    ElMessage.error(err instanceof Error ? err.message : fallback)
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="环节信息录入"
    width="720px"
    :append-to-body="props.appendToBody"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="96px" class="tache-form">
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="环节名称" required>
            <el-input v-model="form.tacheName" placeholder="请输入环节名称" maxlength="30" />
          </el-form-item>
          <el-form-item label="环节编码">
            <el-input v-model="form.tacheCode" placeholder="环节编码，选填" />
          </el-form-item>
          <el-form-item label="环节描述">
            <el-input
              v-model="form.tacheDesc"
              type="textarea"
              :rows="4"
              resize="none"
              maxlength="256"
              placeholder="环节描述，选填"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="启用状态" required>
            <el-select v-model="form.state" placeholder="请选择是否启用..." class="form-select">
              <el-option
                v-for="item in stateOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="监听器">
            <el-input v-model="form.listenerList" placeholder="监听器用‘,’分隔，选填" />
          </el-form-item>
          <el-form-item label="监听器描述">
            <el-input
              v-model="form.listenerDesc"
              type="textarea"
              :rows="4"
              resize="none"
              maxlength="256"
              placeholder="监听器描述，选填"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.tache-form {
  padding-top: 12px;
}

.form-select {
  width: 100%;
}
</style>
