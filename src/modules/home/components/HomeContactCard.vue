<template>
  <section class="contact-card" aria-label="通讯录速查">
    <header class="card-header-row">
      <HomeCardTitle :icon="User">通讯录速查</HomeCardTitle>
    </header>

    <div class="contact-filter-box">
      <el-input
        :model-value="keyword"
        placeholder="搜索姓名..."
        size="small"
        clearable
        @update:model-value="emit('update:keyword', $event)"
        @keyup.enter="emit('query')"
      >
        <template #append>
          <el-button size="small" :loading="loading" @click="emit('query')">查询</el-button>
        </template>
      </el-input>

      <div
        ref="tabsRef"
        class="contact-tabs"
        :class="{ 'ind-ready': isReady }"
        role="tablist"
        aria-label="联系人分组"
      >
        <span class="seg-ind" :style="indicatorStyle" aria-hidden="true" />
        <button
          type="button"
          role="tab"
          class="tab-btn"
          :class="{ 'is-active': activeTab === 1 }"
          :aria-selected="activeTab === 1"
          @click="emit('switchTab', 1)"
        >
          最近
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn"
          :class="{ 'is-active': activeTab === 2 }"
          :aria-selected="activeTab === 2"
          @click="emit('switchTab', 2)"
        >
          我的下属
        </button>
        <button
          type="button"
          role="tab"
          class="tab-btn"
          :class="{ 'is-active': activeTab === 3 }"
          :aria-selected="activeTab === 3"
          @click="emit('switchTab', 3)"
        >
          同部门
        </button>
      </div>
    </div>

    <div v-loading="loading" class="contact-list-container">
      <div v-if="contacts.length === 0" class="empty-tip">暂无联系人</div>
      <ul v-else :key="activeTab" class="contact-list">
        <li
          v-for="(item, idx) in contacts.slice(0, 5)"
          :key="String(item.staffId || idx)"
          class="contact-item"
        >
          <span class="staff-avatar" aria-hidden="true">
            {{ (item.staffName || '员').slice(0, 1) }}
          </span>
          <div class="staff-info">
            <span class="staff-name">{{ item.staffName }}</span>
            <span class="staff-org">{{ item.orgName || '—' }}</span>
          </div>
          <span class="staff-phone oa-tnum">
            <OaSensitiveText :value="item.mobile || item.officePhone" type="phone" />
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { User } from '@element-plus/icons-vue'
import type { ContactItem } from '@/api'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { useSlidingIndicator } from '@/core/motion/useSlidingIndicator'
import HomeCardTitle from './HomeCardTitle.vue'

const props = withDefaults(
  defineProps<{
    activeTab?: number
    keyword?: string
    contacts?: ContactItem[]
    loading?: boolean
  }>(),
  {
    activeTab: 1,
    keyword: '',
    contacts: () => [],
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:keyword', val: string): void
  (e: 'switchTab', tab: number): void
  (e: 'query'): void
}>()

const tabsRef = ref<HTMLElement | null>(null)
const { indicatorStyle, isReady } = useSlidingIndicator(tabsRef, () => props.activeTab)
</script>

<style scoped lang="scss">
.contact-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background: var(--card);
  box-shadow: var(--shadow-base);
  overflow: hidden;
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 18px 10px;
}

.contact-filter-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0 18px 12px;
}

.contact-tabs {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 3px;
  border-radius: var(--radius-button);
  background: var(--seg-bg);
  border: 1px solid var(--line);

  &.ind-ready > .seg-ind {
    transition:
      transform var(--motion-slow) var(--ease-out),
      width var(--motion-slow) var(--ease-out);
  }
}

.seg-ind {
  position: absolute;
  z-index: 0;
  top: 3px;
  bottom: 3px;
  left: 0;
  width: 0;
  border-radius: 6px;
  background: var(--seg-active);
  box-shadow: var(--segmented-active-shadow);
  pointer-events: none;
}

.tab-btn {
  position: relative;
  z-index: 1;
  font-size: var(--font-size-mini);
  background: transparent;
  color: var(--muted);
  border: 0;
  padding: 5px 6px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--motion-base) var(--ease-standard);

  &:hover {
    color: var(--text);
  }

  &.is-active {
    color: var(--blue);
    font-weight: 600;
  }
}

.contact-list-container {
  min-height: 112px;
  padding: 0 0 8px;
}

.contact-list {
  list-style: none;
  padding: 0;
  margin: 0;
  animation: oa-rise-sm var(--motion-slow) var(--ease-out) both;
}

.contact-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 18px;
  border-top: 1px solid var(--line-soft);
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:first-child {
    border-top: 0;
  }

  &:hover {
    background: var(--surface-2);
  }
}

.staff-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--blue-pale);
  color: var(--blue);
  font-size: var(--font-size-mini);
  font-weight: 600;
  flex-shrink: 0;
}

.staff-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.staff-name {
  font-size: var(--font-size-caption);
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.staff-org {
  color: var(--muted);
  font-size: var(--font-size-mini);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.staff-phone {
  color: var(--text-2);
  font-size: var(--font-size-mini);
  text-align: right;
  flex-shrink: 0;
}

.empty-tip {
  padding: 24px 18px;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
