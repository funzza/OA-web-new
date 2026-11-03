<template>
  <span class="brand-mark" :class="`brand-mark--${size}`" aria-hidden="true">
    <img
      v-if="logoUrl && !logoFailed"
      :src="logoUrl"
      class="brand-logo-img"
      alt=""
      @error="logoFailed = true"
    />
    <span v-else class="brand-letter">HF</span>
  </span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

/**
 * 品牌标识：有企业 Logo 地址时显示图片，图片加载失败或无地址时回退样板斜体红字 HF 字标
 * 依据：样板 styles.css:8 .brand-letter；任务卡 T-0003 §3.2（userInfo.logoId）
 */
const props = withDefaults(
  defineProps<{
    logoUrl?: string
    size?: 'md' | 'lg'
  }>(),
  {
    logoUrl: '',
    size: 'md'
  }
)

const logoFailed = ref<boolean>(false)

// 换了新的 Logo 地址（例如切换账号）时重新尝试加载
watch(
  () => props.logoUrl,
  () => {
    logoFailed.value = false
  }
)
</script>

<style scoped lang="scss">
.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.brand-logo-img {
  display: block;
  object-fit: contain;
}

.brand-letter {
  font-family: Arial, sans-serif;
  font-style: italic;
  font-weight: 800;
  color: var(--nav-brand-red);
  letter-spacing: -4px;
  padding-right: 4px;
  line-height: 1;
}

.brand-mark--md {
  .brand-logo-img {
    height: 36px;
    max-width: 48px;
  }

  .brand-letter {
    font-size: 27px;
  }
}

.brand-mark--lg {
  .brand-logo-img {
    height: 48px;
    max-width: 64px;
  }

  .brand-letter {
    font-size: 36px;
  }
}
</style>
