<template>
  <el-dialog
    :model-value="visible"
    title="请核对填写内容，提交后不可修改！"
    width="85%"
    append-to-body
    :show-close="false"
    :close-on-press-escape="true"
    @update:model-value="emit('update:visible', $event as boolean)"
    @open="emit('open')"
    @close="emit('close')"
  >
    <div class="confirm-actions">
      <el-button type="success" :disabled="submitted" @click="emit('submit')">提交表单</el-button>
      <el-button type="primary" :disabled="submitted" @click="emit('save-draft')"
        >存为草稿</el-button
      >
    </div>
    <div v-if="enableEmployeePerformance" class="confirm-form-area">
      <VFormJsonRenderer ref="confirmRendererRef" :form-json="formJson" :option-data="optionData" />
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 填报确认弹窗（T-0037 report 组）
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）
 * `src/views/performance/myPerformanceManagement/Report.vue:91-98`：
 * 标题/宽度/showClose=false/ESC 关闭逐项一致；「提交表单」「存为草稿」
 * 按钮 employeeFormState==1 禁用（旧 :92-93）；弹窗内第二份只读表单
 * vFormRef2（旧 :95）由本组件暴露 prepareReadOnlyForm 承接旧 openFunction
 * （:731-755）：nextTick → setFormJson → setFormData → 全局禁用
 * （旧 disableForm 以渲染层 setGlobalDisabled(true) 等价）。
 * 数据不经 :form-data 绑定（旧为 open 时一次性 setFormData(employeeList)），
 * 由 prepareReadOnlyForm 显式写入。
 */
import { nextTick, ref } from 'vue'
import type { EvaluationFormDataMap } from '@/api/performance-v1'
import { VFormJsonRenderer, type VFormDocument } from '@/flow/dynamic-form'

const props = defineProps<{
  /** 弹窗显隐（旧 showModal） */
  visible: boolean
  /** 控制弹窗内表单渲染（旧 enableEmployeePerformance） */
  enableEmployeePerformance: boolean
  /** employeeFormState==1 时提交/草稿按钮禁用 */
  submitted: boolean
  /** 与主表单同一份归一 formJson */
  formJson: VFormDocument
  /** 联动选项数据源（旧 optionData，恒为空对象） */
  optionData: EvaluationFormDataMap
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'open'): void
  (e: 'close'): void
  (e: 'submit'): void
  (e: 'save-draft'): void
}>()

const confirmRendererRef = ref<InstanceType<typeof VFormJsonRenderer> | null>(null)

/**
 * 弹窗打开时把当前填报数据复制为只读展示（旧 openFunction :731-736 +
 * setFormJsonHelper :737-742 + setFormDataHelper :743-748 + disableForm2Helper
 * :750-755）。setFormData 只覆盖渲染层已存在键（渲染层语义，与旧一致）。
 */
async function prepareReadOnlyForm(employeeList: EvaluationFormDataMap): Promise<void> {
  await nextTick()
  const renderer = confirmRendererRef.value
  if (!renderer) return
  renderer.setFormJson(props.formJson)
  renderer.setFormData(employeeList)
  renderer.setGlobalDisabled(true)
}

defineExpose({ prepareReadOnlyForm })
</script>

<style scoped lang="scss">
.confirm-actions {
  position: absolute;
  top: 20px;
  right: 10px;
}

.confirm-form-area {
  width: 90%;
  margin: auto;
}
</style>
