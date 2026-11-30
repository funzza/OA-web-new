<script setup lang="ts">
/**
 * 合同只读附件列表组件（T-0099 共享组件）
 * 供合同变更流程展示原合同附件、原已签章合同附件，以及合同用章流程展示已签章附件；
 * 预览与下载统一经 @/core/platform/file 的 openProtectedFilePreview 通道，严禁拼接 ?token=。
 */
import { Document, Download, View } from '@element-plus/icons-vue'
import { openProtectedFilePreview } from '@/core/platform/file'
import { useAuthStore } from '@/stores/auth'
import type { ContractAttachFileItem } from '../../types'
import { hasNonEmptyValue } from '../../utils/contractManagePure'

withDefaults(
  defineProps<{
    files: ContractAttachFileItem[]
    emptyText?: string
  }>(),
  {
    emptyText: '暂无附件'
  }
)

function useAuthStoreSafe() {
  try {
    return useAuthStore()
  } catch {
    return null
  }
}

const authStore = useAuthStoreSafe()

async function handlePreview(item: ContractAttachFileItem) {
  if (!hasNonEmptyValue(item.fileId)) return
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName: item.fileName,
    mode: 'preview',
    staffId: authStore?.userInfo?.staffId ?? null,
    entId: authStore?.userInfo?.entId ?? null
  })
}

async function handleDownload(item: ContractAttachFileItem) {
  if (!hasNonEmptyValue(item.fileId)) return
  await openProtectedFilePreview({
    fileId: item.fileId,
    fileName: item.fileName,
    mode: 'download'
  })
}
</script>

<template>
  <div class="readonly-attach-list">
    <ul v-if="files.length > 0" class="attach-items">
      <li v-for="(item, index) in files" :key="String(item.fileId ?? index)" class="attach-row">
        <el-icon class="attach-icon"><Document /></el-icon>
        <span class="attach-name" :title="item.fileName" @click="handlePreview(item)">
          {{ item.fileName }}
        </span>
        <div class="attach-actions print-none">
          <el-button link type="primary" size="small" @click="handlePreview(item)">
            <el-icon><View /></el-icon>
            <span>预览</span>
          </el-button>
          <el-button link type="primary" size="small" @click="handleDownload(item)">
            <el-icon><Download /></el-icon>
            <span>下载</span>
          </el-button>
        </div>
      </li>
    </ul>
    <div v-else class="attach-empty">{{ emptyText }}</div>
  </div>
</template>

<style scoped lang="scss">
.readonly-attach-list {
  width: 100%;
}

.attach-items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.attach-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-bottom: 1px solid var(--line-soft);
  font-size: var(--font-size-small);

  &:last-child {
    border-bottom: none;
  }
}

.attach-icon {
  color: var(--attachment-item-icon);
  flex-shrink: 0;
}

.attach-name {
  flex: 1;
  min-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text);
  cursor: pointer;

  &:hover {
    color: var(--blue);
  }
}

.attach-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.attach-empty {
  color: var(--muted);
  font-size: var(--font-size-small);
  padding: 4px 0;
}

@media print {
  .print-none {
    display: none !important;
  }
}
</style>
