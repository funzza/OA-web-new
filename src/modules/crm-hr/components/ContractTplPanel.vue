<script setup lang="ts">
/**
 * 合同管理-左栏合同模板面板（/crm/contract）
 * 附件列经免鉴权 /dlfile/{filePath} 地址配合平台外链桥接下载，零明文 token（SEC-004）。
 */
import { ref } from 'vue'
import { Plus, Delete, Check, Close } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { buildFileUrlByPath } from '@/api/file-url'
import { openExternalUrl } from '@/core/platform'
import type { ContractTplItem } from '@/api/crm/hr'

defineProps<{
  loading: boolean
  list: ContractTplItem[]
  total: number
  pageNo: number
  pageSize: number
  selectedTplId: number | string
  selectedRows: ContractTplItem[]
}>()

const emit = defineEmits<{
  (e: 'row-click', row: ContractTplItem): void
  (e: 'add'): void
  (e: 'edit', row: ContractTplItem): void
  (e: 'delete', row: ContractTplItem): void
  (e: 'enable', row: ContractTplItem): void
  (e: 'disable', row: ContractTplItem): void
  (e: 'batch-delete'): void
  (e: 'batch-enable'): void
  (e: 'batch-disable'): void
  (e: 'selection-change', rows: unknown[]): void
  (e: 'pagination-change', params: { pageNo: number; pageSize: number }): void
}>()

const tableRef = ref<{ clearSelection: () => void } | null>(null)
defineExpose({ tableRef })

/** 合同模板附件公开下载地址（/dlfile/** 后端免鉴权，不拼接冗余 token，SEC-004） */
function fileDownloadUrl(row: ContractTplItem): string {
  return buildFileUrlByPath(row.filePath)
}

function handleOpenFile(row: ContractTplItem): void {
  const url = fileDownloadUrl(row)
  if (!url) return
  void openExternalUrl(url)
}
</script>

<template>
  <div class="contract-panel">
    <div class="panel-toolbar">
      <span class="panel-title">合同模板</span>
      <div class="toolbar-actions">
        <el-button type="primary" :icon="Plus" size="small" @click="emit('add')">添加</el-button>
        <el-button
          type="danger"
          plain
          :icon="Delete"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-delete')"
        >
          批量删除
        </el-button>
        <el-button
          type="success"
          plain
          :icon="Check"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-enable')"
        >
          批量启用
        </el-button>
        <el-button
          type="warning"
          plain
          :icon="Close"
          size="small"
          :disabled="selectedRows.length === 0"
          @click="emit('batch-disable')"
        >
          批量停用
        </el-button>
      </div>
    </div>

    <OaTable
      ref="tableRef"
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      row-key="tplId"
      highlight-current-row
      @selection-change="emit('selection-change', $event)"
      @pagination-change="emit('pagination-change', $event)"
      @row-click="emit('row-click', $event as ContractTplItem)"
    >
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column label="序号" type="index" width="70" align="center" />
      <el-table-column prop="tplName" label="模板名称" min-width="150" show-overflow-tooltip />
      <el-table-column prop="tplTypeName" label="模板类型" min-width="120" show-overflow-tooltip />
      <el-table-column label="合同模板附件" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <a
            v-if="row.filePath"
            class="file-link"
            :href="fileDownloadUrl(row as ContractTplItem)"
            target="_blank"
            rel="noopener noreferrer"
            @click.prevent="handleOpenFile(row as ContractTplItem)"
          >
            {{ row.fileName }}
          </a>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="220" align="center" fixed="right">
        <template #default="{ row }">
          <!-- LI-094：行内操作显式传行数据，@click.stop 阻断冒泡触发表格 @row-click
               （旧依赖行点击冒泡填充表单，会误切左栏选中模板并联动右栏种类） -->
          <el-button
            link
            type="primary"
            size="small"
            @click.stop="emit('edit', row as ContractTplItem)"
            >编辑</el-button
          >
          <el-button
            link
            type="danger"
            size="small"
            @click.stop="emit('delete', row as ContractTplItem)"
            >删除</el-button
          >
          <el-button
            v-if="String(row.state) === '1'"
            link
            type="warning"
            size="small"
            @click.stop="emit('disable', row as ContractTplItem)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            size="small"
            @click.stop="emit('enable', row as ContractTplItem)"
          >
            启用
          </el-button>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.contract-panel {
  height: 100%;
  min-width: 0;

  :deep(.table-pagination .el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    row-gap: 8px;
  }
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-bottom: 12px;

  .panel-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text);
    white-space: nowrap;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;

    :deep(.el-button + .el-button) {
      margin-left: 0;
    }
  }
}

.file-link {
  color: var(--blue);
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}
</style>
