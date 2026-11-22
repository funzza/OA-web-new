<template>
  <div class="kpi-entries-grid" aria-label="工作台核心指标与快捷入口">
    <!-- 1. 待办事宜（真实接口 waitDealTotal） -->
    <div
      class="kpi-card tone-blue"
      role="button"
      tabindex="0"
      @click="navigate('/flow/waitdeal')"
      @keydown.enter="navigate('/flow/waitdeal')"
      @keydown.space.prevent="navigate('/flow/waitdeal')"
    >
      <div class="kpi-head">
        <span class="kpi-icon" aria-hidden="true">
          <svg class="kpi-svg" viewBox="0 0 24 24">
            <path d="M3.5 13.5 6 5.5h12l2.5 8v5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z" />
            <path d="M3.5 13.5h5l1 2h5l1-2h5" />
          </svg>
        </span>
        <span class="kpi-label">待办事宜</span>
      </div>
      <div class="kpi-value oa-num">
        <span>{{ animatedWaitDeal }}</span>
        <small>项</small>
      </div>
      <div class="kpi-foot" :class="{ 'is-warn': waitDealCount > 0 }">
        <span>{{ waitDealCount > 0 ? '待您审批流转，建议优先处理' : '当前待办已全部清零' }}</span>
      </div>
      <svg class="kpi-wave" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">
        <path class="wave-area" d="M0 28 Q32 22 58 24 T120 10 L120 36 L0 36 Z" />
        <path class="wave-line" d="M0 28 Q32 22 58 24 T120 10" />
      </svg>
    </div>

    <!-- 2. 未读消息（真实接口 listUnreadMsgApi） -->
    <div
      class="kpi-card tone-amber"
      role="button"
      tabindex="0"
      @click="navigate('/info/unreadmsg')"
      @keydown.enter="navigate('/info/unreadmsg')"
      @keydown.space.prevent="navigate('/info/unreadmsg')"
    >
      <div class="kpi-head">
        <span class="kpi-icon" aria-hidden="true">
          <svg class="kpi-svg" viewBox="0 0 24 24">
            <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" />
            <path d="M10 20.5a2 2 0 0 0 4 0" />
          </svg>
        </span>
        <span class="kpi-label">未读消息</span>
      </div>
      <div class="kpi-value oa-num">
        <span>{{ animatedUnread }}</span>
        <small>条</small>
      </div>
      <div class="kpi-foot" :class="{ 'is-warn': unreadCount > 0 }">
        <span>{{ unreadCount > 0 ? '包含站内寻呼与流程提醒' : '站内消息均已查阅' }}</span>
      </div>
      <svg class="kpi-wave" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">
        <path class="wave-area" d="M0 26 Q35 14 66 20 T120 14 L120 36 L0 36 Z" />
        <path class="wave-line" d="M0 26 Q35 14 66 20 T120 14" />
      </svg>
    </div>

    <!-- 3. 通知公告（真实接口 noticeGroups 聚合条目数） -->
    <div
      class="kpi-card tone-red"
      role="button"
      tabindex="0"
      @click="handleOpenNotices"
      @keydown.enter="handleOpenNotices"
      @keydown.space.prevent="handleOpenNotices"
    >
      <div class="kpi-head">
        <span class="kpi-icon" aria-hidden="true">
          <svg class="kpi-svg" viewBox="0 0 24 24">
            <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" />
            <path d="M14 3.5v5h5M8.5 12.5h7M8.5 16h5" />
          </svg>
        </span>
        <span class="kpi-label">通知公告</span>
      </div>
      <div class="kpi-value oa-num">
        <span>{{ animatedNotice }}</span>
        <small>篇</small>
      </div>
      <div class="kpi-foot">
        <span>{{ noticeCount > 0 ? '近期红头与重要公告汇总' : '暂无近期发布公告' }}</span>
      </div>
      <svg class="kpi-wave" viewBox="0 0 120 36" preserveAspectRatio="none" aria-hidden="true">
        <path class="wave-area" d="M0 24 Q30 28 62 18 T120 16 L120 36 L0 36 Z" />
        <path class="wave-line" d="M0 24 Q30 28 62 18 T120 16" />
      </svg>
    </div>

    <!-- 4. 快捷入口卡（无后端聚合指标，严禁造假数字，定位高频流程直达） -->
    <div
      class="kpi-card kpi-card--action tone-teal"
      role="button"
      tabindex="0"
      @click="navigate('/flow/new')"
      @keydown.enter="navigate('/flow/new')"
      @keydown.space.prevent="navigate('/flow/new')"
    >
      <div class="kpi-head">
        <span class="kpi-icon" aria-hidden="true">
          <svg class="kpi-svg" viewBox="0 0 24 24">
            <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
            <path d="M12 8.5v7M8.5 12h7" />
          </svg>
        </span>
        <span class="kpi-label">快捷发起</span>
      </div>
      <div class="action-title">新建流程大厅</div>
      <div class="kpi-foot is-action">
        <span>检索常用表单与快速发起</span>
        <svg class="action-arrow" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
        </svg>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useCountUp } from '../composables/homePresentation'

const props = withDefaults(
  defineProps<{
    waitDealCount?: number
    unreadCount?: number
    noticeCount?: number
    noticeBigCate?: number | string
  }>(),
  {
    waitDealCount: 0,
    unreadCount: 0,
    noticeCount: 0,
    noticeBigCate: ''
  }
)

const router = useRouter()

const animatedWaitDeal = useCountUp(() => props.waitDealCount)
const animatedUnread = useCountUp(() => props.unreadCount)
const animatedNotice = useCountUp(() => props.noticeCount)

function navigate(path: string): void {
  void router.push(path)
}

function handleOpenNotices(): void {
  const cate = props.noticeBigCate
  if (cate !== '' && cate !== null && cate !== undefined) {
    void router.push(`/info/index?bigCate=${cate}`)
  } else {
    void router.push('/info/index')
  }
}
</script>

<style scoped lang="scss">
.kpi-entries-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 18px;
}

.kpi-card {
  --kpi-accent: var(--cat-6);
  --kpi-soft: var(--cat-6-soft);
  --kpi-line: var(--cat-6-line);

  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px 20px 15px;
  border-radius: var(--radius-card);
  background: var(--card);
  border: 1px solid var(--line);
  box-shadow: var(--shadow-base);
  cursor: pointer;
  outline: none;
  transition:
    transform var(--motion-base) var(--ease-out),
    box-shadow var(--motion-base) var(--ease-out),
    border-color var(--motion-base) var(--ease-standard);

  &:hover,
  &:focus-visible {
    transform: translateY(-3px);
    box-shadow: var(--shadow-2);
    border-color: var(--kpi-line);

    .kpi-icon {
      transform: scale(1.08) rotate(-5deg);
      background: var(--kpi-accent);
      color: var(--on-primary);
    }

    .action-arrow {
      transform: translateX(4px);
    }
  }

  &:focus-visible {
    box-shadow:
      0 0 0 4px var(--focus-ring),
      var(--shadow-2);
  }

  &:active {
    transform: translateY(0) scale(0.99);
  }
}

.tone-blue {
  --kpi-accent: var(--cat-6);
  --kpi-soft: var(--cat-6-soft);
  --kpi-line: var(--cat-6-line);
}

.tone-amber {
  --kpi-accent: var(--cat-5);
  --kpi-soft: var(--cat-5-soft);
  --kpi-line: var(--cat-5-line);
}

.tone-red {
  --kpi-accent: var(--cat-1);
  --kpi-soft: var(--cat-1-soft);
  --kpi-line: var(--cat-1-line);
}

.tone-teal {
  --kpi-accent: var(--cat-2);
  --kpi-soft: var(--cat-2-soft);
  --kpi-line: var(--cat-2-line);
}

.kpi-head {
  display: flex;
  align-items: center;
  gap: 10px;
  position: relative;
  z-index: 1;
}

.kpi-icon {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-button);
  display: grid;
  place-items: center;
  background: var(--kpi-soft);
  color: var(--kpi-accent);
  flex-shrink: 0;
  transition:
    transform var(--motion-slow) var(--ease-spring),
    background-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard);
}

.kpi-svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.kpi-label {
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text-2);
}

.kpi-value {
  position: relative;
  z-index: 1;
  font-size: 34px;
  line-height: 1.1;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text);

  small {
    font-family: var(--font-family-base);
    font-size: var(--font-size-caption);
    font-weight: 500;
    color: var(--muted);
    margin-left: 4px;
  }
}

.action-title {
  position: relative;
  z-index: 1;
  font-family: var(--font-family-head);
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
  padding: 5px 0 3px;
  color: var(--text);
}

.kpi-foot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &.is-warn {
    color: var(--warn-dark-2);
  }

  &.is-action {
    color: var(--kpi-accent);
    font-weight: 600;
  }
}

.action-arrow {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
  transition: transform var(--motion-base) var(--ease-out);
}

.kpi-wave {
  position: absolute;
  right: 12px;
  bottom: 10px;
  width: 42%;
  height: 38px;
  pointer-events: none;
}

.wave-area {
  fill: var(--kpi-accent);
  opacity: 0.08;
}

.wave-line {
  fill: none;
  stroke: var(--kpi-accent);
  stroke-width: 1.8;
  stroke-linecap: round;
  opacity: 0.55;
  vector-effect: non-scaling-stroke;
}

@media (max-width: 1240px) {
  .kpi-entries-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
}

@media (max-width: 540px) {
  .kpi-entries-grid {
    gap: 10px;
  }

  .kpi-card {
    padding: 14px;
  }

  .kpi-value {
    font-size: 26px;
  }

  .action-title {
    font-size: 16px;
  }

  .kpi-wave {
    width: 38%;
    height: 30px;
  }
}
</style>
