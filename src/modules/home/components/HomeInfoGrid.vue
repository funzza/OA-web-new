<template>
  <div class="information-grid">
    <el-card v-for="group in groups" :key="String(group.bigCate)" class="info-card" shadow="never">
      <template #header>
        <div class="card-header-row">
          <span class="group-title">{{ group.bigCateName || '信息栏目' }}</span>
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
              <span class="info-idx">{{ idx + 1 }}.</span>
              <span class="info-text">{{ info.infoTitle || '无标题' }}</span>
              <span v-if="Number(info.important) === 3" class="badge-hot">HOT</span>
            </div>
            <time class="info-date">{{ formatDate(info.issueDate) }}</time>
          </li>
        </ul>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { InfoCategoryGroup } from '@/api'

withDefaults(
  defineProps<{
    groups?: InfoCategoryGroup[]
  }>(),
  {
    groups: () => []
  }
)

const router = useRouter()

function formatDate(dateStr?: string): string {
  if (!dateStr) return ''
  return dateStr.slice(0, 10)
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

.group-title {
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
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
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.info-idx {
  color: var(--muted);
  font-size: var(--font-size-mini);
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
