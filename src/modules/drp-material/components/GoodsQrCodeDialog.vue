<script setup lang="ts">
/**
 * 物资二维码预览弹窗
 * 经 buildFileUrlByPath 构造免鉴权 /dlfile/imgGoods/{goodsId}.jpg 地址，
 * 严禁传递或拼接冗余 token 查询串（SEC-005 / LI-102③）。
 */
import { computed } from 'vue'
import { buildFileUrlByPath } from '@/api/file-url'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    goodsId?: number | string
    goodsName?: string
  }>(),
  {
    modelValue: false,
    goodsId: '',
    goodsName: ''
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const imgPath = computed(() =>
  props.goodsId ? buildFileUrlByPath(`/imgGoods/${props.goodsId}.jpg`) : ''
)
</script>

<template>
  <!-- DEFECT-04（T-0058）：纯展示二维码弹窗，公共层 OaDialog 的 onConfirm 只派发
       confirm 事件不自动关窗（表单弹窗依赖该校验/保存成功后手动关窗，严禁改公共层），
       故此处补绑 @confirm 让「关闭」按钮关闭弹窗。 -->
  <OaDialog
    v-model="visible"
    :title="goodsName"
    width="360px"
    :show-cancel="false"
    confirm-text="关闭"
    @confirm="visible = false"
  >
    <div class="qr-body">
      <img v-if="imgPath" :src="imgPath" :alt="goodsName" class="qr-img" />
      <span v-else class="qr-empty">暂无二维码</span>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.qr-body {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
}

.qr-img {
  max-width: 100%;
}

.qr-empty {
  font-size: var(--font-size-small);
  color: var(--muted);
}
</style>
