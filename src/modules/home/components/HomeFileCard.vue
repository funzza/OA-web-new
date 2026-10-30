<template>
  <el-card class="file-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <span class="card-title">文件资料</span>
        <el-button link type="primary" class="more-link" @click="handleMore"> 更多 &gt; </el-button>
      </div>
    </template>

    <div class="file-list-container">
      <div v-if="files.length === 0" class="empty-tip">暂无共享文件</div>
      <ul v-else class="file-list">
        <li
          v-for="(item, idx) in files.slice(0, 4)"
          :key="String(item.datumId || idx)"
          class="file-item"
          @click="handleFileClick(item.datumId)"
        >
          <div class="file-title-box">
            <span class="file-idx">{{ idx + 1 }}.</span>
            <span class="file-name">{{ item.datumName || '未命名文件' }}</span>
          </div>
          <time class="file-date">{{ formatDate(item.modifyTime) }}</time>
        </li>
      </ul>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { FileDocItem } from '@/api'

withDefaults(
  defineProps<{
    files?: FileDocItem[]
  }>(),
  {
    files: () => []
  }
)

const router = useRouter()

function formatDate(dateStr?: string): string {
  if (!dateStr) return ''
  return dateStr.slice(0, 10)
}

function handleMore(): void {
  void router.push('/myProfile/list')
}

function handleFileClick(datumId?: number | string): void {
  // 修复 LI-051: 严谨拼接 ?datumId= 参数跳转
  if (datumId !== undefined && datumId !== null) {
    void router.push(`/myProfile/detail?datumId=${datumId}`)
  } else {
    void router.push('/myProfile/list')
  }
}
</script>

<style scoped lang="scss">
.file-card {
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background-color: var(--card);
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-title {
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

.file-list-container {
  min-height: 100px;
}

.file-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.file-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 2px;
  border-bottom: 1px solid var(--divider-color);
  font-size: var(--font-size-small);
  cursor: pointer;

  &:hover {
    .file-name {
      color: var(--blue);
    }
  }

  &:last-child {
    border-bottom: none;
  }
}

.file-title-box {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.file-idx {
  color: var(--muted);
  font-size: var(--font-size-mini);
}

.file-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
}

.file-date {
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
