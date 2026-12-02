<template>
  <section class="home-hero-banner" aria-label="工作台欢迎横幅">
    <!-- 右侧 55% 离线预烘焙双色调工程实景图（仅叶子 img 绑定 --hero-photo-filter 适配 7 主题，左侧平滑羽化溶入） -->
    <div class="hero-backdrop" aria-hidden="true">
      <img :src="heroArtworkUrl" alt="" class="hero-backdrop-img" decoding="async" />
    </div>
    <div class="hero-scrim" aria-hidden="true" />

    <div class="hero-body">
      <div class="hero-meta">
        <span class="meta-item">
          <svg class="meta-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="4.5" width="17" height="16" rx="3" />
            <path d="M8 2.5v4M16 2.5v4M3.5 9.5h17" />
          </svg>
          <time class="oa-tnum">{{ heroDateText }}</time>
        </span>
        <span class="meta-sep" aria-hidden="true">·</span>
        <span class="meta-item">
          <span>{{ entLabel }}</span>
        </span>
      </div>

      <h1 class="hero-greeting">{{ greetingLine }}</h1>

      <div class="hero-subrow">
        <p class="hero-summary">{{ waitSummaryText }}</p>
        <span v-if="careCapsuleText" class="hero-care-pill">{{ careCapsuleText }}</span>
      </div>

      <div class="hero-actions">
        <button type="button" class="hero-btn hero-btn--primary" @click="handleStartFlow">
          <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
            <path d="M12 8.5v7M8.5 12h7" />
          </svg>
          <span>发起流程</span>
          <svg class="btn-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
          </svg>
        </button>

        <button type="button" class="hero-btn hero-btn--ghost" @click="handleDealTodo">
          <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
            <path d="M3.5 13.5h5l1 2h5l1-2h5" />
          </svg>
          <span>处理待办</span>
          <span class="hero-badge oa-num">{{ waitDealCount }}</span>
        </button>
      </div>
    </div>

    <!-- 右侧竖排企业口号点缀（两列克制中式排印） -->
    <aside class="hero-vertical-slogan" aria-label="取精用宏，踔厉奋发">
      <span class="slogan-col">取精用宏，</span>
      <span class="slogan-col">踔厉奋发</span>
    </aside>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import heroDongpoDarkUrl from '@/assets/showcase/hero-dongpo-dark.webp'
import heroDongpoLightUrl from '@/assets/showcase/hero-dongpo-light.webp'
import { useAuthStore } from '@/stores/auth'
import { useSettingStore } from '@/stores/setting'
import {
  formatGreetingLine,
  formatHeroDate,
  formatWaitDealSummary,
  resolveHeroCareCapsule
} from '../composables/homePresentation'

const props = withDefaults(
  defineProps<{
    waitDealCount?: number
    now?: Date
  }>(),
  {
    waitDealCount: 0,
    now: undefined
  }
)

const router = useRouter()
const authStore = useAuthStore()
const settingStore = useSettingStore()

const currentNow = computed<Date>(() => props.now ?? new Date())
const heroDateText = computed(() => formatHeroDate(currentNow.value))
const entLabel = computed(
  () => authStore.userInfo?.entShortName || '江西省宏发路桥建筑工程有限公司'
)
const greetingLine = computed(() =>
  formatGreetingLine(authStore.userInfo?.userName, currentNow.value)
)
const waitSummaryText = computed(() => formatWaitDealSummary(props.waitDealCount))
const careCapsuleText = computed(() => resolveHeroCareCapsule(currentNow.value))
const heroArtworkUrl = computed(() =>
  settingStore.isDark ? heroDongpoDarkUrl : heroDongpoLightUrl
)

function handleStartFlow(): void {
  void router.push('/flow/new')
}

function handleDealTodo(): void {
  void router.push('/flow/waitdeal')
}
</script>

<style scoped lang="scss">
.home-hero-banner {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 158px;
  padding: 18px 28px;
  margin-bottom: 16px;
  border-radius: var(--radius-hero);
  background: var(--hero-bg);
  color: var(--hero-text);
  box-shadow: var(--shadow-2);
  animation: oa-rise var(--motion-enter) var(--ease-out) both;
}

.hero-backdrop {
  position: absolute;
  z-index: 0;
  top: 0;
  right: 0;
  bottom: 0;
  width: 55%;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(to right, transparent 0%, var(--art-mask-stop) 45%);
  mask-image: linear-gradient(to right, transparent 0%, var(--art-mask-stop) 45%);
}

.hero-backdrop-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
  /* 仅作用背景装饰叶子 img，严禁挂在 .route-stage 等祖先链（DEF-P3-004） */
  filter: var(--hero-photo-filter, none);
}

.hero-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: var(--hero-overlay-gradient);
  pointer-events: none;
}

.hero-body {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
}

.hero-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  font-size: var(--font-size-mini);
  color: var(--hero-muted);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.meta-sep {
  opacity: 0.65;
}

.meta-icon {
  width: 13px;
  height: 13px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}

.hero-greeting {
  margin: 6px 0 4px;
  font-family: var(--font-family-head);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.3;
  color: var(--hero-text);
}

.hero-subrow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-bottom: 12px;
}

.hero-summary {
  margin: 0;
  font-size: var(--font-size-small);
  line-height: 1.45;
  color: var(--hero-muted);
}

.hero-care-pill {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: var(--font-size-mini);
  line-height: 1;
  color: var(--hero-text);
  background: var(--login-pill-bg);
  border: 1px solid var(--login-pill-border);
  white-space: nowrap;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.hero-btn {
  height: 34px;
  padding: 0 15px;
  border-radius: var(--radius-button);
  font-size: var(--font-size-caption);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform var(--motion-press) var(--ease-out),
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard),
    filter var(--motion-fast) var(--ease-standard);

  &:active {
    transform: scale(0.98);
  }
}

.hero-btn--primary {
  border: 1px solid transparent;
  background: var(--hero-cta-bg);
  color: var(--hero-cta-text);
  box-shadow: var(--shadow-2);

  &:hover {
    filter: brightness(1.04);
    transform: translateY(-1px);

    .btn-arrow {
      transform: translateX(3px);
    }
  }
}

.hero-btn--ghost {
  border: 1px solid var(--login-pill-border);
  background: transparent;
  color: var(--hero-text);

  &:hover {
    background: var(--login-pill-bg);
    border-color: var(--hero-text);
    transform: translateY(-1px);
  }
}

.btn-icon,
.btn-arrow {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}

.btn-arrow {
  transition: transform var(--motion-base) var(--ease-out);
}

.hero-badge {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 18px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--hero-badge-bg);
  color: var(--hero-badge-text);
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.hero-vertical-slogan {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-start;
  gap: 8px;
  padding-right: 4px;
  font-family: var(--font-family-serif);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.3em;
  line-height: 1.4;
  color: var(--hero-text);
  opacity: 0.55;
  pointer-events: none;
  user-select: none;
  flex-shrink: 0;
}

.slogan-col {
  writing-mode: vertical-rl;
  text-orientation: upright;
}

@media (max-width: 760px) {
  .home-hero-banner {
    min-height: 0;
    padding: 16px 18px;
  }

  .hero-backdrop {
    width: 100%;
    opacity: 0.32;
  }

  .hero-greeting {
    font-size: 19px;
  }

  .hero-vertical-slogan {
    display: none;
  }
}
</style>
