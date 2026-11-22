<script setup lang="ts">
/**
 * 新建流程大厅宽屏右侧辅助栏（>= 1360px 展示，宽 300px）
 * 依据：opus-design-system-spec.md §5.2
 * 职责：业务分类速览导航与高效发起快捷键指引
 */
import FlowCategoryIcon from './FlowCategoryIcon.vue'
import { ALL_CATEGORY_KEY, type HallCategoryGroup } from '../utils/flowHallPure'

const props = withDefaults(
  defineProps<{
    groups: HallCategoryGroup[]
    selectedCategoryKey: string
    totalWorkflows: number
    commonCount: number
    isMod?: boolean
  }>(),
  {
    isMod: false
  }
)

const emit = defineEmits<{
  (e: 'select-category', cateKey: string): void
  (e: 'focus-search'): void
}>()
</script>

<template>
  <aside class="hall-rail" aria-label="流程大厅辅助栏">
    <!-- 卡片一：分类速览 -->
    <section class="rail-card">
      <header class="rail-card-hd">
        <div class="rail-card-title">
          <svg
            class="rail-hd-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <h3>分类速览</h3>
        </div>
        <span class="rail-total oa-num">{{ props.groups.length }} 类</span>
      </header>

      <div class="rail-cate-list">
        <button
          type="button"
          class="rail-cate-item"
          :class="{ 'is-active': props.selectedCategoryKey === ALL_CATEGORY_KEY }"
          @click="emit('select-category', ALL_CATEGORY_KEY)"
        >
          <span class="rail-cate-ic cat-tone-6">
            <FlowCategoryIcon icon="grid" />
          </span>
          <span class="rail-cate-tx">
            <b>全部{{ props.isMod ? '模板' : '流程' }}</b>
            <small>
              <template v-if="props.commonCount > 0">含 {{ props.commonCount }} 项常用</template>
              <template v-else>展示全部可发起项</template>
            </small>
          </span>
          <span class="rail-cate-cnt oa-num">{{ props.totalWorkflows }}</span>
        </button>

        <button
          v-for="group in props.groups"
          :key="group.key"
          type="button"
          class="rail-cate-item"
          :class="{ 'is-active': props.selectedCategoryKey === group.key }"
          @click="emit('select-category', group.key)"
        >
          <span class="rail-cate-ic" :class="group.visual.toneClass">
            <FlowCategoryIcon :icon="group.visual.icon" />
          </span>
          <span class="rail-cate-tx">
            <b :title="group.cateName">{{ group.cateName }}</b>
            <small>点击筛选该业务分类</small>
          </span>
          <span class="rail-cate-cnt oa-num">{{ group.items.length }}</span>
        </button>
      </div>
    </section>

    <!-- 卡片二：高效发起指引 -->
    <section class="rail-card">
      <header class="rail-card-hd">
        <div class="rail-card-title">
          <svg
            class="rail-hd-svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
          </svg>
          <h3>高效发起指引</h3>
        </div>
      </header>

      <div class="rail-tips">
        <div class="rail-tip-row">
          <kbd class="rail-kbd">/</kbd>
          <span>任意位置按下斜杠，立即聚焦搜索框</span>
        </div>
        <div class="rail-tip-row">
          <kbd class="rail-kbd">↵</kbd>
          <span>检索结果仅剩 1 项时，回车直达填报页</span>
        </div>
        <div class="rail-tip-row">
          <kbd class="rail-kbd">Esc</kbd>
          <span>清空搜索关键词，恢复完整流程视图</span>
        </div>
        <button type="button" class="rail-focus-btn" @click="emit('focus-search')">
          立即键入关键词检索
        </button>
      </div>
    </section>
  </aside>
</template>

<style scoped lang="scss">
.hall-rail {
  position: sticky;
  top: 124px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.rail-card {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  overflow: hidden;
}

.rail-card-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px 12px;
}

.rail-card-title {
  display: flex;
  align-items: center;
  gap: 8px;

  h3 {
    margin: 0;
    font-family: var(--font-family-head);
    font-size: var(--font-size-base-fixed);
    font-weight: 600;
    color: var(--text);
  }
}

.rail-hd-svg {
  width: 17px;
  height: 17px;
  color: var(--blue);
  flex: none;
}

.rail-total {
  font-size: var(--font-size-mini);
  color: var(--muted);
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--surface-2);
}

.rail-cate-list {
  display: flex;
  flex-direction: column;
  max-height: 360px;
  overflow-y: auto;
}

.rail-cate-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 16px;
  border: 0;
  border-top: 1px solid var(--line-soft);
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--surface-2);
  }

  &.is-active {
    background: var(--blue-pale);

    .rail-cate-tx b {
      color: var(--blue);
    }

    .rail-cate-cnt {
      background: var(--blue);
      color: var(--on-primary);
    }
  }
}

.rail-cate-ic {
  --cat-accent: var(--cat-6);
  --cat-soft: var(--cat-6-soft);

  width: 32px;
  height: 32px;
  flex: none;
  border-radius: var(--radius-button);
  padding: 7px;
  display: grid;
  place-items: center;
  color: var(--cat-accent);
  background: var(--cat-soft);

  &.cat-tone-1 {
    --cat-accent: var(--cat-1);
    --cat-soft: var(--cat-1-soft);
  }
  &.cat-tone-2 {
    --cat-accent: var(--cat-2);
    --cat-soft: var(--cat-2-soft);
  }
  &.cat-tone-3 {
    --cat-accent: var(--cat-3);
    --cat-soft: var(--cat-3-soft);
  }
  &.cat-tone-4 {
    --cat-accent: var(--cat-4);
    --cat-soft: var(--cat-4-soft);
  }
  &.cat-tone-5 {
    --cat-accent: var(--cat-5);
    --cat-soft: var(--cat-5-soft);
  }
  &.cat-tone-6 {
    --cat-accent: var(--cat-6);
    --cat-soft: var(--cat-6-soft);
  }
  &.cat-tone-7 {
    --cat-accent: var(--cat-7);
    --cat-soft: var(--cat-7-soft);
  }
  &.cat-tone-8 {
    --cat-accent: var(--cat-8);
    --cat-soft: var(--cat-8-soft);
  }
}

.rail-cate-tx {
  flex: 1;
  min-width: 0;

  b {
    display: block;
    font-size: var(--font-size-caption);
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    display: block;
    font-size: var(--font-size-mini);
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.rail-cate-cnt {
  flex: none;
  min-width: 24px;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--text-2);
  font-size: var(--font-size-mini);
  font-weight: 600;
  display: inline-grid;
  place-items: center;
}

.rail-tips {
  padding: 4px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: var(--font-size-mini);
  color: var(--text-2);
}

.rail-tip-row {
  display: flex;
  align-items: center;
  gap: 10px;
  line-height: 1.45;
}

.rail-kbd {
  flex: none;
  display: inline-grid;
  place-items: center;
  min-width: 28px;
  height: 22px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--line-strong);
  border-bottom-width: 2px;
  background: var(--surface-2);
  color: var(--text-2);
  font-family: var(--font-family-num);
  font-size: 11px;
  font-weight: 600;
}

.rail-focus-btn {
  margin-top: 4px;
  height: 34px;
  border-radius: var(--radius-button);
  border: 1px solid var(--blue-light-7);
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-caption);
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    border-color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--blue-light-8);
    border-color: var(--blue);
  }
}

@media (max-width: 1359px) {
  .hall-rail {
    display: none;
  }
}
</style>
