<template>
  <div v-if="groups.length > 0" class="notice-stack">
    <el-card
      v-for="group in groups"
      :key="String(group.bigCate)"
      class="notice-card"
      shadow="never"
    >
      <template #header>
        <div class="card-header-row">
          <HomeCardTitle :icon="Bell">{{ group.bigCateName || '通知公告' }}</HomeCardTitle>
          <el-button link type="primary" class="more-link" @click="handleMore(group.bigCate)">
            更多 &gt;
          </el-button>
        </div>
      </template>

      <div class="notice-list-container">
        <div v-if="!group.infos || group.infos.length === 0" class="empty-tip">暂无数据</div>
        <ul v-else class="notice-list">
          <li
            v-for="(info, idx) in group.infos.slice(0, 4)"
            :key="String(info.wfInstId || idx)"
            class="notice-item"
            @click="handleItemClick(info.wfInstId)"
          >
            <div class="notice-title-box">
              <span class="notice-text">{{ info.infoTitle || '无标题' }}</span>
              <span v-if="toSafeNumber(info.importance) === 3" class="badge-hot">HOT</span>
            </div>
            <time class="notice-date">{{ formatMonthDay(info.issueDate) }}</time>
          </li>
        </ul>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Bell } from '@element-plus/icons-vue'
import type { InfoCategoryGroup } from '@/api'
import { formatMonthDay } from '../composables/formatDate'
import { toSafeNumber } from '../composables/usePortalHome'
import HomeCardTitle from './HomeCardTitle.vue'

withDefaults(
  defineProps<{
    groups?: InfoCategoryGroup[]
  }>(),
  {
    groups: () => []
  }
)

const router = useRouter()

function handleMore(bigCate?: number | string): void {
  void router.push(`/info/index?bigCate=${bigCate ?? ''}`)
}

function handleItemClick(wfInstId?: number | string): void {
  if (wfInstId) {
    void router.push(`/info/detail?wfInstId=${wfInstId}`)
  }
}
</script>

<style scoped lang="scss">
.notice-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.notice-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.more-link {
  font-size: var(--font-size-mini);
  color: var(--muted);

  &:hover {
    color: var(--blue);
  }
}

.notice-list-container {
  min-height: 100px;
}

.notice-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.notice-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 2px;
  border-bottom: 1px solid var(--divider-color);
  font-size: var(--font-size-small);
  cursor: pointer;

  &:hover {
    .notice-text {
      color: var(--blue);
    }
  }

  &:last-child {
    border-bottom: none;
  }
}

.notice-title-box {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;

  &::before {
    content: '';
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--dot-color);
    flex: none;
  }
}

.notice-item:hover .notice-title-box::before {
  background: var(--blue);
}

.notice-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}

.badge-hot {
  background-color: var(--badge-hot-bg);
  color: var(--card);
  font-size: 10px;
  font-weight: 700;
  padding: 1px 4px;
  border-radius: 3px;
  flex-shrink: 0;
}

.notice-date {
  font-size: var(--font-size-mini);
  color: var(--muted);
  flex-shrink: 0;
}

.empty-tip {
  padding: 24px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
