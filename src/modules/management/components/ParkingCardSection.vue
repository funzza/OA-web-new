<script setup lang="ts">
/**
 * 停车卡费用分区（T-0031，type=5）
 * 对照旧前端：src/views/management/Index.vue:657-721（表格）、:915-950（弹窗）、
 * :1710-1755（onParkingok）、:1905-1916（onParkingDelete）、:2197-2211（parking 列表）
 * 字段与旧 formData3（:1344-1377）一致：日期、付款单位、停车卡数量、单价、金额、
 * 是否移交财务；保存前 code = projectId、serialNumber 判定 insert/update，
 * 载荷为旧嵌套 { 字段: { value, state: true } } 线格式（AGENTS.md §6 原样保留）。
 * 任务卡 §6.2.6 另列的办卡人/车牌号/卡类型/工本费/充值金额/有效起止日期旧代码无对应字段，
 * 未臆造键名（已在 docs/checklists/management.md 第八节登记）。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { onMounted, toRef } from 'vue'
import {
  deleteParkingCardApi,
  insertParkingCardApi,
  selectParkingCardApi,
  updateParkingCardApi,
  type ManagementParkingCardItem
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { useLedgerSection } from '../composables/useLedgerSection'
import { formatCellText } from '../composables/useManagementPure'
import {
  createParkingCardForm,
  PARKING_CARD_COLUMNS,
  PARKING_CARD_DATE_KEYS,
  type ParkingCardForm
} from '../types'

const props = defineProps<{ projectId: string; isScan: boolean }>()

// 显式双泛型：行类型取接口契约、表单类型取模块表单（避免推断回落为行类型）
const { loading, list, dialogVisible, saving, form, openCreate, openEdit, save, remove, load } =
  useLedgerSection<ManagementParkingCardItem, ParkingCardForm>(
    {
      select: selectParkingCardApi,
      insert: insertParkingCardApi,
      update: updateParkingCardApi,
      remove: deleteParkingCardApi
    },
    {
      projectId: toRef(props, 'projectId'),
      createForm: createParkingCardForm,
      dateKeys: PARKING_CARD_DATE_KEYS
    }
  )

/** 空值展示 /（对齐旧模板习惯） */
function formatCell(_row: unknown, _column: unknown, cellValue: unknown): string {
  return formatCellText(cellValue)
}

onMounted(load)
</script>

<template>
  <div class="management-section">
    <div class="section-toolbar">
      <el-button v-if="!isScan" type="primary" @click="openCreate">新增</el-button>
    </div>

    <OaTable :list="list" :loading="loading" :show-pagination="false" row-key="serialNumber">
      <el-table-column
        v-for="col in PARKING_CARD_COLUMNS"
        :key="col.key"
        :prop="col.key"
        :label="col.label"
        :min-width="col.minWidth"
        :formatter="formatCell"
        show-overflow-tooltip
      />
      <el-table-column label="操作" width="140" align="center" fixed="right">
        <template #default="{ row }">
          <template v-if="!isScan">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
          <span v-else>-</span>
        </template>
      </el-table-column>
    </OaTable>

    <OaDialog
      v-model="dialogVisible"
      title="停车卡费用"
      width="560px"
      :confirm-loading="saving"
      @confirm="save"
    >
      <el-form label-width="130px">
        <el-form-item label="日期：">
          <el-date-picker
            v-model="form.Date"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择缴费日期"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="付款单位：">
          <el-input v-model="form.Payer" placeholder="请输入付款单位" maxlength="128" />
        </el-form-item>
        <el-form-item label="停车卡数量（张）：">
          <el-input
            v-model="form.NumberOfParkingCards"
            placeholder="请输入停车卡数量"
            maxlength="16"
          />
        </el-form-item>
        <el-form-item label="单价：">
          <el-input v-model="form.UnitPrice" placeholder="请输入单价" maxlength="32" />
        </el-form-item>
        <el-form-item label="金额：">
          <el-input v-model="form.AmountOfMoney" placeholder="请输入金额" maxlength="32" />
        </el-form-item>
        <el-form-item label="是否移交财务：">
          <el-input
            v-model="form.WhetherToTransferToFinance"
            placeholder="请输入是否移交财务"
            maxlength="64"
          />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.section-toolbar {
  margin-bottom: 12px;
}

.dialog-date {
  width: 220px;
}
</style>
