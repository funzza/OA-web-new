<template>
  <span class="brand-mark" :class="`brand-mark--${size}`" aria-hidden="true">
    <img
      v-if="logoUrl && !logoFailed"
      :src="logoUrl"
      class="brand-logo-img"
      alt=""
      @error="logoFailed = true"
    />
    <span v-else class="brand-default-plate">
      <img :src="hongfaMarkUrl" class="brand-default-mark" alt="" />
    </span>
  </span>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import hongfaMarkUrl from '@/assets/brand/hongfa-mark.svg'

/**
 * 品牌标识：有企业 Logo 地址且加载正常时展示动态企业图；
 * 无地址或加载失败时回退至 1:1 几何矢量红标（零白底托盘，支持浅/深主题透明融合）
 */
const props = withDefaults(
  defineProps<{
    logoUrl?: string
    size?: 'sm' | 'md' | 'lg'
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
  max-width: 100%;
}

.brand-logo-img {
  display: block;
  object-fit: contain;
}

.brand-default-plate {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  background: transparent;
  border: 0;
  box-shadow: none;
  padding: 0;
  border-radius: 0;
  box-sizing: border-box;
  flex-shrink: 0;
}

.brand-default-mark {
  display: block;
  width: auto;
  max-width: 100%;
  object-fit: contain;
  filter: var(--brand-mark-drop-shadow);
}

.brand-mark--sm {
  .brand-logo-img {
    height: 28px;
    max-width: 44px;
  }

  .brand-default-mark {
    height: 22px;
  }
}

.brand-mark--md {
  .brand-logo-img {
    height: 36px;
    max-width: 56px;
  }

  .brand-default-mark {
    height: 28px;
  }
}

.brand-mark--lg {
  .brand-logo-img {
    height: 48px;
    max-width: 80px;
  }

  .brand-default-mark {
    height: 42px;
  }
}
</style>
