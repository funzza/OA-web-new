<template>
  <section class="file-card" aria-label="共享文件资料">
    <header class="card-header-row">
      <HomeCardTitle :icon="Folder">文件资料</HomeCardTitle>
      <button type="button" class="card-more-link" @click="handleMore">更多 &gt;</button>
    </header>

    <div class="file-list-container">
      <div v-if="files.length === 0" class="empty-tip">暂无共享文件</div>
      <ul v-else class="file-list">
        <li
          v-for="(item, idx) in files.slice(0, 4)"
          :key="String(item.datumId || idx)"
          class="file-item"
          @click="handleFileClick(item.datumId)"
        >
          <span class="file-chip" aria-hidden="true">
            <svg class="file-svg" viewBox="0 0 24 24">
              <path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" />
              <path d="M14 3.5v5h5M8.5 13h7M8.5 16.5h5" />
            </svg>
          </span>
          <span class="file-name" :title="item.datumName || '未命名文件'">
            {{ item.datumName || '未命名文件' }}
          </span>
          <time class="file-date oa-tnum">{{ formatMonthDay(item.modifyTime) }}</time>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { Folder } from '@element-plus/icons-vue'
import type { FileDocItem } from '@/api'
import { formatMonthDay } from '../composables/formatDate'
import HomeCardTitle from './HomeCardTitle.vue'

withDefaults(
  defineProps<{
    files?: FileDocItem[]
  }>(),
  {
    files: () => []
  }
)

const router = useRouter()

function handleMore(): void {
  void router.push('/myProfile/list')
}

function handleFileClick(datumId?: number | string): void {
  // 修复 LI-051: 严谨拼接 ?datumId= 参数跳转
  // 铁律④：后端 Jackson2Object 全局把 null 序列化为 ""，空串与 null/undefined 同样视为主键缺失，
  // 三者任一为空都必须降级跳列表，严禁拼出 /myProfile/detail?datumId= 空参
  if (datumId !== undefined && datumId !== null && datumId !== '') {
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
  background: var(--card);
  box-shadow: var(--shadow-base);
  overflow: hidden;
}

.card-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 18px 12px;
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

.file-list-container {
  min-height: 96px;
  padding: 4px 0 8px;
}

.file-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.file-item {
  display: flex;
  align-items: center;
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

    .file-name {
      color: var(--blue);
    }

    .file-chip {
      background: var(--blue);
      color: var(--on-primary);
    }
  }
}

.file-chip {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  background: var(--blue-pale);
  color: var(--blue);
  flex-shrink: 0;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);
}

.file-svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.file-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text);
  transition: color var(--motion-fast) var(--ease-standard);
}

.file-date {
  font-size: var(--font-size-mini);
  color: var(--muted);
  flex-shrink: 0;
}

.empty-tip {
  padding: 24px 18px;
  text-align: center;
  color: var(--muted);
  font-size: var(--font-size-mini);
}
</style>
