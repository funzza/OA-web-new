<template>
  <div
    v-if="hasLead || groups.length > 0"
    class="information-grid"
    :class="{ 'is-three-up': !hasLead && groups.length === 3 }"
  >
    <slot name="lead" />
    <section v-for="group in groups" :key="String(group.bigCate)" class="info-card">
      <header class="card-header-row">
        <HomeCardTitle :icon="groupIcon(group.bigCateName)">
          {{ group.bigCateName || '信息栏目' }}
        </HomeCardTitle>
        <button type="button" class="card-more-link" @click="handleMore(group.bigCate)">
          更多 &gt;
        </button>
      </header>

      <div class="info-list-container">
        <div v-if="!group.infos || group.infos.length === 0" class="empty-tip">暂无数据</div>
        <ul v-else class="info-list">
          <li
            v-for="(info, idx) in group.infos.slice(0, 5)"
            :key="String(info.wfInstId || idx)"
            class="info-item"
            @click="handleItemClick(info.wfInstId)"
          >
            <div class="info-title-box">
              <span class="info-text" :title="info.infoTitle || '无标题'">
                {{ info.infoTitle || '无标题' }}
              </span>
              <span v-if="toSafeNumber(info.importance) === 3" class="badge-hot">HOT</span>
            </div>
            <time class="info-date oa-tnum">{{ formatMonthDay(info.issueDate) }}</time>
          </li>
        </ul>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Collection, Document, Folder, Reading, Trophy } from '@element-plus/icons-vue'
import type { InfoCategoryGroup } from '@/api'
import { formatMonthDay } from '../composables/formatDate'
import { toSafeNumber } from '../composables/usePortalHome'
import HomeCardTitle from './HomeCardTitle.vue'

withDefaults(
  defineProps<{
    groups?: InfoCategoryGroup[]
    hasLead?: boolean
  }>(),
  {
    groups: () => [],
    hasLead: false
  }
)

const router = useRouter()

/** 按栏目名称关键字选图标，未命中用文档图标（栏目名称由后端字典配置，不写死栏目） */
function groupIcon(name?: string) {
  const text = name ?? ''
  if (text.includes('文件')) return Folder
  if (text.includes('制度') || text.includes('规章')) return Collection
  if (text.includes('文化')) return Trophy
  if (text.includes('学习') || text.includes('培训')) return Reading
  return Document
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
.information-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;

  &.is-three-up {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

.info-card {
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
  justify-content: space-between;
  gap: 10px;
  padding: 14px 18px 12px;
  border-bottom: 1px solid var(--line-soft);
}

.card-more-link {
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

.info-list-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 160px;
  padding: 4px 0 8px;
}

.info-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.info-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 18px;
  border-top: 1px solid var(--line-soft);
  font-size: var(--font-size-small);
  cursor: pointer;
  transition: background-color var(--motion-fast) var(--ease-standard);

  &:first-child {
    border-top: 0;
  }

  &:hover {
    background: var(--surface-2);

    .info-text {
      color: var(--blue);
    }

    .info-title-box::before {
      background: var(--blue);
    }
  }
}

.info-title-box {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: 1;
  min-width: 0;

  &::before {
    content: '';
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--dot-color);
    flex: none;
    transition: background-color var(--motion-fast) var(--ease-standard);
  }
}

.info-text {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
  transition: color var(--motion-fast) var(--ease-standard);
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

.info-date {
  font-size: var(--font-size-mini);
  color: var(--muted);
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

@media (max-width: 1199px) {
  .information-grid.is-three-up {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 767px) {
  .information-grid,
  .information-grid.is-three-up {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
}
</style>
