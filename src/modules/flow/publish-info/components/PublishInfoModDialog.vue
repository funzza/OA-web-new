<script setup lang="ts">
/**
 * 通用信息发布「存为模板」弹窗（任务卡 T-0046 分片 A）
 * 对照旧 NewsContent.vue:237-244（存为模板 b-modal：模板名称/描述均 maxlength 30）
 * 保存口径见旧 onTplOk :707-714（saveMod 载荷：modName/modDesc/attachs/infoDetail）
 */
import { ref, watch } from 'vue'
import type { PublishInfoModModel } from '../types'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', mod: PublishInfoModModel): void
}>()

/** 弹窗内编辑的模板信息（每次打开重置，避免沿用上次输入） */
const localMod = ref<PublishInfoModModel>({ modName: '', modDesc: '' })

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      localMod.value = { modName: '', modDesc: '' }
    }
  }
)

/** 确定：回传模板名称与描述，由父级执行保存 */
function onOk() {
  emit('ok', { modName: localMod.value.modName, modDesc: localMod.value.modDesc })
}

/** 取消：关闭弹窗 */
function onCancel() {
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="props.modelValue"
    title="存为模板"
    width="480px"
    @update:model-value="(val) => emit('update:modelValue', val)"
  >
    <el-form label-width="90px">
      <el-form-item label="模板名称：">
        <el-input
          v-model="localMod.modName"
          maxlength="30"
          placeholder="请输入.."
          show-word-limit
        />
      </el-form-item>
      <el-form-item label="模板描述：">
        <el-input
          v-model="localMod.modDesc"
          maxlength="30"
          placeholder="请输入.."
          show-word-limit
        />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" @click="onOk">确定</el-button>
    </template>
  </el-dialog>
</template>
