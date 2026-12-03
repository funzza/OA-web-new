<template>
  <section class="login-showcase" aria-label="企业形象">
    <!-- 全屏实景舞台：5 帧双层交叉淡化或加载失败矢量斜拉桥兜底 -->
    <div class="showcase-stage" aria-hidden="true">
      <BrandBridgeArt v-if="activePhotoFailed" variant="login" id-prefix="login-hero" />
      <template v-else>
        <div
          v-for="slide in visibleSlides"
          :key="slide.key"
          class="showcase-slide"
          :class="[
            `showcase-slide--${slide.role}`,
            {
              'is-loaded': isSlideLoaded(slide.scene.id),
              'is-entering': slide.role === 'active' && !slide.isFirstFrame && !isReducedMotion,
              'is-reduced-motion': isReducedMotion
            }
          ]"
        >
          <img
            :src="slide.scene.lqip"
            alt=""
            class="showcase-lqip"
            :class="{ 'is-hidden': isSlideLoaded(slide.scene.id) }"
            :style="getPhotoStyle(slide.scene)"
          />
          <img
            :src="slide.scene.src"
            :alt="slide.scene.alt"
            class="showcase-photo"
            :class="{
              'is-loaded': isSlideLoaded(slide.scene.id),
              'is-reduced-motion': isReducedMotion
            }"
            :style="getPhotoStyle(slide.scene)"
            decoding="async"
            :fetchpriority="slide.isFirstFrame ? 'high' : undefined"
            @load="handleSlideLoad(slide.scene.id)"
            @error="handleSlideError(slide.scene.id)"
          />
        </div>
      </template>
    </div>

    <!-- 5 层定向 Scrim 遮罩与暗色面纱 -->
    <div class="showcase-scrim-layer showcase-scrim-layer--bottom" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--left" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--top" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--right" aria-hidden="true" />
    <div class="showcase-scrim-layer showcase-scrim-layer--veil" aria-hidden="true" />

    <!-- 3 行前景内容壳层：顶栏眉标/胶囊 + 中央标语/登录卡 + 底栏铭牌点阵/版权 -->
    <div class="showcase-overlay">
      <header class="showcase-topbar">
        <p class="showcase-top-eyebrow">HONGFA ROAD &amp; BRIDGE · OFFICE AUTOMATION</p>
        <div class="showcase-topbar-actions">
          <slot name="topbar-right" />
        </div>
      </header>

      <div class="showcase-main">
        <div class="showcase-slogan-block">
          <p class="slogan-eyebrow">工程之美 · 品质之道</p>
          <h1 class="brand-slogan" :aria-label="BRAND_SLOGAN">
            <span>取精用宏</span>
            <span>踔厉奋发</span>
          </h1>
          <span class="slogan-accent-bar" aria-hidden="true" />
          <p class="slogan-subcopy">
            <span>匠心筑就精品路桥工程</span>
            <span>数智赋能高效协同办公</span>
          </p>
        </div>

        <div class="showcase-card-slot">
          <slot name="card" />
        </div>
      </div>

      <div class="showcase-bottombar">
        <figure v-if="activeScene.caption || sceneList.length > 1" class="showcase-caption">
          <figcaption v-if="activeScene.caption" class="caption-body">
            <strong class="caption-title">{{ activeScene.caption.title }}</strong>
            <span class="caption-sep" aria-hidden="true">/</span>
            <span class="caption-subtitle">{{ activeScene.caption.subtitle }}</span>
          </figcaption>
          <div
            v-if="sceneList.length > 1"
            class="showcase-dots"
            role="tablist"
            aria-label="工程实景轮播切换"
          >
            <button
              v-for="(item, idx) in sceneList"
              :key="item.id"
              type="button"
              role="tab"
              class="showcase-dot"
              :class="{ 'is-active': idx === activeIndex }"
              :aria-selected="idx === activeIndex"
              :aria-label="`切换到第 ${idx + 1} 帧：${item.caption?.title ?? item.alt}`"
              :data-scene-id="item.id"
              @click="selectScene(idx)"
            />
          </div>
        </figure>

        <div class="showcase-footer-slot">
          <slot name="footer" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import BrandBridgeArt from '@/components/brand/BrandBridgeArt.vue'
import {
  LOGIN_CAROUSEL_FADE_MS,
  LOGIN_CAROUSEL_INTERVAL_MS,
  LOGIN_SHOWCASE_SCENES,
  type LoginShowcaseScene
} from '../composables/loginShowcase'
import { useLoginCarousel } from '../composables/useLoginCarousel'

const BRAND_SLOGAN = '取精用宏，踔厉奋发'

const props = withDefaults(
  defineProps<{
    scenes?: readonly LoginShowcaseScene[]
    scene?: LoginShowcaseScene
    intervalMs?: number
  }>(),
  {
    scenes: () => LOGIN_SHOWCASE_SCENES,
    scene: undefined,
    intervalMs: LOGIN_CAROUSEL_INTERVAL_MS
  }
)

const resolvedScenes = computed<readonly LoginShowcaseScene[]>(() =>
  props.scene ? [props.scene] : props.scenes
)

const {
  sceneList,
  activeIndex,
  activeScene,
  visibleSlides,
  isReducedMotion,
  activePhotoFailed,
  isSlideLoaded,
  handleSlideLoad,
  handleSlideError,
  selectScene
} = useLoginCarousel({
  scenes: resolvedScenes,
  intervalMs: () => props.intervalMs,
  fadeMs: LOGIN_CAROUSEL_FADE_MS
})

function getPhotoStyle(scene: LoginShowcaseScene): Record<string, string> {
  return {
    objectPosition: scene.objectPosition,
    transformOrigin: scene.objectPosition,
    '--showcase-scale-from': String(scene.baseScale),
    '--showcase-scale-to': String(scene.targetScale)
  }
}
</script>

<style scoped lang="scss" src="./login-photo-showcase.scss"></style>
