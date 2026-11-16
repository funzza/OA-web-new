<script setup lang="ts">
/**
 * 招标/中标公告链接跳转锚点
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - BidProject.vue:678-693,170（isUrl 命中后渲染「前往{url}」链接）
 * - BidResult.vue:716-731,216-221（同款 noticeUrl 链接）
 */
import { isUrlText } from '../../utils/projectBidPure'

withDefaults(
  defineProps<{
    /** 链接地址 */
    url: string
    /** 悬浮提示文案 */
    title?: string
  }>(),
  {
    title: '点击访问链接地址'
  }
)
</script>

<template>
  <a v-if="isUrlText(url)" :href="url" target="_Blank" class="bid-url-link" :title="title"
    >前往{{ url }}</a
  >
</template>

<style scoped lang="scss">
.bid-url-link {
  display: inline-block;
  margin-top: 6px;
  font-size: var(--font-size-small);
  color: var(--blue);
  word-break: break-all;
}
</style>
