<template>
  <el-card class="file-card" shadow="never">
    <template #header>
      <div class="card-header-row">
        <HomeCardTitle :icon="Folder">文件资料</HomeCardTitle>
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
            <span class="file-name">{{ item.datumName || '未命名文件' }}</span>
          </div>
          <time class="file-date">{{ formatMonthDay(item.modifyTime) }}</time>
        </li>
      </ul>
    </div>
  </el-card>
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

.file-item:hover .file-title-box::before {
  background: var(--blue);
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
