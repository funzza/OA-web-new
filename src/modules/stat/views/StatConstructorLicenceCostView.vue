<script setup lang="ts">
/**
 * 建造师证照费用统计视图（T-0036，/stat/ConstructorLicenceCost · name ConstructorLicenceCost，
 * 含小写别名 /stat/constructorLicenceCost，见模块 routes.ts）
 * 对照旧前端：src/views/stat/constructorLicenceCost/index.vue:1-406（组件 name 'index'）：
 * - 筛选（旧③:8-103）：证照名称/姓名/部门名称 input + 计费周期 + 是否为公司标准 +
 *   是否增项 + 是否已过计费时效 + 时间段四件套（旧未注册 datepicker 换 el-date-picker，
 *   LI-118①/g4·G-03）；查询不回第 1 页（旧③:377-379）
 * - 汇总卡（旧③:110-128）：人数/证照数量/证照种类/累计审批费用 + 右侧「导出费用明细」
 *   （恒显示，无权限码，g4·G-07；LI-118② Blob 鉴权下载）
 * - 明细表 18 列（旧③:252-271）+ 分页（旧跳页调用未定义方法失效，按 D17 由分页器承接）
 * - 本页无图表（核对表 5.4.4）；状态与请求在 useConstructorLicenceCost
 */
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import StatSummaryBar from '../components/StatSummaryBar.vue'
import { createProcCostRowKey } from '../composables/processRollbackReportShared'
import {
  COST_PAY_MODE_OPTIONS,
  COST_YES_NO_OPTIONS,
  costPayModeText,
  costStandardText,
  costStandardTone,
  costYesNoText,
  formatCostDate,
  useConstructorLicenceCost
} from '../composables/useConstructorLicenceCost'

/** 行唯一键（旧 b-table 无 key；同一 idCard 可有多本证照，无可靠唯一字段） */
const rowKey = createProcCostRowKey()

const {
  loading,
  exporting,
  pageNo,
  pageSize,
  filter,
  range,
  startTimeModel,
  endTimeModel,
  dateTypeList,
  summaryItems,
  costList,
  total,
  isByYear,
  onSearch,
  reloadData,
  changePage,
  outputAccount
} = useConstructorLicenceCost()
</script>

<template>
  <div class="stat-constructor-licence-cost-view">
    <StatFilterCard>
      <div class="cost-filter-items">
        <el-form-item label="证照名称">
          <el-input
            v-model="filter.cateName"
            placeholder="请输入.."
            clearable
            class="cost-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input
            v-model="filter.ownerName"
            placeholder="请输入.."
            clearable
            class="cost-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="部门名称">
          <el-input
            v-model="filter.orgName"
            placeholder="请输入.."
            clearable
            class="cost-filter-input"
            @keyup.enter="onSearch"
          />
        </el-form-item>
        <el-form-item label="计费周期">
          <el-select v-model="filter.payMode" placeholder="请选择" class="cost-filter-select">
            <el-option
              v-for="item in COST_PAY_MODE_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="是否为公司标准">
          <el-select v-model="filter.isCompany" placeholder="请选择" class="cost-filter-select">
            <el-option
              v-for="item in COST_YES_NO_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="是否增项">
          <el-select v-model="filter.addItems" placeholder="请选择" class="cost-filter-select">
            <el-option
              v-for="item in COST_YES_NO_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="是否已过计费时效">
          <el-select v-model="filter.payOut" placeholder="请选择" class="cost-filter-select">
            <el-option
              v-for="item in COST_YES_NO_OPTIONS"
              :key="item.value"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="时间段">
          <el-select
            v-model="range.dateMod.value"
            placeholder="请选择"
            class="cost-filter-select"
            @change="range.dateModChange()"
          >
            <el-option label="请选择" value="" />
            <!-- 旧③:76 按年份查询为数字字面量 365 -->
            <el-option label="按年份查询" :value="365" />
            <el-option
              v-for="item in dateTypeList"
              :key="String(item.keyValue)"
              :label="item.valueName"
              :value="item.keyValue ?? ''"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="isByYear" label="统计年份">
          <el-select v-model="range.someYear.value" placeholder="请选择" class="cost-filter-select">
            <el-option v-for="year in range.someYearList" :key="year" :label="year" :value="year" />
          </el-select>
        </el-form-item>
        <template v-if="!range.dateMod.value">
          <el-form-item label="审批时间">
            <el-date-picker
              v-model="startTimeModel"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择开始时间"
              class="cost-filter-date"
            />
          </el-form-item>
          <el-form-item label="至">
            <el-date-picker
              v-model="endTimeModel"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择结束时间"
              class="cost-filter-date"
            />
          </el-form-item>
        </template>
        <el-form-item>
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button type="warning" @click="reloadData">重置</el-button>
        </el-form-item>
      </div>
    </StatFilterCard>

    <!-- 汇总卡（旧③:110-128）：4 个统计位 + 右侧导出按钮 -->
    <el-card shadow="never" class="cost-summary-card">
      <div class="cost-summary-bar">
        <StatSummaryBar :items="summaryItems" />
        <el-button
          type="success"
          :loading="exporting"
          class="cost-summary-export"
          @click="outputAccount"
        >
          导出费用明细
        </el-button>
      </div>
    </el-card>

    <!-- 明细表（旧③:130-159,252-271；旧 striped 默认 true，旧③:220-223） -->
    <OaTable
      :list="costList"
      :total="total"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      :page-sizes="[pageSize]"
      :row-key="rowKey"
      stripe
      empty-text="没有数据"
      @pagination-change="changePage"
    >
      <el-table-column
        prop="upCateName"
        label="所属类别名称"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="cateName" label="类别名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="ownerName" label="姓名" min-width="90" show-overflow-tooltip />
      <el-table-column prop="idCard" label="身份证号" min-width="170" show-overflow-tooltip />
      <el-table-column
        prop="constructorOrg"
        label="所属部门"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column
        prop="catePrice"
        label="标准金额（年）"
        min-width="120"
        show-overflow-tooltip
      />
      <el-table-column label="计费周期" min-width="90" align="center">
        <template #default="{ row }">
          <span>{{ costPayModeText(row.payMode) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="是否为公司标准" min-width="120" align="center">
        <template #default="{ row }">
          <span>{{ costYesNoText(row.isCompany) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="公司标准" min-width="100" align="center">
        <template #default="{ row }">
          <span :class="`cost-standard-${costStandardTone(row.isCompany)}`">
            {{ costStandardText(row.isCompany, row.companyStandard) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="是否增项" min-width="90" align="center">
        <template #default="{ row }">
          <span>{{ costYesNoText(row.addItems) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="增项标准" min-width="100" align="center">
        <template #default="{ row }">
          <span :class="`cost-standard-${costStandardTone(row.addItems)}`">
            {{ costStandardText(row.addItems, row.addItemsStandard) }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="amount" label="参考金额" min-width="100" show-overflow-tooltip />
      <el-table-column prop="realAmount" label="实际金额" min-width="100" show-overflow-tooltip />
      <el-table-column prop="payRemark" label="计费说明" min-width="140" show-overflow-tooltip />
      <el-table-column label="计费起始时间" min-width="110" align="center">
        <template #default="{ row }">
          <span>{{ formatCostDate(row.dateStart) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="计费结束时间" min-width="110" align="center">
        <template #default="{ row }">
          <span>{{ formatCostDate(row.dateEnd) }}</span>
        </template>
      </el-table-column>
      <el-table-column
        prop="applyManName"
        label="流程发起人"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column prop="finishTime" label="审批时间" min-width="150" show-overflow-tooltip />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.stat-constructor-licence-cost-view {
  display: block;
}

/* 筛选项行内自动换行（骨架 StatFilterCard 的 el-form 未设 inline，此处自带弹性容器） */
.cost-filter-items {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
}

.cost-filter-input,
.cost-filter-select {
  width: 170px;
}

.cost-filter-date {
  width: 160px;
}

.cost-summary-card {
  margin-bottom: 16px;
  border-radius: var(--radius-card);
}

.cost-summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.cost-summary-export {
  margin-left: auto;
}

/* 旧③:144-157 style="color: red"/"color: gray" → 设计令牌 */
.cost-standard-danger {
  color: var(--red);
}

.cost-standard-muted {
  color: var(--muted);
}
</style>
