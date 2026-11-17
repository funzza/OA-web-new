<script setup lang="ts">
/**
 * 物资二维码预览弹窗（T-0027）
 * 对照旧前端 src/views/drp/GoodsMaintain.vue:73-75,203-207 与
 * src/views/drp/GoodsSearch.vue:60-62,173-177（imgPath 计算属性）
 * 旧地址：${apiBaseUrl}/dlfile/imgGoods/${goodsId}.jpg?token=${token}
 * 新仓统一经 buildFileUrlByPath 构造，token 由调用方显式注入，
 * 避免在页面中直拼 URL（与 LI-102③ 同源治理）。
 */
import { computed } from 'vue'
import { buildFileUrlByPath } from '@/api/file-url'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    goodsId?: number | string
    goodsName?: string
    token?: string | null
  }>(),
  {
    modelValue: false,
    goodsId: '',
    goodsName: '',
    token: null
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
  props.goodsId ? buildFileUrlByPath(`/imgGoods/${props.goodsId}.jpg`, props.token) : ''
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
    :append-to-body="false"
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
