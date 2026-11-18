<script setup lang="ts">
/**
 * 地域新增/修改弹窗
 * 对照旧前端：src/views/system/area/AreaEdit.vue:1-233 与 src/views/system/area/Area.vue:128-232
 * 表单仅暴露 区域名称/区域编码/排序/是否启用；上级区域（upAreaId/upcode）与等级（areaLevel）
 * 由纯函数 buildAreaSavePayload 按旧 Area.vue:185-199 规则推导
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { saveAreaApi, updateAreaApi, type AreaItem } from '@/api/system/entConfig'
import {
  buildAreaSavePayload,
  createAreaFormModel,
  toSortInputValue,
  validateAreaForm,
  type AreaFormModel
} from '../composables/entConfigPure'
import type { AreaAddType } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 待编辑区域行；为空表示新增 */
    areaRow?: AreaItem | null
    /** 新增类型：顶级 / 子级 */
    addType?: AreaAddType
    /** 添加子级时的上级区域 */
    selectedArea?: AreaItem | null
  }>(),
  { areaRow: null, addType: 'top', selectedArea: null }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const form = reactive<AreaFormModel>(createAreaFormModel())
const saveLoading = ref(false)

/** 弹窗标题（对照旧 Area.vue:133-137） */
const dialogTitle = computed(() =>
  props.addType === 'sub' && props.selectedArea
    ? `区域编辑【上级区域：${props.selectedArea.areaName}】`
    : '区域编辑【顶级区域】'
)

/** 打开时重置/回填表单 */
watch(
  () => props.modelValue,
  (visible) => {
    if (visible) Object.assign(form, createAreaFormModel(props.areaRow))
  },
  { immediate: true }
)

/** 排序输入：el-input-number 仅接受数字，清空时置空串（区域编辑无必填校验，保持旧行为） */
function handleSortChange(value: number | null | undefined) {
  form.sort = value === null || value === undefined ? 0 : value
}

/** 提交保存 */
async function handleConfirm() {
  const result = validateAreaForm(form)
  if (!result.isOk) {
    ElMessage.warning(result.error)
    return
  }
  const payload = buildAreaSavePayload(form, {
    addType: props.addType,
    selectedArea: props.selectedArea
  })
  saveLoading.value = true
  try {
    if (payload.areaId) {
      await updateAreaApi(payload)
      ElMessage.success('修改成功！')
    } else {
      await saveAreaApi(payload)
      ElMessage.success('添加成功！')
    }
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    // 请求失败由拦截器统一提示，保持弹窗打开
  } finally {
    saveLoading.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    :title="dialogTitle"
    width="520px"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="emit('update:modelValue', false)"
  >
    <el-form label-width="110px" class="area-form">
      <el-form-item label="区域名称：" required>
        <el-input v-model="form.areaName" placeholder="区域名称,必填" maxlength="50" />
      </el-form-item>
      <el-form-item label="区域编码：">
        <el-input v-model="form.areaCode" placeholder="区域编码必须唯一" maxlength="50" />
      </el-form-item>
      <el-form-item label="排序：">
        <el-input-number
          :model-value="toSortInputValue(form.sort)"
          :min="0"
          :step="1"
          :precision="0"
          @update:model-value="handleSortChange"
        />
      </el-form-item>
      <el-form-item label="是否启用：">
        <el-switch v-model="form.state" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.area-form {
  padding-top: 12px;
}
</style>
