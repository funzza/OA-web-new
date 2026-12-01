<template>
  <section class="login-visual" aria-label="企业形象">
    <!-- 实景底图或加载失败矢量兜底 -->
    <div class="showcase-stage" aria-hidden="true">
      <BrandBridgeArt v-if="photoFailed" variant="login" id-prefix="login-hero" />
      <template v-else>
        <img
          :src="activeScene.lqip"
          alt=""
          class="showcase-lqip"
          :class="{ 'is-hidden': photoLoaded }"
          :style="photoStyle"
        />
        <img
          :src="activeScene.src"
          :alt="activeScene.alt"
          class="showcase-photo"
          :class="{ 'is-loaded': photoLoaded }"
          :style="photoStyle"
          decoding="async"
          fetchpriority="high"
          @load="handlePhotoLoad"
          @error="handlePhotoError"
        />
      </template>
    </div>

    <!-- 4 向 Scrim 遮罩与暗色蓝调面纱（全部绑定 T-0101 tokens） -->
    <div class="showcase-scrim-layer showcase-scrim-layer--bottom" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--left" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--top" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--right" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--veil" aria-hidden="true" />

    <!-- 左上角统一红白 BrandMark 品牌组合 -->
    <header class="showcase-brand-header">
      <span class="brand-mark-plate">
        <BrandMark size="md" />
      </span>
      <div class="brand-name-group">
        <span class="brand-name">宏发路桥</span>
        <span class="brand-sub">协同办公平台</span>
      </div>
    </header>

    <!-- 底部：左下全角逗号标语 + 右下可选工程铭牌（首发置空不编造） -->
    <div class="showcase-bottom">
      <div class="showcase-slogan-block">
        <h1 class="brand-slogan" :aria-label="BRAND_SLOGAN">{{ BRAND_SLOGAN }}</h1>
        <p class="brand-en">HONGFA ROAD &amp; BRIDGE · COLLABORATIVE OFFICE</p>
      </div>

      <figure v-if="activeScene.caption" class="showcase-caption">
        <figcaption class="caption-body">
          <strong class="caption-title">{{ activeScene.caption.title }}</strong>
          <span class="caption-subtitle">{{ activeScene.caption.subtitle }}</span>
        </figcaption>
      </figure>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import BrandMark from '@/components/BrandMark.vue'
import BrandBridgeArt from '@/components/brand/BrandBridgeArt.vue'
import { resolveDailyShowcaseScene, type LoginShowcaseScene } from '../composables/loginShowcase'

const BRAND_SLOGAN = '取精用宏，踔厉奋发'

const props = defineProps<{
  scene?: LoginShowcaseScene
}>()

const defaultScene = resolveDailyShowcaseScene()
const activeScene = computed<LoginShowcaseScene>(() => props.scene ?? defaultScene)

const photoLoaded = ref<boolean>(false)
const photoFailed = ref<boolean>(false)

watch(
  () => activeScene.value.src,
  () => {
    photoLoaded.value = false
    photoFailed.value = false
  }
)

const photoStyle = computed<Record<string, string>>(() => ({
  objectPosition: activeScene.value.objectPosition,
  transformOrigin: activeScene.value.objectPosition,
  '--showcase-scale-from': String(activeScene.value.baseScale),
  '--showcase-scale-to': String(activeScene.value.targetScale)
}))

function handlePhotoLoad(): void {
  photoLoaded.value = true
}

function handlePhotoError(): void {
  photoFailed.value = true
}
</script>

<style scoped lang="scss">
.login-visual {
  position: relative;
  overflow: hidden;
  min-height: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: clamp(24px, 3vw, 40px);
  background: var(--login-bg);
}

.showcase-stage {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
}

.showcase-lqip,
.showcase-photo {
  --showcase-scale-from: 1;
  --showcase-scale-to: 1.04;

  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.showcase-lqip {
  transform: scale(calc(var(--showcase-scale-from) * 1.06));
  filter: blur(14px);
  opacity: 1;
  transition: opacity 400ms var(--ease-standard);

  &.is-hidden {
    opacity: 0;
  }
}

.showcase-photo {
  opacity: 0;
  transform: scale(var(--showcase-scale-from));
  transition: opacity 400ms var(--ease-standard);

  &.is-loaded {
    opacity: 1;
    animation: showcase-ken-burns 20s var(--ease-out) 1 forwards;
  }
}

.showcase-scrim-layer {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;

  &--bottom {
    background: var(--login-scrim-bottom);
  }

  &--left {
    background: var(--login-scrim-left);
  }

  &--top {
    background: var(--login-scrim-top);
  }

  &--right {
    background: var(--login-scrim-right);
  }

  &--veil {
    background: var(--login-scrim-dark-veil);
  }
}

.showcase-brand-header {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  align-self: flex-start;
}

.brand-mark-plate {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--on-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  box-shadow: var(--shadow-2);

  :deep(.brand-letter) {
    font-size: 21px;
    letter-spacing: -2.5px;
    padding-right: 3px;
  }

  :deep(.brand-logo-img) {
    height: 28px;
    max-width: 32px;
  }
}

.brand-name-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-name {
  font-family: var(--font-family-head);
  font-size: 18px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.04em;
  color: var(--login-brand-text);
}

.brand-sub {
  font-size: 12px;
  line-height: 1.3;
  letter-spacing: 0.08em;
  color: var(--login-brand-muted);
}

.showcase-bottom {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
}

.showcase-slogan-block {
  color: var(--login-brand-text);
  max-width: 680px;
}

.brand-slogan {
  margin: 0 0 10px;
  font-family: var(--font-family-serif);
  font-size: clamp(40px, 3.2vw, 52px);
  font-weight: 600;
  letter-spacing: 0.12em;
  line-height: 1.2;
  color: var(--login-brand-text);
}

.brand-en {
  margin: 0;
  font-family: var(--font-family-num);
  font-size: 11.5px;
  letter-spacing: 0.28em;
  color: var(--login-brand-text);
  opacity: 0.7;
}

.showcase-caption {
  margin: 0;
  max-width: 320px;
  padding: 9px 14px 9px 12px;
  border-radius: var(--radius-button);
  background: var(--dialog-backdrop);
  border-left: 2px solid var(--nav-brand-red);
  color: var(--login-brand-text);
  flex-shrink: 0;

  @supports (backdrop-filter: blur(8px)) {
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
  }
}

.caption-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.caption-title {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--login-brand-text);
}

.caption-subtitle {
  font-size: 11px;
  line-height: 1.35;
  color: var(--login-brand-muted);
}

@keyframes showcase-ken-burns {
  from {
    transform: scale(var(--showcase-scale-from));
  }
  to {
    transform: scale(var(--showcase-scale-to));
  }
}

@media (max-width: 1080px) {
  .login-visual {
    padding: calc(20px + var(--oa-safe-area-top)) calc(24px + var(--oa-safe-area-right)) 24px
      calc(24px + var(--oa-safe-area-left));
  }

  .brand-slogan {
    font-size: clamp(28px, 5vw, 40px);
  }

  .showcase-caption {
    display: none;
  }
}

@media (max-width: 540px) {
  .login-visual {
    padding: calc(14px + var(--oa-safe-area-top)) calc(18px + var(--oa-safe-area-right)) 18px
      calc(18px + var(--oa-safe-area-left));
  }

  .brand-slogan {
    font-size: 24px;
    margin-bottom: 4px;
  }

  .brand-en {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .showcase-photo.is-loaded {
    animation: none;
    transform: scale(var(--showcase-scale-from));
  }

  .showcase-lqip,
  .showcase-photo {
    transition: none;
  }
}
</style>
