<script setup lang="ts">
/**
 * 项目查询/维护列表表格与分页（T-0032 / T-0108 体验升级）
 * 对照旧 Index.vue:185-283：
 * - 接入 OaTable 底座（固定列柔影、表头防折行、error 异常降级与 @retry）；
 * - 中标价财务级千分位 + 固定 2 位小数 + 右对齐 oa-tnum（悬浮 tooltip 可看全精度）；
 * - 放宽项目名称与右末列最小宽根治硬裁切；分页保持标准箭头 layout 与 pageSize=10 契约（P1-5）。
 */
import { computed } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import type { ProjectListRow } from '@/api/project/coreTypes'
import { getProjectStateName, joinRegionName } from '../../composables/useProjectCorePure'
import { formatProjectMoney } from '../../composables/projectArchivePure'

const props = withDefaults(
  defineProps<{
    list?: ProjectListRow[]
    loading?: boolean
    error?: string | boolean
    maintain?: boolean
    canDelete?: boolean
    total?: number
    pageNo?: number
    pageSize?: number
  }>(),
  {
    list: () => [],
    loading: false,
    error: false,
    maintain: false,
    canDelete: true,
    total: 0,
    pageNo: 1,
    pageSize: 10
  }
)

const emit = defineEmits<{
  (e: 'view', projectId: number | string): void
  (e: 'delete', projectId: number | string): void
  (e: 'selection-change', rows: ProjectListRow[]): void
  (e: 'page-change', pageNo: number): void
  (e: 'retry'): void
}>()

const hasError = computed(() => Boolean(props.error) && !props.loading)

function formatDate(value: unknown): string {
  const text = value == null ? '' : String(value)
  return text.length >= 10 ? text.slice(0, 10) : text
}

function handleSelectionChange(rows: unknown[]): void {
  emit('selection-change', rows as ProjectListRow[])
}
</script>

<template>
  <div class="project-list-table">
    <OaTable
      :list="props.list"
      :loading="props.loading"
      :error="props.error"
      error-title="项目列表加载失败"
      :show-pagination="false"
      empty-text="没有数据"
      row-key="projectId"
      stripe
      border
      @selection-change="handleSelectionChange"
      @retry="emit('retry')"
    >
      <el-table-column v-if="props.maintain" type="selection" width="48" align="center" />
      <el-table-column label="项目名称" min-width="240" show-overflow-tooltip>
        <template #default="{ row }">
          <el-button
            type="primary"
            link
            class="project-name-link"
            @click="emit('view', row.projectId)"
          >
            {{ row.projectName }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column label="项目归属地" min-width="126" show-overflow-tooltip>
        <template #default="{ row }">{{ joinRegionName(row.provinceName, row.cityName) }}</template>
      </el-table-column>
      <el-table-column prop="contractor" label="承包责任人" min-width="110" show-overflow-tooltip />
      <el-table-column prop="bidDate" label="中标日期" width="112" align="center">
        <template #default="{ row }">
          <span class="oa-tnum">{{ formatDate(row.bidDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="bidPrice" label="中标价(万元)" min-width="140" align="right">
        <template #default="{ row }">
          <template v-if="!formatProjectMoney(row.bidPrice).isEmpty">
            <el-tooltip
              :content="`全精度：${formatProjectMoney(row.bidPrice).full} 万元`"
              placement="top"
            >
              <span class="bid-price-cell oa-tnum">{{
                formatProjectMoney(row.bidPrice).display
              }}</span>
            </el-tooltip>
          </template>
          <span v-else class="money-empty">—</span>
        </template>
      </el-table-column>
      <el-table-column prop="period" label="合同工期" min-width="100" show-overflow-tooltip />
      <el-table-column
        prop="qualityRequireName"
        label="质量要求"
        min-width="96"
        show-overflow-tooltip
      />
      <el-table-column
        prop="projectCateName"
        label="项目性质/技术等级"
        min-width="156"
        show-overflow-tooltip
      />
      <el-table-column prop="manager" label="投标项目经理" min-width="116" show-overflow-tooltip />
      <el-table-column prop="engineer" label="投标项目总工" min-width="116" show-overflow-tooltip />
      <el-table-column label="工程状态" width="94" align="center">
        <template #default="{ row }">{{ getProjectStateName(row.projectState) }}</template>
      </el-table-column>
      <el-table-column label="开工日期" width="112" align="center">
        <template #default="{ row }">
          <span class="oa-tnum">{{ formatDate(row.openDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="竣工日期" width="112" align="center">
        <template #default="{ row }">
          <span class="oa-tnum">{{ formatDate(row.finishDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="registrantName" label="登记人" min-width="92" show-overflow-tooltip />
      <el-table-column label="登记日期" min-width="116" align="center">
        <template #default="{ row }">
          <span class="oa-tnum">{{ formatDate(row.regDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column v-if="props.maintain" label="操作" width="148" fixed="right" align="center">
        <template #default="{ row }">
          <el-button type="primary" link size="small" @click="emit('view', row.projectId)">
            修改
          </el-button>
          <el-button
            v-if="props.canDelete"
            type="danger"
            link
            size="small"
            @click="emit('delete', row.projectId)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </OaTable>
    <div v-if="!hasError" class="project-pagination">
      <el-pagination
        :current-page="props.pageNo"
        :page-size="props.pageSize"
        :total="props.total"
        layout="total, prev, pager, next, jumper"
        @current-change="(page: number) => emit('page-change', page)"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.project-list-table {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.project-name-link {
  max-width: 100%;
  justify-content: flex-start;

  :deep(> span) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.bid-price-cell {
  font-weight: 500;
  color: var(--text);
}

.money-empty {
  color: var(--muted);
}

.project-pagination {
  display: flex;
  justify-content: flex-end;
  padding: 10px 16px;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background-color: var(--card);
}
</style>
