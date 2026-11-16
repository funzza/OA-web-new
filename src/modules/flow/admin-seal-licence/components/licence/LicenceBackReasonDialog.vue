<template>
  <el-dialog
    :model-value="visible"
    title="修改证照清单"
    width="520px"
    destroy-on-close
    class="licence-back-reason-dialog"
    @update:model-value="onVisibleChange"
  >
    <el-form label-width="90px">
      <el-form-item label="未归还原因：">
        <el-select
          v-model="reasonValue"
          placeholder="请选择未归还原因"
          style="width: 100%"
          @change="onReasonChange"
        >
          <el-option
            v-for="item in reasonOptions"
            :key="item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="备注说明：">
        <el-input v-model="remarkText" type="textarea" :rows="5" placeholder="请输入备注说明" />
      </el-form-item>
    </el-form>

    <template #footer>
      <el-button @click="onCancel">取消</el-button>
      <el-button type="primary" @click="onConfirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 证照归还「未归还原因」编辑弹窗（旧 LicenceBackApply.vue:126-151）
 * 未归还原因下拉取字典 notBackReason（getDictValuesApi），备注多行文本；
 * onEditOk 回写 remark/notBackReason/notBackReasonName（名称映射由父级 composable 完成）
 */

import { ref, watch } from 'vue'
import type { DictValueOption } from '../../types'

const props = withDefaults(
  defineProps<{
    visible: boolean
    /** 当前行未归还原因键值 */
    notBackReason?: string | number
    /** 当前行备注 */
    remark?: string
    /** 未归还原因字典选项 */
    reasonOptions?: DictValueOption[]
  }>(),
  {
    notBackReason: '',
    remark: '',
    reasonOptions: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'confirm', payload: { notBackReason: string | number; remark: string }): void
  (e: 'cancel'): void
}>()

const reasonValue = ref<string | number>('')
const remarkText = ref('')

// 打开时以当前行值初始化（旧 onUpdateLicence）
watch(
  () => props.visible,
  (val) => {
    if (val) {
      reasonValue.value = props.notBackReason ?? ''
      remarkText.value = props.remark ?? ''
    }
  }
)

function onReasonChange(val: string | number) {
  reasonValue.value = val
}

function onConfirm() {
  emit('confirm', { notBackReason: reasonValue.value, remark: remarkText.value })
}

function onCancel() {
  emit('cancel')
}

function onVisibleChange(val: boolean) {
  if (!val) {
    emit('cancel')
  }
}
</script>
