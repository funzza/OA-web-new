<template>
  <div>
    <!-- 工具栏：状态过滤 + 恢复/新建（旧 :77-100） -->
    <div class="list-toolbar">
      <div class="toolbar-left">
        <el-select
          :model-value="statusFilter"
          size="small"
          class="status-filter"
          placeholder="全部状态"
          @change="onStatusFilterChange"
        >
          <el-option label="全部状态" value=""></el-option>
          <el-option label="启用" value="ENABLED"></el-option>
          <el-option label="停用" value="DISABLED"></el-option>
          <el-option label="已冻结" value="FROZEN"></el-option>
        </el-select>
      </div>
      <div class="toolbar-actions">
        <el-button v-if="canWrite" size="small" @click="emit('recovery')">恢复发布组</el-button>
        <el-button
          v-if="canWriteSelectedPeriod"
          type="primary"
          size="small"
          @click="emit('create', null)"
          >新建发布组</el-button
        >
      </div>
    </div>

    <!-- 组表：业务优先扫描序（组名→生效周期→成员数→发布人→状态→操作），
         审计/技术事实（版本、配置人、配置时间、成员身份）收进行展开（旧 :152-155 注释口径） -->
    <el-table v-loading="loading" :data="items" size="small" border stripe class="group-table">
      <el-table-column type="expand">
        <template #default="scope">
          <div class="group-detail">
            <div class="detail-line">
              <span class="detail-item">版本 v{{ scope.row.version }}</span>
              <span class="detail-item">配置人 {{ configuredByName(scope.row.configuredBy) }}</span>
              <span class="detail-item">配置时间 {{ scope.row.configuredAt || '-' }}</span>
            </div>
            <div class="detail-line">
              <span class="detail-label">成员（{{ scope.row.memberCount }}）</span>
              <span class="detail-names">{{ formatGroupMemberNames(scope.row.members) }}</span>
            </div>
          </div>
        </template>
      </el-table-column>
      <el-table-column
        prop="name"
        label="组名"
        min-width="150"
        show-overflow-tooltip
      ></el-table-column>
      <el-table-column label="生效周期" width="115">
        <template #default="scope">{{ formatPeriodLabel(scope.row.effectiveFromPeriod) }}</template>
      </el-table-column>
      <el-table-column
        prop="memberCount"
        label="成员数"
        width="75"
        align="center"
      ></el-table-column>
      <el-table-column label="发布人" min-width="170">
        <template #default="scope">
          <span
            v-for="publisher in scope.row.publishers"
            :key="'p-' + String(scope.row.groupId) + '-' + String(publisher.staffId)"
            class="publisher-item"
          >
            {{ displayPersonName(publisher) }}
            <el-tooltip
              v-if="publisher.publicationPermissionValid === false"
              content="发布权限已失效"
              placement="top"
            >
              <el-icon class="publisher-invalid"><WarningFilled /></el-icon>
            </el-tooltip>
          </span>
          <span v-if="!scope.row.publishers || !scope.row.publishers.length" class="muted">-</span>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="scope">
          <el-tag :type="statusTagType(scope.row.status, scope.row.enabled)" size="small">
            {{ parseGroupStatus(scope.row.status, scope.row.enabled).label }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column v-if="canWriteSelectedPeriod" label="操作" width="80" align="center">
        <template #default="scope">
          <el-button
            link
            type="primary"
            size="small"
            @click="emit('edit', scope.row as PublicationGroupItem)"
          >
            编辑
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 空态（旧 :211-215） -->
    <div v-if="!loading && items.length === 0" class="state-block">
      <el-empty description="当前周期暂无发布组">
        <el-button
          v-if="canWriteSelectedPeriod"
          type="primary"
          size="small"
          @click="emit('create', null)"
        >
          新建发布组
        </el-button>
      </el-empty>
    </div>

    <!-- 分页（旧 :218-226） -->
    <div v-if="items.length > 0" class="pagination-row">
      <el-pagination
        layout="total, prev, pager, next"
        :total="pagination.total"
        :page-size="pagination.pageSize"
        :current-page="pagination.page"
        @current-change="onPageChange"
      ></el-pagination>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 发布组列表区块（T-0038 G7 移植）。
 *
 * 对照旧 `src/views/performance/v2/publicationGroups/PublicationGroups.vue`
 * （只读参照 76d3468 基准）:77-226：工具栏（状态过滤 + 恢复发布组/新建
 * 发布组）、组表（expand 行版本/配置人/配置时间/成员名）、空态与分页。
 * 「恢复发布组」仅 canWrite、不受周期可写限制（旧 :88-92，独立管理动作）；
 * 新建/编辑闸门 canWriteSelectedPeriod（旧 :94/:203）。
 */
import { WarningFilled } from '@element-plus/icons-vue'
import type { PublicationGroupItem } from '@/api/performance-v2-settings'
import {
  displayPersonName,
  formatGroupMemberNames,
  formatPeriodLabel,
  parseGroupStatus
} from '../../models/publication-group-core'

defineProps<{
  /** 当前列表页行 */
  items: PublicationGroupItem[]
  /** 列表加载中（表格 v-loading） */
  loading: boolean
  /** 平台写权限 perf:pubgroup:save（恢复发布组按钮） */
  canWrite: boolean
  /** 写入口闸门 canWriteSelectedPeriod（新建/操作列/空态新建） */
  canWriteSelectedPeriod: boolean
  /** 分页状态（useGroupList.pagination） */
  pagination: { page: number; pageSize: number; total: number; hasNext: boolean }
  /** 状态过滤值（useGroupList.statusFilter） */
  statusFilter: string
}>()

const emit = defineEmits<{
  /** 状态过滤变化（调用方回写后回第 1 页重载） */
  (e: 'statusFilterChange', value: string): void
  /** 翻页 */
  (e: 'pageChange', page: number): void
  /** 新建发布组（prefillStaffId 或 null） */
  (e: 'create', prefillStaffId: string | number | null): void
  /** 编辑组行 */
  (e: 'edit', row: PublicationGroupItem): void
  /** 打开恢复弹窗 */
  (e: 'recovery'): void
}>()

/** 配置人投影：无身份 '-'；有身份走权威人名（未知如实标注，旧 :1194-1197） */
function configuredByName(configuredBy: unknown): string {
  if (!configuredBy) return '-'
  return displayPersonName(configuredBy as { name?: unknown })
}

/** el-tag 合法 type 字面量（parseGroupStatus 仅产出 success/info 两种） */
function statusTagType(status: unknown, enabled: unknown): 'success' | 'info' {
  return parseGroupStatus(status as string | null | undefined, enabled).type as 'success' | 'info'
}

function onStatusFilterChange(value: string): void {
  emit('statusFilterChange', value)
}

function onPageChange(page: number): void {
  emit('pageChange', page)
}
</script>

<style scoped>
.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.status-filter {
  width: 140px;
}

.group-table {
  width: 100%;
}

.group-detail {
  padding: 2px 8px;
  font-size: var(--font-size-caption);
  color: var(--perf-muted-title);
}

.detail-line {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 24px;
  margin: 2px 0;
}

.detail-label {
  color: var(--perf-neutral-text);
}

.publisher-item {
  margin-right: 10px;
}

.publisher-invalid {
  color: var(--red);
  margin-left: 2px;
}

.muted {
  color: var(--perf-empty-icon);
}

.pagination-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.state-block {
  min-height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
