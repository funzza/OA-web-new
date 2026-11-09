<script setup lang="ts">
/**
 * 物资入库弹窗（T-0027）
 * 对照旧前端 src/views/drp/NewGoodsbaseAdd.vue:154-164（入库弹窗）与 :595-628（onInStore/onInStoreOk）
 * 旧 storeType 固定 0 表示入库、1 表示入库退货（旧 outStore 方法当前无入口，注释保留）。
 */
import { computed, reactive } from 'vue'
import type { InStoreSavePayload } from '@/api/drp-material'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 入库标题（旧 numTitle：入库数量 / 入库退货数量） */
    numTitle?: string
  }>(),
  {
    modelValue: false,
    numTitle: '入库数量'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', payload: InStoreSavePayload): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const form = reactive({
  goodsId: '' as number | string,
  num: '' as number | string,
  storeType: 0,
  remark: ''
})

/** 打开时由外层填充 goodsId */
function reset(goodsId: number | string) {
  form.goodsId = goodsId
  form.num = ''
  form.storeType = 0
  form.remark = ''
}

function onConfirm() {
  emit('confirm', {
    goodsId: form.goodsId,
    num: form.num,
    storeType: 0,
    remark: form.remark
  })
  visible.value = false
}

defineExpose({ reset })
</script>

<template>
  <OaDialog
    v-model="visible"
    title="物品入库"
    width="480px"
    :append-to-body="false"
    @confirm="onConfirm"
  >
    <el-form label-width="110px">
      <el-form-item :label="`${numTitle}：`">
        <el-input v-model="form.num" type="number" maxlength="50" />
      </el-form-item>
      <el-form-item label="备注：">
        <el-input v-model="form.remark" maxlength="100" />
      </el-form-item>
    </el-form>
  </OaDialog>
</template>
