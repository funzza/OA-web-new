<script setup lang="ts">
/**
 * 招标/中标公告链接跳转锚点
 * 当 URL 满足白名单校验时渲染外链跳转入口，点击收口至平台适配器 openExternalUrl 并捕获异常。
 */
import { ElMessage } from 'element-plus'
import { openExternalUrl } from '@/core/platform'
import { isUrlText } from '../../utils/projectBidPure'

const props = withDefaults(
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

async function handleOpenUrl(): Promise<void> {
  try {
    const opened = await openExternalUrl(props.url)
    if (!opened) {
      ElMessage.warning('无法打开外部链接，请检查链接地址或浏览器弹窗设置')
    }
  } catch {
    ElMessage.warning('打开外部链接失败，请稍后重试')
  }
}
</script>

<template>
  <a
    v-if="isUrlText(url)"
    :href="url"
    target="_blank"
    rel="noopener noreferrer"
    class="bid-url-link"
    :title="title"
    @click.prevent="handleOpenUrl"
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
