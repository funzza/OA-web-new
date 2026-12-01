<template>
  <div class="kpi-entries-grid" aria-label="工作台核心指标与常用入口">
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
        <span>{{ waitDealCount }}</span>
        <small>项</small>
      </div>
      <div class="kpi-foot" :class="{ 'is-warn': waitDealCount > 0 }">
        <span>{{ waitDealCount > 0 ? '待您审批流转，建议优先处理' : '当前待办已全部清零' }}</span>
      </div>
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
        <span>{{ unreadCount }}</span>
        <small>条</small>
      </div>
      <div class="kpi-foot" :class="{ 'is-warn': unreadCount > 0 }">
        <span>{{ unreadCount > 0 ? '包含站内寻呼与流程提醒' : '站内消息均已查阅' }}</span>
      </div>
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
        <span>{{ noticeCount }}</span>
        <small>篇</small>
      </div>
      <div class="kpi-foot">
        <span>{{ noticeCount > 0 ? '近期红头与重要公告汇总' : '暂无近期发布公告' }}</span>
      </div>
    </div>

    <!-- 4. 我的常用（读取本地标星收藏前 3 个常用流程直达；空收藏时引导去 /flow/new 标星） -->
    <div
      class="kpi-card kpi-card--favorites tone-teal"
      :role="favoriteFlows.length === 0 ? 'button' : undefined"
      :tabindex="favoriteFlows.length === 0 ? 0 : undefined"
      @click="handleFavoritesCardClick"
      @keydown.enter="handleFavoritesCardClick"
      @keydown.space.prevent="handleFavoritesCardClick"
    >
      <div class="kpi-head">
        <span class="kpi-icon" aria-hidden="true">
          <svg class="kpi-svg" viewBox="0 0 24 24">
            <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.7-5.2 2.7 1-5.9-4.3-4.2 5.9-.9z" />
          </svg>
        </span>
        <span class="kpi-label">我的常用</span>
        <button type="button" class="favorites-hall-link" @click.stop="navigate('/flow/new')">
          流程大厅 &gt;
        </button>
      </div>

      <div v-if="favoriteFlows.length > 0" class="favorites-list">
        <button
          v-for="item in favoriteFlows"
          :key="item.id"
          type="button"
          class="favorite-chip"
          :title="item.name"
          @click.stop="launchFavoriteFlow(item)"
        >
          <span class="favorite-chip-name">{{ item.name }}</span>
          <svg class="chip-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
          </svg>
        </button>
      </div>

      <div v-else class="favorites-empty">
        <span class="favorites-empty-title">暂未收藏常用流程</span>
        <span class="kpi-foot is-action">
          <span>去新建流程标星常用表单</span>
          <svg class="action-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" />
          </svg>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useHomeFavoriteFlows } from '../composables/useHomeFavoriteFlows'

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
const { favoriteFlows, launchFavoriteFlow } = useHomeFavoriteFlows()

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

function handleFavoritesCardClick(): void {
  if (favoriteFlows.value.length === 0) {
    navigate('/flow/new')
  }
}
</script>

<style scoped lang="scss">
.kpi-entries-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.kpi-card {
  --kpi-accent: var(--cat-6);
  --kpi-soft: var(--cat-6-soft);
  --kpi-line: var(--cat-6-line);

  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  min-height: 104px;
  padding: 13px 16px;
  border-radius: var(--radius-card);
  background: var(--card);
  border: 1px solid var(--line);
  cursor: pointer;
  outline: none;
  transition:
    transform var(--motion-base) var(--ease-out),
    box-shadow var(--motion-base) var(--ease-out),
    border-color var(--motion-base) var(--ease-standard);

  &:hover,
  &:focus-visible {
    transform: translateY(-2px);
    box-shadow: var(--shadow-2);
    border-color: var(--kpi-line);

    .kpi-icon {
      background: var(--kpi-accent);
      color: var(--on-primary);
    }

    .action-arrow {
      transform: translateX(3px);
    }
  }

  &:focus-visible {
    box-shadow:
      0 0 0 3px var(--focus-ring),
      var(--shadow-2);
  }

  &:active {
    transform: scale(0.99);
  }
}

.kpi-card--favorites {
  cursor: default;

  &[role='button'] {
    cursor: pointer;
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
  gap: 8px;
}

.kpi-icon {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-button);
  display: grid;
  place-items: center;
  background: var(--kpi-soft);
  color: var(--kpi-accent);
  flex-shrink: 0;
  transition:
    background-color var(--motion-base) var(--ease-standard),
    color var(--motion-base) var(--ease-standard);
}

.kpi-svg {
  width: 16px;
  height: 16px;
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
  font-size: 28px;
  line-height: 1.1;
  font-weight: 600;
  letter-spacing: -0.01em;
  color: var(--text);

  small {
    font-family: var(--font-family-base);
    font-size: var(--font-size-mini);
    font-weight: 500;
    color: var(--muted);
    margin-left: 4px;
  }
}

.kpi-foot {
  display: flex;
  align-items: center;
  gap: 5px;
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

.favorites-hall-link {
  margin-left: auto;
  border: 0;
  background: transparent;
  padding: 2px 4px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--muted);
  cursor: pointer;
  white-space: nowrap;
  transition:
    color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard);

  &:hover {
    color: var(--kpi-accent);
    background: var(--kpi-soft);
  }
}

.favorites-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.favorite-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  padding: 3px 8px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: var(--surface-2);
  color: var(--text);
  font-size: var(--font-size-mini);
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  transition:
    border-color var(--motion-fast) var(--ease-standard),
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    border-color: var(--kpi-line);
    background: var(--kpi-soft);
    color: var(--kpi-accent);

    .chip-arrow {
      transform: translateX(2px);
    }
  }
}

.favorite-chip-name {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chip-arrow,
.action-arrow {
  width: 13px;
  height: 13px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
  transition: transform var(--motion-base) var(--ease-out);
}

.favorites-empty {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.favorites-empty-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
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
    padding: 12px 13px;
  }

  .kpi-value {
    font-size: 24px;
  }
}
</style>
