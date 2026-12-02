<template>
  <section v-if="groups.length > 0" class="notice-card" aria-label="公告与红头文件">
    <header class="card-header-row">
      <HomeCardTitle :icon="Bell">{{ headerTitle }}</HomeCardTitle>

      <div
        v-if="groups.length > 1"
        ref="tabsRef"
        class="notice-tabs"
        :class="{ 'ind-ready': isReady }"
        role="tablist"
      >
        <span class="seg-ind" :style="indicatorStyle" aria-hidden="true" />
        <button
          v-for="(group, idx) in groups"
          :key="String(group.bigCate ?? idx)"
          type="button"
          role="tab"
          class="notice-tab-btn"
          :class="{ 'is-active': idx === activeIndex }"
          :aria-selected="idx === activeIndex"
          @click="activeIndex = idx"
        >
          {{ group.bigCateName || '公告' }}
        </button>
      </div>

      <button type="button" class="card-more-link" @click="handleMore(activeGroup?.bigCate)">
        更多 &gt;
      </button>
    </header>

    <!-- 红头文件经典双线版头 -->
    <div class="redhead-rule" aria-hidden="true" />

    <div class="notice-list-container">
      <div v-if="!activeGroup?.infos || activeGroup.infos.length === 0" class="empty-tip">
        暂无公告公文
      </div>
      <ul v-else :key="activeKey" class="notice-list">
        <li
          v-for="(info, idx) in activeGroup.infos.slice(0, 4)"
          :key="String(info.wfInstId || idx)"
          class="notice-item"
          @click="handleItemClick(info.wfInstId)"
        >
          <div class="notice-cal" aria-hidden="true">
            <small>{{ parseDate(info.issueDate).month }}</small>
            <b class="oa-num">{{ parseDate(info.issueDate).day }}</b>
          </div>

          <div class="notice-body">
            <div class="notice-cate-row">
              <span class="notice-redhead-label">
                {{ activeGroup.bigCateName || '通知公告' }}
              </span>
              <span v-if="toSafeNumber(info.importance) === 3" class="badge-hot">HOT</span>
              <span v-if="toSafeNumber(info.hasAttachs) === 1" class="badge-attach">含附件</span>
            </div>

            <div class="notice-title" :title="info.infoTitle || '无标题'">
              {{ info.infoTitle || '无标题' }}
            </div>

            <div class="notice-meta">
              <i v-if="toSafeNumber(info.importance) === 3" class="urgent-dot" aria-hidden="true" />
              <time class="oa-tnum">{{ formatMonthDay(info.issueDate) || '近期发布' }}</time>
            </div>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Bell } from '@element-plus/icons-vue'
import type { InfoCategoryGroup } from '@/api'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import { formatMonthDay } from '../composables/formatDate'
import { parseMonthDayParts, type MonthDayParts } from '../composables/homePresentation'
import { toSafeNumber } from '../composables/usePortalHome'
import HomeCardTitle from './HomeCardTitle.vue'

const props = withDefaults(
  defineProps<{
    groups?: InfoCategoryGroup[]
  }>(),
  {
    groups: () => []
  }
)

const router = useRouter()
const activeIndex = ref<number>(0)
const tabsRef = ref<HTMLElement | null>(null)

watch(
  () => props.groups.length,
  (len) => {
    if (activeIndex.value >= len) {
      activeIndex.value = 0
    }
  }
)

const activeGroup = computed<InfoCategoryGroup | undefined>(() => props.groups[activeIndex.value])
const activeKey = computed(() => `${activeIndex.value}:${activeGroup.value?.bigCate ?? ''}`)
const headerTitle = computed(() =>
  props.groups.length === 1 ? props.groups[0]?.bigCateName || '通知公告' : '公告与红头文件'
)

const { indicatorStyle, isReady } = useSlidingIndicator(tabsRef, activeKey)

function parseDate(dateStr?: string): MonthDayParts {
  return parseMonthDayParts(dateStr)
}

function handleMore(bigCate?: number | string): void {
  void router.push(`/info/index?bigCate=${bigCate ?? ''}`)
}

function handleItemClick(wfInstId?: number | string): void {
  if (wfInstId !== undefined && wfInstId !== null && wfInstId !== '') {
    void router.push(`/info/detail?wfInstId=${wfInstId}`)
  }
}
</script>

<style scoped lang="scss">
.notice-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background: var(--card);
  box-shadow: var(--shadow-base);
  overflow: hidden;
  transition:
    box-shadow var(--motion-base) var(--ease-out),
    border-color var(--motion-base) var(--ease-standard);

  &:hover {
    box-shadow: var(--shadow-2);
    border-color: var(--line-strong);
  }
}

.card-header-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 14px 18px 12px;
}

.notice-tabs {
  position: relative;
  display: inline-flex;
  align-items: center;
  margin-left: auto;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 2px;
  border-radius: var(--radius-button);
  background: var(--seg-bg);
  border: 1px solid var(--line);

  &::-webkit-scrollbar {
    display: none;
  }

  &.ind-ready > .seg-ind {
    transition:
      transform var(--motion-slow) var(--ease-out),
      width var(--motion-slow) var(--ease-out);
  }
}

.seg-ind {
  position: absolute;
  z-index: 0;
  top: 2px;
  bottom: 2px;
  left: 0;
  width: 0;
  border-radius: 6px;
  background: var(--seg-active);
  box-shadow: var(--segmented-active-shadow);
  pointer-events: none;
}

.notice-tab-btn {
  position: relative;
  z-index: 1;
  border: 0;
  background: transparent;
  padding: 3px 8px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: color var(--motion-base) var(--ease-standard);

  &:hover {
    color: var(--text);
  }

  &.is-active {
    color: var(--redhead);
    font-weight: 600;
  }
}

.card-more-link {
  margin-left: auto;
  flex-shrink: 0;
  white-space: nowrap;
  border: 0;
  background: transparent;
  padding: 4px 6px;
  border-radius: 6px;
  font-size: var(--font-size-mini);
  color: var(--muted);
  cursor: pointer;

  &:hover {
    color: var(--blue);
    background: var(--blue-pale);
  }
}

.notice-tabs + .card-more-link {
  margin-left: 0;
}

.redhead-rule {
  height: 5px;
  margin: 0 18px 4px;
  border-top: 2px solid var(--redhead);
  border-bottom: 1px solid var(--redhead);
  opacity: 0.92;
}

.notice-list-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 160px;
}

.notice-list {
  list-style: none;
  padding: 0 0 6px;
  margin: 0;
  animation: oa-rise-sm var(--motion-slow) var(--ease-out) both;
}

.notice-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 18px;
  border-top: 1px solid var(--line-soft);
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:first-child {
    border-top: 0;
  }

  &:hover {
    background: var(--surface-2);

    .notice-title {
      color: var(--blue);
    }
  }
}

.notice-cal {
  flex: none;
  width: 44px;
  text-align: center;
  border-radius: var(--radius-button);
  overflow: hidden;
  border: 1px solid var(--line);
  border-top: 2px solid var(--redhead);
  background: var(--surface-2);

  small {
    display: block;
    font-size: 10.5px;
    line-height: 1.45;
    padding: 1px 0;
    color: var(--muted);
    background: transparent;
    border-bottom: 1px solid var(--line-soft);
    letter-spacing: 0.04em;
  }

  b {
    display: block;
    font-size: 16px;
    line-height: 24px;
    font-weight: 700;
    color: var(--text);
  }
}

.notice-body {
  flex: 1;
  min-width: 0;
}

.notice-cate-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 2px;
}

.notice-redhead-label {
  font-family: var(--font-family-serif);
  font-size: var(--font-size-mini);
  font-weight: 600;
  color: var(--redhead);
  letter-spacing: 0.04em;
}

.badge-hot {
  background: var(--badge-hot-bg);
  color: var(--on-primary);
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 4px;
  line-height: 1.3;
  flex-shrink: 0;
}

.badge-attach {
  background: var(--surface-2);
  color: var(--muted);
  border: 1px solid var(--line);
  font-size: 10px;
  padding: 0 5px;
  border-radius: 4px;
  line-height: 1.5;
}

.notice-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  line-height: 1.48;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  transition: color var(--motion-fast) var(--ease-standard);
}

.notice-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 4px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.urgent-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--red);
  flex-shrink: 0;
}

.empty-tip {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px 18px;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
