<template>
  <section class="home-hero-banner" aria-label="工作台欢迎横幅">
    <div class="hero-art" aria-hidden="true">
      <BrandBridgeArt variant="hero" id-prefix="home-hero" />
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
        <span class="meta-item">
          <svg class="meta-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 20.5s6-5.2 6-10.2a6 6 0 1 0-12 0c0 5 6 10.2 6 10.2z" />
            <circle cx="12" cy="10.3" r="2.2" />
          </svg>
          <span>{{ entLabel }}</span>
        </span>
      </div>

      <h1 class="hero-greeting">{{ greetingLine }}</h1>

      <p class="hero-slogan">
        <span class="slogan-rule" aria-hidden="true" />
        <span>取精用宏，踔厉奋发</span>
      </p>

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
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import BrandBridgeArt from '@/components/brand/BrandBridgeArt.vue'
import { useAuthStore } from '@/stores/auth'
import { formatHeroDate, getTimeGreeting } from '../composables/homePresentation'

withDefaults(
  defineProps<{
    waitDealCount?: number
  }>(),
  {
    waitDealCount: 0
  }
)

const router = useRouter()
const authStore = useAuthStore()

const now = new Date()
const heroDateText = computed(() => formatHeroDate(now))
const entLabel = computed(() => authStore.userInfo?.entShortName || '宏发路桥建设有限公司')

const greetingLine = computed(() => {
  const greet = getTimeGreeting(now)
  const userName = authStore.userInfo?.userName?.trim()
  return userName ? `${greet}，${userName}` : `${greet}，欢迎回到工作台`
})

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
  min-height: 192px;
  padding: 28px 34px;
  margin-bottom: 18px;
  border-radius: var(--radius-hero);
  background: var(--hero-bg);
  color: var(--hero-text);
  box-shadow: var(--shadow-2);
  animation: oa-rise var(--motion-enter) var(--ease-out) both;
}

.hero-art {
  position: absolute;
  z-index: 0;
  top: 0;
  right: 0;
  bottom: 0;
  width: 66%;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, var(--art-mask-stop) 42%);
  mask-image: linear-gradient(90deg, transparent 0%, var(--art-mask-stop) 42%);
  --art-struct: var(--hero-text);
  --art-cable: var(--hero-muted);
  --art-mtn-1: var(--hero-lines-color);
  --art-mtn-2: var(--hero-lines-color);
  --art-water-1: var(--hero-lines-color);
  --art-water-2: transparent;
  --art-glow: var(--hero-muted);
  --art-grid: var(--hero-lines-color);
  opacity: 0.72;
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
  gap: 6px 16px;
  font-size: var(--font-size-caption);
  color: var(--hero-muted);
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.meta-icon {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}

.hero-greeting {
  margin: 10px 0 8px;
  font-family: var(--font-family-head);
  font-size: var(--font-size-display);
  font-weight: 700;
  letter-spacing: 0.02em;
  line-height: 1.25;
  color: var(--hero-text);
}

.hero-slogan {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-family-serif);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0.36em;
  color: var(--hero-text);
}

.slogan-rule {
  width: 28px;
  height: 2px;
  border-radius: 2px;
  background: currentColor;
  opacity: 0.72;
  flex-shrink: 0;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.hero-btn {
  height: 38px;
  padding: 0 16px;
  border-radius: var(--radius-button);
  font-size: var(--font-size-small);
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  white-space: nowrap;
  transition:
    transform var(--motion-fast) var(--ease-out),
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard),
    box-shadow var(--motion-fast) var(--ease-standard);

  &:active {
    transform: translateY(1px) scale(0.985);
  }
}

.hero-btn--primary {
  border: 1px solid transparent;
  background: var(--card);
  color: var(--blue-hover);
  box-shadow: var(--shadow-2);

  &:hover {
    color: var(--blue);
    transform: translateY(-1px);

    .btn-arrow {
      transform: translateX(4px);
    }
  }
}

.hero-btn--ghost {
  border: 1px solid var(--login-pill-border);
  background: var(--login-pill-bg);
  color: var(--hero-text);

  @supports (backdrop-filter: blur(6px)) {
    backdrop-filter: blur(6px);
    -webkit-backdrop-filter: blur(6px);
  }

  &:hover {
    border-color: var(--hero-text);
    transform: translateY(-1px);
  }
}

.btn-icon,
.btn-arrow {
  width: 16px;
  height: 16px;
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
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--card);
  color: var(--blue-hover);
  font-size: var(--font-size-mini);
  font-weight: 700;
  line-height: 1;
}

@media (max-width: 760px) {
  .home-hero-banner {
    min-height: 0;
    padding: 20px 20px 22px;
  }

  .hero-art {
    width: 100%;
    opacity: 0.35;
  }

  .hero-greeting {
    font-size: 21px;
  }

  .hero-slogan {
    font-size: 14px;
    letter-spacing: 0.24em;
  }
}
</style>
