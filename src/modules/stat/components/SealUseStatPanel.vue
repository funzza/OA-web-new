<script setup lang="ts">
/**
 * 公章/项目章使用统计共用面板（T-0036 印章证照组）
 *
 * 旧① views/stat/projectSealUse/Index.vue 与旧② views/stat/sealUse/Index.vue 逐行同构
 * （diff 实测仅 wfCode 与空行差异），本面板承接全部页面结构，两视图仅传 wfCode：
 * - 顶部「明细列表 / 统计图表」切换 + 导出按钮（旧①②:10-18；导出仅权限判断
 *   `v-if='isDownLoad'`，与 type 无关，权限码两页同为 rpt:sealUse:export，旧①②:217-219）
 * - 高级筛选：公章名称（用户字典 sealDesc）/ 部门名称 / 是否关联项目 / 时间段四件套
 *   （旧①:20-79）
 * - 明细表 8 列 + 分页（旧①:82-118；死插槽 sealNames 不承接，g1·G-01）
 * - 图表页签三图（旧①:120-138），经 OaChart + 令牌色盘渲染（LI-118④）
 * 状态与请求链路全部在 useSealUseStat（只读复用骨架 useStatDateRange）。
 */
import { usePermission } from '@/core/permission'
import OaChart from '@/components/charts/OaChart.vue'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from './StatFilterCard.vue'
import {
  formatStatCellDate,
  useSealUseStat,
  type SealUseWfCode
} from '../composables/useSealUseStat'
import type { SealUseStatItem } from '@/api/stat'

const props = defineProps<{
  /** 流程编码：项目章页 'projectSealUse' / 公章页 'sealUse'（旧①②:163） */
  wfCode: SealUseWfCode
}>()

const { hasPermission } = usePermission()
/** 旧 isDownLoad = checkCurrActionAuthed('rpt:sealUse:export')（大小写不敏感精确匹配） */
const isDownLoad = hasPermission('rpt:sealUse:export')

const stat = useSealUseStat(props.wfCode)

/** 是否关联项目列（旧①:89-91：==1 ? '是' : '否'） */
function isProjectText(row: SealUseStatItem): string {
  return Number(row.isProject) === 1 ? '是' : '否'
}

/** 项目名称列（旧①:92-94：未关联项目显示「——」） */
function projectNameText(row: SealUseStatItem): string {
  return Number(row.isProject) === 1 ? (row.projectName ?? '') : '——'
}

/* 旧 created()：先整链查询，再并行加载两份字典（旧①:263-275） */
void stat.getPageInfo()
void stat.loadDicts()
</script>

<template>
  <div class="seal-use-stat-panel">
    <StatFilterCard>
      <template #actions>
        <!-- 旧①②:10-13 明细/图表切换（仅本地切换，不发请求） -->
        <el-radio-group :model-value="stat.type.value" @update:model-value="stat.handleType">
          <el-radio-button :value="0">明细列表</el-radio-button>
          <el-radio-button :value="1">统计图表</el-radio-button>
        </el-radio-group>
        <!-- 旧①②:16 导出按钮仅权限判断（与 type 无关） -->
        <el-button
          v-if="isDownLoad"
          type="success"
          :loading="stat.exporting.value"
          @click="stat.onOutput()"
        >
          导出
        </el-button>
      </template>

      <el-form-item label="公章名称：">
        <el-select v-model="stat.filter.sealDesc" class="seal-use-filter-select">
          <el-option value="" label="请选择" />
          <el-option
            v-for="item in stat.sealDescList.value"
            :key="String(item.keyValue)"
            :value="item.keyValue ?? ''"
            :label="item.valueName"
          />
        </el-select>
      </el-form-item>

      <el-form-item label="部门名称：">
        <el-input
          v-model="stat.filter.orgName"
          placeholder="请输入.."
          clearable
          class="seal-use-filter-input"
          @keyup.enter="stat.onSearch()"
        />
      </el-form-item>

      <el-form-item label="是否关联项目：">
        <el-select v-model="stat.filter.isProject" class="seal-use-filter-select">
          <el-option value="" label="请选择" />
          <el-option value="1" label="是" />
          <el-option value="0" label="否" />
        </el-select>
      </el-form-item>

      <el-form-item label="时间段：">
        <el-select
          v-model="stat.range.dateMod.value"
          class="seal-use-filter-select"
          @change="stat.range.dateModChange()"
        >
          <el-option value="" label="请选择" />
          <!-- 旧 :49 按年份查询为数字字面量 365 -->
          <el-option :value="365" label="按年份查询" />
          <el-option
            v-for="item in stat.dateTypeList.value"
            :key="String(item.keyValue)"
            :value="item.keyValue ?? ''"
            :label="item.valueName"
          />
        </el-select>
      </el-form-item>

      <el-form-item v-if="stat.isByYear.value" label="统计年份：">
        <el-select v-model="stat.range.someYear.value" class="seal-use-filter-select">
          <el-option
            v-for="item in stat.range.someYearList"
            :key="item"
            :value="item"
            :label="item"
          />
        </el-select>
      </el-form-item>

      <template v-if="!stat.range.dateMod.value">
        <el-form-item label="申请时间：">
          <el-date-picker
            v-model="stat.range.startTime.value"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="请选择开始时间"
            class="seal-use-filter-date"
            @change="stat.checkDateSide('startTime')"
          />
        </el-form-item>
        <el-form-item label="至：">
          <el-date-picker
            v-model="stat.range.endTime.value"
            type="date"
            value-format="YYYY-MM-DD"
            clearable
            placeholder="请选择结束时间"
            class="seal-use-filter-date"
            @change="stat.checkDateSide('endTime')"
          />
        </el-form-item>
      </template>

      <el-form-item>
        <el-button type="primary" @click="stat.onSearch()">查询</el-button>
        <el-button type="warning" @click="stat.reloadData()">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细列表（旧①:82-118） -->
    <OaTable
      v-if="stat.type.value === 0"
      :list="stat.page.value.list"
      :total="stat.page.value.total"
      :loading="stat.loading.value"
      :page-no="stat.pageNo.value"
      :page-size="stat.pageSize.value"
      :page-sizes="[stat.pageSize.value]"
      row-key="seqId"
      @pagination-change="stat.changePage"
    >
      <el-table-column prop="applyManName" label="申请人" min-width="90" show-overflow-tooltip />
      <el-table-column prop="orgName" label="公章申请部门" min-width="120" show-overflow-tooltip />
      <el-table-column prop="sealName" label="公章名称" min-width="120" show-overflow-tooltip />
      <el-table-column
        prop="practiceSeal"
        label="执业印鉴名称"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column label="是否关联项目" min-width="100" align="center">
        <template #default="{ row }">
          <span>{{ isProjectText(row) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="项目名称" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ projectNameText(row) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="useDesc" label="用途说明" min-width="140" show-overflow-tooltip />
      <el-table-column label="申请日期" min-width="110" align="center">
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.applyDate) }}</span>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 统计图表（旧①:120-138：走势柱图 + 部门/公章两张饼图） -->
    <template v-else>
      <el-row :gutter="16" class="seal-use-charts">
        <el-col :span="24">
          <el-card header="用章申请走势图" :body-style="{ padding: '16px' }">
            <OaChart
              :option="stat.trendOption.value"
              :empty="stat.trendEmpty.value"
              height="320px"
            />
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card header="部门用章占比图(次)" :body-style="{ padding: '16px' }">
            <OaChart
              :option="stat.orgPieOption.value"
              :empty="stat.orgEmpty.value"
              height="300px"
            />
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card header="公章占比图(次)" :body-style="{ padding: '16px' }">
            <OaChart
              :option="stat.sealPieOption.value"
              :empty="stat.sealEmpty.value"
              height="300px"
            />
          </el-card>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<style scoped lang="scss">
.seal-use-filter-select {
  width: 170px;
}

.seal-use-filter-input {
  width: 170px;
}

.seal-use-filter-date {
  width: 160px;
}

.seal-use-charts {
  :deep(.el-col) {
    margin-bottom: 16px;
  }
}
</style>
