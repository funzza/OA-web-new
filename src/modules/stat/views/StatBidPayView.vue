<script setup lang="ts">
/**
 * 工程款支付统计（/stat/bidpay，T-0036 投标资金组）
 * 对照旧 src/views/stat/bidPay/Index.vue:1-301（只读）；契约见 docs/checklists/stat.md §4.6
 * - 本页无图表页签（旧页签切换整体被注释，type 恒 0）、无 RelaProc 弹窗、无图表接口，
 *   仅明细分页 + 导出；导出按钮实质只看权限（旧 v-if='isDownLoad && type==0'）
 * - 明细 POST /rpt/bidPay/page（param 无 statType，五页中唯一）
 * - 导出 exportBidPayApi（LI-118② Blob 鉴权下载；旧 Date.toString() URL 形态不承接，
 *   g3·bidPay 相关导出问题随 LI-118② 一并收敛，日期对齐明细 yyyy-MM-dd 形态）
 * - 项目名称列无链接（旧页即纯文本）；死数据/死映射不承接（g3·bidPay-3/4）
 */
import { computed } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import { usePermission } from '@/core/permission'
import { formatStatDate, DATE_MOD_BY_YEAR } from '../composables/useStatDateRange'
import { useBidPayStatView } from '../composables/useBidPayStatView'

const { hasPermission } = usePermission()

const {
  range,
  state,
  loading,
  exporting,
  list,
  total,
  dateTypeList,
  search,
  reset,
  changePage,
  exportData
} = useBidPayStatView()

const { dateMod, someYear, startTime, endTime, someYearList, dateModChange, checkInverted } = range

const isByYear = computed(() => Number(dateMod.value) === DATE_MOD_BY_YEAR)

/** 导出按钮显隐（旧 :16 v-if='isDownLoad && type==0'；type 恒 0 → 实质只看权限） */
const showExport = computed(() => hasPermission('rpt:bidPay:export'))

function formatRowDate(value: unknown): string {
  return formatStatDate(value as string | Date | null | undefined) ?? ''
}
</script>

<template>
  <div class="stat-bid-pay-view">
    <StatFilterCard>
      <template #actions>
        <el-button v-if="showExport" type="success" :loading="exporting" @click="exportData">
          导出
        </el-button>
      </template>
      <el-form-item label="申请人：">
        <el-input
          v-model="state.applyManName"
          placeholder="请输入.."
          class="query-input"
          @keyup.enter="search"
        />
      </el-form-item>
      <el-form-item label="时间段：">
        <el-select v-model="dateMod" class="query-select" @change="dateModChange">
          <el-option label="请选择" value="" />
          <el-option label="按年份查询" :value="DATE_MOD_BY_YEAR" />
          <el-option
            v-for="item in dateTypeList"
            :key="item.valueId ?? item.keyValue"
            :label="item.valueName"
            :value="item.keyValue ?? ''"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="isByYear" label="统计年份：">
        <el-select v-model="someYear" class="query-select">
          <el-option v-for="year in someYearList" :key="year" :label="year" :value="year" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="!dateMod" label="申请时间：">
        <el-date-picker
          v-model="startTime"
          type="date"
          clearable
          placeholder="请选择开始时间"
          class="query-date"
          @change="checkInverted('startTime')"
        />
      </el-form-item>
      <el-form-item v-if="!dateMod" label="至：">
        <el-date-picker
          v-model="endTime"
          type="date"
          clearable
          placeholder="请选择结束时间"
          class="query-date"
          @change="checkInverted('endTime')"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="search">查询</el-button>
        <el-button type="warning" @click="reset">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细列表（旧 fields :116-127；无页签切换、无图表） -->
    <OaTable
      :list="list"
      :total="total"
      :loading="loading"
      :page-no="state.pageNo"
      :page-size="state.pageSize"
      row-key="projectCode"
      @pagination-change="changePage"
    >
      <el-table-column prop="applyManName" label="申请人" min-width="90" show-overflow-tooltip />
      <el-table-column prop="projectName" label="项目名称" min-width="180" show-overflow-tooltip />
      <el-table-column prop="projectCode" label="项目编号" min-width="140" show-overflow-tooltip />
      <el-table-column
        prop="oldPrice"
        label="原合同价格（万元）"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column
        prop="newPrice"
        label="现变更后总价（万元）"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="nature" label="本期来款性质" min-width="110" show-overflow-tooltip />
      <el-table-column
        prop="currRec"
        label="本期到款金额（万元）"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column
        prop="currPay"
        label="本期支付金额（万元）"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column label="申请日期" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          <span>{{ formatRowDate(row.applyDate) }}</span>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.query-input {
  width: 180px;
}

.query-select {
  width: 160px;
}

.query-date {
  width: 160px;
}
</style>
