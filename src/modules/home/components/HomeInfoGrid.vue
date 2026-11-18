<template>
  <div class="information-grid">
    <el-card v-for="group in groups" :key="String(group.bigCate)" class="info-card" shadow="never">
      <template #header>
        <div class="card-header-row">
          <HomeCardTitle :icon="groupIcon(group.bigCateName)">
            {{ group.bigCateName || '信息栏目' }}
          </HomeCardTitle>
          <el-button link type="primary" class="more-link" @click="handleMore(group.bigCate)">
            更多 &gt;
          </el-button>
        </div>
      </template>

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
              <span class="info-text">{{ info.infoTitle || '无标题' }}</span>
              <span v-if="toSafeNumber(info.importance) === 3" class="badge-hot">HOT</span>
            </div>
            <time class="info-date">{{ formatMonthDay(info.issueDate) }}</time>
          </li>
        </ul>
      </div>
    </el-card>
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
  }>(),
  {
    groups: () => []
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
  if (wfInstId) {
    void router.push(`/info/detail?wfInstId=${wfInstId}`)
  }
}
</script>

<style scoped lang="scss">
.information-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 20px;
}

.info-card {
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

.info-list-container {
  min-height: 140px;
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
  padding: 8px 2px;
  border-bottom: 1px solid var(--divider-color);
  font-size: var(--font-size-small);
  cursor: pointer;

  &:hover {
    .info-text {
      color: var(--blue);
    }
  }

  &:last-child {
    border-bottom: none;
  }
}

.info-title-box {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;

  /* 圆点标记（样板 styles.css:11 .information-item:before） */
  &::before {
    content: '';
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: var(--dot-color);
    flex: none;
  }
}

.info-item:hover .info-title-box::before {
  background: var(--blue);
}

.info-text {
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

.info-date {
  font-size: var(--font-size-mini);
  color: var(--muted);
  flex-shrink: 0;
}

.empty-tip {
  padding: 32px 0;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}

@media (max-width: 760px) {
  .information-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
</style>
