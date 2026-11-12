<script setup lang="ts">
/**
 * 证照返还统计视图（T-0036，/stat/licenceback · name statLicenceBack）
 * 对照旧③ views/stat/licenceBack/Index.vue（500 行，行号相对旧仓 src/views/stat/）：
 * - 「统计图表」页签按钮被注释、type 恒 0（旧③:12，g1·G-06）：仅迁明细列表；走势
 *   接口调用（旧③:412-420）、PieChart/RelaProc/汇总条（旧③:81-86,142-146）死代码不承接
 * - 导出按钮旧显隐 `isDownLoad && type==0`，type 恒 0 等效仅权限判断（rpt:licenceBack:export）
 * - 行点击整行跳 /flow/useLicenceApply/（旧③:461-473，isH 恒 '1'，g1·G-07）
 * - 分页响应取 res.data.pageInfo（核对表 2.4.3）
 * - 死插槽 backDate（fields 无该列，g1·G-08）不承接
 */
import { useRouter } from 'vue-router'
import { usePermission } from '@/core/permission'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import LicenceBackCateTreeSelect from '../components/LicenceBackCateTreeSelect.vue'
import { formatStatCellDate } from '../composables/useSealUseStat'
import { buildLicenceBackRowRoute, useLicenceBackStat } from '../composables/useLicenceBackStat'
import type { LicenceBackStatItem } from '@/api/stat'

const router = useRouter()
const { hasPermission } = usePermission()
/** 旧 isDownLoad = checkCurrActionAuthed('rpt:licenceBack:export')（旧③:247-249） */
const isDownLoad = hasPermission('rpt:licenceBack:export')

const stat = useLicenceBackStat()

/** 行点击（旧③:461-473 rowClicked） */
function onRowClick(row: unknown) {
  router.push(buildLicenceBackRowRoute(row as LicenceBackStatItem))
}

/* 旧 created()：先查明细，再加载时间段字典与证照类型树（旧③:307-317） */
void stat.getPageInfo()
void stat.loadDicts()
</script>

<template>
  <div class="stat-licence-back-view">
    <StatFilterCard>
      <template #actions>
        <!-- 旧③:16：isDownLoad && type==0，type 恒 0 等效仅权限判断（g1·G-06） -->
        <el-button
          v-if="isDownLoad"
          type="success"
          :loading="stat.exporting.value"
          @click="stat.onOutput()"
        >
          导出
        </el-button>
      </template>

      <el-form-item label="姓名：">
        <el-input
          v-model="stat.filter.ownerName"
          placeholder="请输入.."
          clearable
          class="licence-back-filter-input"
          @keyup.enter="stat.onSearch()"
        />
      </el-form-item>

      <el-form-item label="专业名词：">
        <el-input
          v-model="stat.filter.professionalName"
          placeholder="请输入.."
          clearable
          class="licence-back-filter-input"
          @keyup.enter="stat.onSearch()"
        />
      </el-form-item>

      <el-form-item label="证照类型：">
        <LicenceBackCateTreeSelect
          :options="stat.cateTreeOptions.value"
          :model-value="stat.filter.cateId"
          @update:model-value="stat.filter.cateId = $event"
          @node-select="stat.onCateSelect"
        />
      </el-form-item>

      <el-form-item label="时间段：">
        <el-select
          v-model="stat.range.dateMod.value"
          class="licence-back-filter-select"
          @change="stat.dateModChange()"
        >
          <el-option value="" label="请选择" />
          <!-- 旧③:44 按年份查询为数字字面量 365 -->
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
        <el-select v-model="stat.range.someYear.value" class="licence-back-filter-select">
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
            class="licence-back-filter-date"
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
            class="licence-back-filter-date"
            @change="stat.checkDateSide('endTime')"
          />
        </el-form-item>
      </template>

      <el-form-item>
        <el-button type="primary" @click="stat.onSearch()">查询</el-button>
        <el-button type="warning" @click="stat.reloadData()">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <!-- 明细表 12 列（旧③:191-204）；分页响应取 res.data.pageInfo -->
    <OaTable
      :list="stat.page.value.list"
      :total="stat.page.value.total"
      :loading="stat.loading.value"
      :page-no="stat.pageNo.value"
      :page-size="stat.pageSize.value"
      :page-sizes="[stat.pageSize.value]"
      row-key="seqId"
      @row-click="onRowClick"
      @pagination-change="stat.changePage"
    >
      <el-table-column prop="applyManName" label="申请人" min-width="90" show-overflow-tooltip />
      <el-table-column label="申请日期" min-width="105" align="center">
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.applyDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="姓名" min-width="90" show-overflow-tooltip />
      <el-table-column prop="cateName" label="证照类型" min-width="110" show-overflow-tooltip />
      <el-table-column
        prop="professionalName"
        label="专业名词"
        min-width="100"
        show-overflow-tooltip
      />
      <el-table-column prop="useDesc" label="用途" min-width="120" show-overflow-tooltip />
      <el-table-column label="用证时间" min-width="105" align="center">
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.useTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="预计还证时间" min-width="115" align="center">
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.backTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="dayFee" label="日费用（元）" min-width="105" align="right" />
      <el-table-column prop="useDay" label="天数（天）" min-width="90" align="right" />
      <el-table-column prop="totalFee" label="总费用（元）" min-width="110" align="right" />
      <el-table-column label="完成时间" min-width="105" align="center">
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.finishTime) }}</span>
        </template>
      </el-table-column>
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.licence-back-filter-input {
  width: 170px;
}

.licence-back-filter-select {
  width: 170px;
}

.licence-back-filter-date {
  width: 160px;
}
</style>
