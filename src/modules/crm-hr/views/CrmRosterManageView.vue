<script setup lang="ts">
/**
 * 花名册管理页（T-0022：/crm/rosterManage）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/RosterManage.vue（导入/导出卡 + 87 列宽表 + 分页）
 * 87 列配置驱动渲染（composables/rosterColumns.ts），前 6 列固定左侧；
 * LI-018：不引入任何客户端 xlsx 解析库；LI-094：导入成功后自动刷新列表。
 */
import { onMounted, ref } from 'vue'
import { Download, Upload } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { useRosterManage } from '../composables/useRosterManage'
import { ROSTER_COLUMNS } from '../composables/rosterColumns'
import { formatDateSafe } from '../composables/crmHrPure'

const {
  query,
  list,
  total,
  loading,
  uploading,
  exporting,
  loadData,
  handlePaginationChange,
  goToPage,
  handleImport,
  handleExport
} = useRosterManage()

/** 页码跳转输入 */
const toPage = ref<number>()

onMounted(() => {
  loadData()
})
</script>

<template>
  <div class="crm-roster-view">
    <div class="roster-card">
      <p class="roster-tip">上传花名册Excel,同步更新至系统:</p>
      <div class="roster-actions">
        <el-upload
          :auto-upload="false"
          :limit="1"
          accept=".xlsx , .xls"
          :show-file-list="false"
          :on-change="(file) => handleImport(file)"
        >
          <el-button :icon="Upload" :loading="uploading">选择文件</el-button>
        </el-upload>
        <el-button type="primary" :icon="Download" :loading="exporting" @click="handleExport">
          下载花名册
        </el-button>
      </div>
    </div>

    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="query.pageNo"
      :page-size="query.pageSize"
      row-key="id"
      :max-height="560"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column
        v-for="col in ROSTER_COLUMNS"
        :key="col.key"
        :prop="col.key"
        :label="col.label"
        :fixed="col.fixed ? 'left' : false"
        :min-width="col.minWidth"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          {{ col.format ? formatDateSafe(row[col.key], col.format) : (row[col.key] ?? '') }}
        </template>
      </el-table-column>
      <template #empty>
        <span>{{ loading ? '正在加载' : '没有数据' }}</span>
      </template>
    </OaTable>

    <div class="roster-jump">
      <span class="jump-label">页码</span>
      <el-input-number
        v-model="toPage"
        :controls="false"
        :min="1"
        size="small"
        class="jump-input"
        @keyup.enter="goToPage(Number(toPage))"
      />
      <el-button size="small" type="primary" :disabled="!toPage" @click="goToPage(Number(toPage))">
        跳转
      </el-button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.crm-roster-view {
  height: 100%;
}

.roster-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
  margin-bottom: 16px;
}

.roster-tip {
  margin: 0 0 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.roster-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.roster-jump {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;

  .jump-label {
    font-size: var(--font-size-mini);
    color: var(--muted);
  }

  .jump-input {
    width: 90px;
  }
}
</style>
