<template>
  <!-- 模板列表表格（旧 Templates.vue:144-280；D28 统一白卡、修正适用周期孤字与操作列基线） -->
  <div class="template-table-card">
    <el-table
      v-loading="loading"
      :data="items"
      border
      stripe
      class="oa-w-full template-table"
      empty-text="暂无模板数据"
    >
      <el-table-column prop="name" label="模板名称" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" @click="$emit('view', row)">{{ row.name }}</el-link>
        </template>
      </el-table-column>
      <el-table-column prop="status" label="状态" width="94" align="center">
        <template #default="{ row }">
          <el-tag :type="templateStatusTagType(row.status)" size="small">{{
            templateStatusLabel(row.status)
          }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="version" label="版本" min-width="156">
        <template #default="{ row }">
          <span>v{{ row.version }}</span>
          <span v-if="row.activeVersion" class="version-info"
            >(启用: v{{ row.activeVersion }})</span
          >
          <span v-if="row.currentDraftVersion" class="version-info">
            (草稿: v{{ row.currentDraftVersion }})
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="contentType" label="内容类型" width="100" align="center">
        <template #default="{ row }">{{ contentTypeLabel(row.contentType) }}</template>
      </el-table-column>
      <el-table-column prop="evaluationType" label="评价方式" width="100" align="center">
        <template #default="{ row }">{{ evaluationTypeLabel(row.evaluationType) }}</template>
      </el-table-column>
      <el-table-column prop="declaredKpiTotal" label="KPI满分" width="90" align="right">
        <template #default="{ row }">{{
          isPresentValue(row.declaredKpiTotal) ? row.declaredKpiTotal : '-'
        }}</template>
      </el-table-column>
      <el-table-column prop="effectiveFromPeriod" label="适用周期" min-width="144" align="center">
        <template #default="{ row }">
          <span
            v-if="row.effectiveFromPeriod && formatPeriodLabel(row.effectiveFromPeriod)"
            class="period-cell-text"
            >{{ formatPeriodLabel(row.effectiveFromPeriod) }}</span
          >
          <span v-else>-</span>
        </template>
      </el-table-column>
      <!-- 关联员工是推送决策的主要发现信息：全部名字来自同一列表响应
           （associatedStaffs）；缺字段降级为显式不可用态，无逐行请求 -->
      <el-table-column label="关联员工" min-width="180">
        <template #default="{ row }">
          <span v-if="association(row).unavailable" class="staff-cell-muted">关联员工不可用</span>
          <span v-else-if="association(row).empty" class="staff-cell-muted">暂无关联员工</span>
          <div v-else class="staff-cell">
            <el-tooltip
              v-for="staff in association(row).visible"
              :key="String(staff.staffId)"
              :content="formatAssociatedStaffDisplay(staff).tooltip"
              :disabled="!formatAssociatedStaffDisplay(staff).tooltip"
              placement="top"
            >
              <el-tag size="small" class="staff-tag">{{
                formatAssociatedStaffDisplay(staff).text
              }}</el-tag>
            </el-tooltip>
            <el-popover
              v-if="association(row).overflow.length"
              placement="top"
              width="240"
              trigger="click"
            >
              <div
                v-for="staff in association(row).all"
                :key="String(staff.staffId)"
                class="staff-popover-line"
              >
                <span :title="formatAssociatedStaffDisplay(staff).tooltip">
                  {{ formatAssociatedStaffDisplay(staff).text }}
                </span>
                <span v-if="staff.orgName">（{{ staff.orgName }}）</span>
              </div>
              <template #reference>
                <el-button link type="primary" size="small"
                  >+{{ association(row).overflow.length }}</el-button
                >
              </template>
            </el-popover>
          </div>
        </template>
      </el-table-column>
      <el-table-column prop="associatedCount" label="当前关联" width="96" align="center">
        <template #default="{ row }">
          <span v-if="isPresentValue(row.associatedCount)">{{ row.associatedCount }} 处</span>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="创建/更新" min-width="176">
        <template #default="{ row }">
          <div class="audit-cell">
            <div v-if="row.updatedBy || row.updatedAt">
              更新：
              <el-tooltip
                v-if="formatAuditPersonDisplay(row.updatedBy).tooltip"
                :content="formatAuditPersonDisplay(row.updatedBy).tooltip"
                placement="top"
              >
                <span class="audit-person-hint">{{
                  formatAuditPersonDisplay(row.updatedBy).text
                }}</span>
              </el-tooltip>
              <span v-else>{{ formatAuditPersonDisplay(row.updatedBy).text }}</span>
              <span v-if="row.updatedAt"> · {{ formatAuditTime(row.updatedAt) }}</span>
            </div>
            <div v-else-if="row.createdBy || row.createdAt">
              创建：
              <el-tooltip
                v-if="formatAuditPersonDisplay(row.createdBy).tooltip"
                :content="formatAuditPersonDisplay(row.createdBy).tooltip"
                placement="top"
              >
                <span class="audit-person-hint">{{
                  formatAuditPersonDisplay(row.createdBy).text
                }}</span>
              </el-tooltip>
              <span v-else>{{ formatAuditPersonDisplay(row.createdBy).text }}</span>
              <span v-if="row.createdAt"> · {{ formatAuditTime(row.createdAt) }}</span>
            </div>
            <div v-else>-</div>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="176" fixed="right" align="center">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button link type="primary" size="small" @click="$emit('view', row)">查看</el-button>
            <el-button
              v-if="canWriteSelectedPeriod"
              link
              type="primary"
              size="small"
              @click="$emit('copy', row)"
              >复制</el-button
            >
            <!-- DRAFT 行：编辑/启用/删除（旧 :241-248） -->
            <el-dropdown
              v-if="canWriteSelectedPeriod && row.status === 'DRAFT'"
              trigger="click"
              @command="(cmd) => $emit('command', cmd, row)"
            >
              <el-button link type="primary" size="small" class="more-action-btn">
                更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="enable">启用</el-dropdown-item>
                  <el-dropdown-item command="delete">删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
            <!-- ENABLED 行：启用新版本/编辑/停用/推送（旧 :256-264） -->
            <el-dropdown
              v-else-if="rowMoreVisible(row)"
              trigger="click"
              @command="(cmd) => $emit('command', cmd, row)"
            >
              <el-button link type="primary" size="small" class="more-action-btn">
                更多<el-icon class="el-icon--right"><ArrowDown /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item
                    v-if="rowNewVersionEnableVisible(row)"
                    command="enableNewVersion"
                  >
                    启用新版本
                  </el-dropdown-item>
                  <el-dropdown-item v-if="rowConfigWriteVisible(row)" command="edit"
                    >编辑</el-dropdown-item
                  >
                  <el-dropdown-item v-if="rowConfigWriteVisible(row)" command="disable"
                    >停用</el-dropdown-item
                  >
                  <el-dropdown-item command="push" divided>推送到本期</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <!-- 分页（旧 :270-280） -->
    <div v-if="pagination.total > 0" class="pagination-bar">
      <el-pagination
        class="pagination"
        :current-page="pagination.current"
        :page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50, 100]"
        layout="total, sizes, prev, pager, next, jumper"
        :total="pagination.total"
        @current-change="(page) => $emit('pageChange', page)"
        @size-change="(size) => $emit('sizeChange', size)"
      ></el-pagination>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 模板列表表格（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:144-280` 的表格与
 * 分页等价改写（只读参照 76d3468 基准）。列、格式化、行操作下拉与可见性谓词
 * （由页面注入）逐字对齐；关联员工三态与标签映射见 useTemplateList 的
 * staffAssociationView 与旧 :886-913。
 */
import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import { ArrowDown } from '@element-plus/icons-vue'
import type { TemplateListItem } from '@/api/performance-v2-settings'
import {
  contentTypeLabel,
  evaluationTypeLabel,
  formatAssociatedStaffDisplay,
  formatAuditPersonDisplay,
  formatAuditTime,
  formatPeriodLabel,
  staffAssociationView,
  templateStatusLabel,
  templateStatusTagType
} from '../../models/template-display'
import { isPresentValue } from '../../models/valueGuards'

const props = defineProps<{
  items: TemplateListItem[]
  loading: boolean
  pagination: { current: number; pageSize: number; total: number }
  canWrite: boolean
  canWriteSelectedPeriod: boolean
  rowMoreVisible: (row: unknown) => boolean
  rowConfigWriteVisible: (row: unknown) => boolean
  rowNewVersionEnableVisible: (row: unknown) => boolean
}>()

defineEmits<{
  (e: 'view', row: TemplateListItem): void
  (e: 'copy', row: TemplateListItem): void
  (e: 'command', command: string, row: TemplateListItem): void
  (e: 'pageChange', page: number): void
  (e: 'sizeChange', size: number): void
}>()

/** 行可见性谓词（props 面保持稳定引用） */
const rowMoreVisible: ComputedRef<(row: unknown) => boolean> = computed(() => props.rowMoreVisible)
const rowConfigWriteVisible: ComputedRef<(row: unknown) => boolean> = computed(
  () => props.rowConfigWriteVisible
)
const rowNewVersionEnableVisible: ComputedRef<(row: unknown) => boolean> = computed(
  () => props.rowNewVersionEnableVisible
)

/** 关联员工三态（旧 staffAssociationView） */
function association(row: TemplateListItem) {
  return staffAssociationView(row)
}
</script>

<style scoped lang="scss">
.template-table-card {
  padding: 18px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}
.template-table :deep(.el-table__header .cell) {
  white-space: nowrap;
}
.period-cell-text {
  white-space: nowrap;
}
.row-actions {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;

  :deep(.el-button + .el-button) {
    margin-left: 0;
  }

  :deep(.el-dropdown) {
    display: inline-flex;
    align-items: center;
  }
}
.more-action-btn {
  display: inline-flex;
  align-items: center;
}
.audit-person-hint {
  border-bottom: 1px dashed var(--line-strong);
  cursor: help;
}
.version-info {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
  margin-left: 4px;
}
.audit-cell {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}
.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.staff-cell {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.staff-tag {
  max-width: 140px;
  overflow: hidden;
  text-overflow: ellipsis;
}
.staff-cell-muted {
  color: var(--el-text-color-placeholder);
  font-size: var(--font-size-mini);
}
.staff-popover-line {
  font-size: var(--font-size-mini);
  color: var(--el-text-color-regular);
  line-height: 1.8;
}
</style>
