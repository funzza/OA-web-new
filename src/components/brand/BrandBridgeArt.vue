<script setup lang="ts">
/**
 * 宏发路桥高精矢量双塔斜拉桥光影与车流光轨组件
 * 依据：opus-design-system-spec.md §2.1、§4.7、§5.1
 * 约束：全部色彩走 tokens.scss 的 --art-* 令牌（零硬编码色值）；
 *       监听 document.visibilitychange，在页面不可见时自动暂停循环光轨动画。
 */
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'

export type BridgeArtVariant = 'login' | 'hero'

const props = withDefaults(
  defineProps<{
    /** 场景模式：login（含天幕/星点/匝道车流）或 hero（透明底适配首页横幅） */
    variant?: BridgeArtVariant
    /** 可选 SVG defs ID 前缀，缺省使用 Vue useId 保证多实例不冲突 */
    idPrefix?: string
  }>(),
  {
    variant: 'login',
    idPrefix: ''
  }
)

interface StarPoint {
  cx: string
  cy: string
  r: string
  delay: string
}

interface ShimmerLine {
  d: string
  delay: string
}

const autoId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const uid = computed(() => (props.idPrefix ? props.idPrefix : `bridge-${autoId}`))
const isHero = computed(() => props.variant === 'hero')

const isPaused = ref<boolean>(typeof document !== 'undefined' ? Boolean(document.hidden) : false)

function handleVisibilityChange(): void {
  if (typeof document !== 'undefined') {
    isPaused.value = Boolean(document.hidden)
  }
}

onMounted(() => {
  if (typeof document !== 'undefined') {
    isPaused.value = Boolean(document.hidden)
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }
})

onBeforeUnmount(() => {
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
  }
})

/** 生成确定性双塔拉索路径（两座主塔 420 / 800，每侧 9 组对称斜拉索） */
function buildCablesPath(): string {
  let path = ''
  for (const tx of [420, 800]) {
    for (let k = 0; k < 9; k++) {
      const ay = 246 + k * 7
      const dx = 30 + k * 30
      path += `M${tx} ${ay}L${tx - dx} 514M${tx} ${ay}L${tx + dx} 514`
    }
  }
  return path
}

/** 确定性线性同余伪随机，避免 SSR/hydration 或单测快照抖动 */
function buildAtmosphere(): { stars: StarPoint[]; shimmers: ShimmerLine[] } {
  let seed = 7
  const nextRand = (): number => {
    seed = (seed * 9301 + 49297) % 233280
    return seed / 233280
  }

  const stars: StarPoint[] = []
  for (let i = 0; i < 70; i++) {
    stars.push({
      cx: (nextRand() * 1200).toFixed(0),
      cy: (nextRand() * 330).toFixed(0),
      r: (nextRand() * 1.2 + 0.3).toFixed(2),
      delay: `${(-nextRand() * 4).toFixed(2)}s`
    })
  }

  const shimmers: ShimmerLine[] = []
  for (let i = 0; i < 16; i++) {
    const y = 618 + nextRand() * 260
    const x = nextRand() * 1150
    const len = 30 + nextRand() * 90
    shimmers.push({
      d: `M${x.toFixed(0)} ${y.toFixed(0)}h${len.toFixed(0)}`,
      delay: `${(-nextRand() * 4).toFixed(2)}s`
    })
  }

  return { stars, shimmers }
}

const cablesPath = buildCablesPath()
const { stars, shimmers } = buildAtmosphere()
const towerPositions = [420, 800] as const
const pierPositions = [110, 250, 560, 660, 950, 1090] as const

function towerBodyPath(tx: number): string {
  return `M${tx - 9} 604L${tx - 4} 228Q${tx} 214 ${tx + 4} 228L${tx + 9} 604Z`
}
</script>

<template>
  <svg
    class="brand-bridge-art"
    :class="[`is-${props.variant}`, { 'is-paused': isPaused }]"
    :viewBox="isHero ? '0 0 1200 800' : '0 100 1200 800'"
    :preserveAspectRatio="isHero ? 'xMaxYMid slice' : 'xMidYMid slice'"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="`sky-${uid}`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="a-s1" />
        <stop offset="0.58" class="a-s2" />
        <stop offset="1" class="a-s3" />
      </linearGradient>
      <radialGradient :id="`glow-${uid}`" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" class="a-g0" />
        <stop offset="1" class="a-g1" />
      </radialGradient>
      <linearGradient :id="`water-${uid}`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="a-w1" />
        <stop offset="1" class="a-w2" />
      </linearGradient>
      <linearGradient :id="`fade-${uid}`" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" class="a-fade-edge" />
        <stop offset="0.45" class="a-fade-mid" />
        <stop offset="1" class="a-fade-edge" />
      </linearGradient>
      <mask :id="`gm-${uid}`">
        <rect width="1200" height="900" :fill="`url(#fade-${uid})`" />
      </mask>
      <pattern :id="`grid-${uid}`" width="48" height="48" patternUnits="userSpaceOnUse">
        <path class="a-gridline" d="M48 0H0V48" />
      </pattern>
    </defs>

    <!-- 天幕与星点（登录态显示） -->
    <template v-if="!isHero">
      <rect width="1200" height="900" :fill="`url(#sky-${uid})`" />
      <g class="a-stars">
        <circle
          v-for="(star, idx) in stars"
          :key="idx"
          :cx="star.cx"
          :cy="star.cy"
          :r="star.r"
          :style="{ animationDelay: star.delay }"
        />
      </g>
    </template>

    <!-- 暖阳辉光与工程蓝图网格 -->
    <circle class="a-sun" :cx="isHero ? 880 : 900" cy="300" r="200" :fill="`url(#glow-${uid})`" />
    <rect width="1200" height="900" :fill="`url(#grid-${uid})`" :mask="`url(#gm-${uid})`" />

    <!-- 远山层叠 -->
    <path
      class="a-mtn1"
      d="M0 452L90 410L170 430L280 360L380 412L470 384L590 318L700 396L810 352L930 410L1040 362L1200 420V604H0Z"
    />
    <path
      class="a-mtn2"
      d="M0 520L140 472L260 500L360 458L520 512L640 478L760 520L900 466L1040 506L1200 472V604H0Z"
    />

    <!-- 水面与双塔倒影 -->
    <rect y="600" width="1200" height="300" :fill="`url(#water-${uid})`" />
    <g class="a-reflect" transform="translate(0 1208) scale(1 -1)">
      <template v-for="tx in towerPositions" :key="`ref-${tx}`">
        <path class="a-struct" :d="towerBodyPath(tx)" />
        <rect class="a-struct" :x="tx - 17" y="474" width="34" height="6" rx="2" />
      </template>
      <path class="a-cable" :d="cablesPath" />
      <rect class="a-struct" x="-20" y="512" width="1240" height="10" />
    </g>

    <!-- 水面微光波纹 -->
    <g>
      <path
        v-for="(line, idx) in shimmers"
        :key="idx"
        class="a-shim"
        :d="line.d"
        :style="{ animationDelay: line.delay }"
      />
    </g>

    <!-- 桥墩、拉索、双主塔与主梁 -->
    <rect
      v-for="px in pierPositions"
      :key="px"
      class="a-struct"
      :x="px - 4"
      y="520"
      width="8"
      height="84"
    />
    <path class="a-cable" :d="cablesPath" />
    <template v-for="tx in towerPositions" :key="`tower-${tx}`">
      <path class="a-struct" :d="towerBodyPath(tx)" />
      <rect class="a-struct" :x="tx - 17" y="474" width="34" height="6" rx="2" />
    </template>
    <rect class="a-struct" x="-20" y="512" width="1240" height="10" rx="1" />
    <path class="a-rail" d="M-20 507H1220" />

    <!-- 桥面车流光轨 -->
    <path class="a-streak s1" pathLength="1000" d="M-80 514H1280" />
    <path class="a-streak s2" pathLength="1000" d="M1280 518H-80" />
    <path class="a-streak s3" pathLength="1000" d="M-80 514H1280" />

    <!-- 前景高速匝道与光轨（登录态显示） -->
    <template v-if="!isHero">
      <path class="a-road" d="M-250 900C20 760 190 590 332 520L384 520C282 600 236 760 140 900Z" />
      <path class="a-lane" d="M-50 900C126 760 232 600 358 520" />
      <path class="a-streak cv s4" pathLength="1000" d="M-130 900C82 760 214 596 345 520" />
      <path class="a-streak cv s5" pathLength="1000" d="M370 520C262 606 196 760 60 900" />
    </template>
  </svg>
</template>

<style scoped lang="scss">
.brand-bridge-art {
  width: 100%;
  height: 100%;
  display: block;
}

.a-s1 {
  stop-color: var(--art-sky-1);
}

.a-s2 {
  stop-color: var(--art-sky-2);
}

.a-s3 {
  stop-color: var(--art-sky-3);
}

.a-g0 {
  stop-color: var(--art-glow);
  stop-opacity: 0.95;
}

.a-g1 {
  stop-color: var(--art-glow);
  stop-opacity: 0;
}

.a-w1 {
  stop-color: var(--art-water-1);
}

.a-w2 {
  stop-color: var(--art-water-2);
}

.a-fade-edge {
  stop-color: var(--art-mask-stop);
  stop-opacity: 0;
}

.a-fade-mid {
  stop-color: var(--art-mask-stop);
  stop-opacity: 0.9;
}

.a-gridline {
  fill: none;
  stroke: var(--art-grid);
  stroke-width: 1;
}

.a-mtn1 {
  fill: var(--art-mtn-1);
}

.a-mtn2 {
  fill: var(--art-mtn-2);
}

.a-struct {
  fill: var(--art-struct);
}

.a-cable {
  fill: none;
  stroke: var(--art-cable);
  stroke-width: 1.1;
}

.a-rail {
  fill: none;
  stroke: var(--art-cable);
  stroke-width: 1.2;
}

.a-reflect {
  opacity: 0.2;
}

.a-road {
  fill: var(--art-road);
}

.a-lane {
  fill: none;
  stroke: var(--art-lane);
  stroke-width: 2.2;
  stroke-dasharray: 16 20;
}

.a-stars circle {
  fill: var(--art-star-fill);
  opacity: calc(var(--art-stars-opacity) * 0.75);
  animation: bridge-twinkle 3.8s ease-in-out infinite;
}

.a-sun {
  transform-box: fill-box;
  transform-origin: center;
  animation: bridge-breathe 7s ease-in-out infinite;
}

.a-shim {
  fill: none;
  stroke: var(--art-cable);
  stroke-width: 1.4;
  stroke-linecap: round;
  opacity: 0.3;
  animation: bridge-shim 4.2s ease-in-out infinite;
}

.a-streak {
  fill: none;
  stroke-linecap: round;
  stroke-width: 2.6;
  stroke-dasharray: 46 954;
  animation: bridge-streak 5.6s linear infinite;

  &.cv {
    stroke-width: 3.4;
    stroke-dasharray: 80 920;
    animation-duration: 3.6s;
  }
}

.s1 {
  stroke: var(--art-streak-1);
}

.s2 {
  stroke: var(--art-streak-2);
  stroke-width: 2.2;
  animation-duration: 6.8s;
  animation-delay: -2.4s;
}

.s3 {
  stroke: var(--art-streak-1);
  opacity: 0.7;
  animation-delay: -3.4s;
}

.s4 {
  stroke: var(--art-streak-1);
}

.s5 {
  stroke: var(--art-streak-2);
  animation-delay: -1.6s;
}

/* 页面不可见时暂停全部循环动画（§4.7 性能护栏） */
.brand-bridge-art.is-paused {
  .a-stars circle,
  .a-sun,
  .a-shim,
  .a-streak {
    animation-play-state: paused !important;
  }
}

@keyframes bridge-streak {
  from {
    stroke-dashoffset: 1000;
  }
  to {
    stroke-dashoffset: 0;
  }
}

@keyframes bridge-twinkle {
  0%,
  100% {
    opacity: calc(var(--art-stars-opacity) * 0.75);
  }
  50% {
    opacity: calc(var(--art-stars-opacity) * 0.12);
  }
}

@keyframes bridge-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.07);
  }
}

@keyframes bridge-shim {
  0%,
  100% {
    opacity: 0.08;
  }
  50% {
    opacity: 0.6;
  }
}
</style>
