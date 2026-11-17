<template>
  <div class="licence-records-wrap">
    <!-- 屏幕端：证照计费明细表（13 列，顺序与标签对齐旧 fields :278-292） -->
    <el-table
      v-if="records && records.length > 0"
      :data="records"
      stripe
      border
      size="small"
      class="records-table no-print"
    >
      <el-table-column prop="upCateName" label="证书类别" min-width="110" show-overflow-tooltip />
      <el-table-column prop="cateName" label="证书名称" min-width="120" show-overflow-tooltip />
      <el-table-column prop="catePrice" label="标准金额（年）" width="120" align="right" />
      <el-table-column label="计费周期" width="100" align="center">
        <template #default="{ row }">
          {{ payModeName(row.payMode) }}
        </template>
      </el-table-column>
      <el-table-column label="是否为公司标准" width="130" align="center">
        <template #default="{ row }">
          {{ yesNoText(row.isCompany) }}
        </template>
      </el-table-column>
      <!-- 公司标准：仅展示字段（提交时剔除），旧模板按是否为公司标准着红/灰色 -->
      <el-table-column label="公司标准" width="100" align="center">
        <template #default="{ row }">
          <span :class="percentClass(row.isCompany)">{{ row.companyStandardPercent }}</span>
        </template>
      </el-table-column>
      <el-table-column label="是否增项" width="100" align="center">
        <template #default="{ row }">
          {{ yesNoText(row.addItems) }}
        </template>
      </el-table-column>
      <!-- 增项标准：仅展示字段（提交时剔除），旧模板按是否增项着红/灰色 -->
      <el-table-column label="增项标准" width="100" align="center">
        <template #default="{ row }">
          <span :class="percentClass(row.addItems)">{{ row.addItemsStandardPercent }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="amount" label="参考金额" width="110" align="right" />
      <el-table-column prop="realAmount" label="实际金额" width="110" align="right" />
      <el-table-column prop="payRemark" label="计费说明" min-width="130" show-overflow-tooltip />
      <!-- 计费起始时间：编辑态可选日期，只读态纯展示 -->
      <el-table-column label="计费起始时间" width="160">
        <template #default="{ row }">
          <el-date-picker
            v-if="isFormEdit"
            v-model="row.dateStart"
            type="date"
            value-format="YYYY-MM-DD"
            :clearable="!autoFill"
            placeholder=""
            class="full-width"
          />
          <span v-else>{{ row.dateStart || '-' }}</span>
        </template>
      </el-table-column>
      <!-- 计费结束时间：由计费周期 + 起始时间推导，只读展示 -->
      <el-table-column label="计费结束时间" width="130" align="center">
        <template #default="{ $index }">
          {{ records[$index] ? dateEndTextOf(records[$index]) || '-' : '-' }}
        </template>
      </el-table-column>
    </el-table>

    <div v-else class="empty-tip">暂无证照计费明细</div>

    <!-- 打印专用区块：明细卡片展示（只读态同样输出两个百分比列） -->
    <div class="print-area print-detail-wrap">
      <div class="print-detail-title">证照费用明细</div>
      <div v-for="(item, idx) in records" :key="idx" class="print-detail-row">
        <span>行{{ idx + 1 }}: {{ item.upCateName }} / {{ item.cateName }}</span>
        <span>标准金额（年）: {{ item.catePrice || '-' }}</span>
        <span>计费周期: {{ payModeName(item.payMode) }}</span>
        <span>是否为公司标准: {{ yesNoText(item.isCompany) }}</span>
        <span>公司标准: {{ item.companyStandardPercent }}</span>
        <span>是否增项: {{ yesNoText(item.addItems) }}</span>
        <span>增项标准: {{ item.addItemsStandardPercent }}</span>
        <span>参考金额: {{ item.amount || '-' }}</span>
        <span>实际金额: {{ item.realAmount || '-' }}</span>
        <span>计费说明: {{ item.payRemark || '-' }}</span>
        <span>计费起始时间: {{ item.dateStart || '-' }}</span>
        <span>计费结束时间: {{ dateEndTextOf(item) || '-' }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 建造师证照费用审批 · 证照计费明细表（T-0052 分片 D）
 * 对照旧前端：ConstructorLicenceExpense.vue:105-153（b-table + 各 slot 模板）
 *  - 13 列定义对齐旧 fields :278-292（顺序与标签不可改）
 *  - 计费周期 / 是否为公司标准 / 是否增项 的展示映射对齐旧 slot :117-142
 *  - 计费结束时间由 composable 的 getDateEndDisplay 推导（旧 getDateEnd :496-528）
 *  - 编辑态仅计费起始时间可改（旧模板同样只有该列挂日期控件），其余列只读
 */

import { LICENCE_PAY_MODE } from '@/api/flow/fin-expense'
import type { ConstructorLicenceRecordItem } from '../../types'

const props = withDefaults(
  defineProps<{
    /** 证照计费明细行 */
    records: ConstructorLicenceRecordItem[]
    /** 是否编辑态（控制计费起始时间是否可选） */
    isFormEdit: boolean
    /** 是否自动带出态（自动带出的行不允许清空日期） */
    autoFill?: boolean
    /** 计费结束时间展示值推导函数（由 composable 提供） */
    dateEndText: (item: ConstructorLicenceRecordItem) => string
  }>(),
  {
    autoFill: false
  }
)

/** el-table 插槽行类型为 DefaultRow，此处收敛为明细行类型后再调用推导函数 */
function dateEndTextOf(row: ConstructorLicenceRecordItem): string {
  return props.dateEndText(row)
}

/** 计费周期展示名（旧模板 :117-122） */
function payModeName(value: number | string): string {
  switch (Number(value)) {
    case LICENCE_PAY_MODE.MONTH:
      return '月'
    case LICENCE_PAY_MODE.YEAR:
      return '年'
    case LICENCE_PAY_MODE.THREE_YEAR:
      return '三年'
    case LICENCE_PAY_MODE.FIVE_YEAR:
      return '五年'
    default:
      return ''
  }
}

/** 是否为公司标准 / 是否增项：0 是 / 1 否（旧模板 :124-127、:134-137） */
function yesNoText(value: number | string): string {
  return Number(value) === 0 ? '是' : '否'
}

/** 百分比列配色：命中项红色、未命中项灰色（旧模板 :129-142 的 style 内联色改设计令牌） */
function percentClass(value: number | string): string {
  return Number(value) === 0 ? 'percent-active' : 'percent-muted'
}
</script>

<style scoped lang="scss">
.licence-records-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.records-table {
  width: 100%;
}

.full-width {
  width: 100%;
}

.empty-tip {
  padding: 16px;
  text-align: center;
  font-size: var(--font-size-small);
  color: var(--muted);
  border: 1px dashed var(--line);
  border-radius: var(--radius-card);
}

.percent-active {
  color: var(--red);
  font-weight: bold;
}

.percent-muted {
  color: var(--muted);
}

.print-area {
  display: none;
}

.print-detail-title {
  font-size: var(--font-size-base);
  font-weight: bold;
  color: var(--text);
  margin-bottom: 6px;
}

.print-detail-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: var(--font-size-mini);
  color: var(--text);
  padding: 4px 0;
  border-bottom: 1px dashed var(--line);
}

@media print {
  .records-table,
  .no-print {
    display: none !important;
  }

  .print-area {
    display: block !important;
  }
}
</style>
