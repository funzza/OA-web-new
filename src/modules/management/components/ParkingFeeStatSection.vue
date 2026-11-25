<script setup lang="ts">
/**
 * 停车费统计分区（T-0031，type=4）
 * 对照旧前端：src/views/management/Index.vue:560-656（表格）、:851-913（弹窗）、
 * :1847-1892（onParkingFeesOk）、:1893-1904（onParkingFeesDelete）、
 * :2212-2226（parkingfees 列表）
 * 字段与旧 formData2（:1281-1342）一致：单位名称、车辆录入时间、车主/联系电话、
 * 机动车/非机动车月租费、停放时间（暂定）/停放时间、总月数、应缴金额、应缴合计、
 * 缴费日期、已缴金额、备注；保存前 code = projectId、serialNumber 判定 insert/update，
 * 载荷为旧嵌套 { 字段: { value, state: true } } 线格式（AGENTS.md §6 原样保留）。
 * 联动（任务卡 §3，旧代码无计算逻辑）：
 * 总月数 = 停放起止月数；应缴金额 =（机动车 + 非机动车月租费）× 总月数；应缴合计 = 应缴金额。
 * 任务卡 §6.2.5 另列的临停收入/月卡收入/线上现金明细/登记人旧代码无对应字段，
 * 未臆造键名（已在 docs/checklists/management.md 第八节登记）。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { onMounted, toRef, watch } from 'vue'
import {
  deleteParkingFeeStatApi,
  insertParkingFeeStatApi,
  selectParkingFeeStatApi,
  updateParkingFeeStatApi,
  type ManagementParkingFeeStatItem
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { useLedgerSection } from '../composables/useLedgerSection'
import { calcParkingFeeAmounts, formatCellText } from '../composables/useManagementPure'
import {
  createParkingFeeStatForm,
  PARKING_FEE_STAT_COLUMNS,
  PARKING_FEE_STAT_DATE_KEYS,
  type ParkingFeeStatForm
} from '../types'

const props = defineProps<{ projectId: string; isScan: boolean }>()

// 显式双泛型：行类型取接口契约、表单类型取模块表单（避免推断回落为行类型）
const {
  loading,
  list,
  dialogVisible,
  saving,
  form,
  hydrating,
  openCreate,
  openEdit,
  save,
  remove,
  load
} = useLedgerSection<ManagementParkingFeeStatItem, ParkingFeeStatForm>(
  {
    select: selectParkingFeeStatApi,
    insert: insertParkingFeeStatApi,
    update: updateParkingFeeStatApi,
    remove: deleteParkingFeeStatApi
  },
  {
    projectId: toRef(props, 'projectId'),
    createForm: createParkingFeeStatForm,
    dateKeys: PARKING_FEE_STAT_DATE_KEYS
  }
)

/**
 * 月数与应缴金额联动（停放起止或月租费变化时自动带出）
 * hydrating 守卫（T-0069 返工 P1-2）：openCreate/openEdit/项目切换全量重置表单期间
 * 不触发重算，防止行上持久化值（或新增态初始空串 ''）被反向覆写为 '0'；
 * 仅用户实际编辑起止时间/月租费后才重算。
 * 必须 { flush: 'sync' }：默认 pre flush 的联动 watch 要到 Object.assign 之后的微任务
 * 才跑，届时守卫标记已被复位，只有 sync flush 才能让守卫在同步赋值窗口内生效。
 */
watch(
  () => [
    form.ParkingTimeNow,
    form.ParkingTime,
    form.MonthlyRentalFeeForMotorVehicles,
    form.MonthlyRentalFeeForNonMotorVehicles
  ],
  () => {
    if (hydrating.value) return
    Object.assign(form, calcParkingFeeAmounts(form))
  },
  { flush: 'sync' }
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
        v-for="col in PARKING_FEE_STAT_COLUMNS"
        :key="col.key"
        :prop="col.key"
        :label="col.label"
        :min-width="col.minWidth"
        :formatter="col.sensitiveType ? undefined : formatCell"
        :show-overflow-tooltip="!col.sensitiveType"
      >
        <template v-if="col.sensitiveType" #default="{ row }">
          <OaSensitiveText :value="row[col.key]" :type="col.sensitiveType" empty-text="/" />
        </template>
      </el-table-column>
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
      title="停车费统计"
      width="640px"
      :confirm-loading="saving"
      @confirm="save"
    >
      <el-form label-width="170px">
        <el-form-item label="单位名称：">
          <el-input v-model="form.UnitName" placeholder="请输入单位名称" maxlength="128" />
        </el-form-item>
        <el-form-item label="车辆录入时间：">
          <el-date-picker
            v-model="form.VehicleEntryTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择车辆录入时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="车主/联系电话：">
          <el-input v-model="form.ContactsPhone" placeholder="请输入车主/联系电话" maxlength="64" />
        </el-form-item>
        <el-form-item label="机动车月租费（元）：">
          <el-input
            v-model="form.MonthlyRentalFeeForMotorVehicles"
            placeholder="请输入机动车月租费"
            maxlength="32"
          />
        </el-form-item>
        <el-form-item label="停放时间（暂定）：">
          <el-date-picker
            v-model="form.ParkingTimeNow"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择停放时间（暂定）"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="非机动车月租费（元）：">
          <el-input
            v-model="form.MonthlyRentalFeeForNonMotorVehicles"
            placeholder="请输入非机动车月租费"
            maxlength="32"
          />
        </el-form-item>
        <el-form-item label="停放时间：">
          <el-date-picker
            v-model="form.ParkingTime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择停放时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="总月数：">
          <el-input v-model="form.TotalMonths" placeholder="请输入总月数" maxlength="16" />
        </el-form-item>
        <el-form-item label="应缴金额（元）：">
          <el-input v-model="form.AmountPayable" placeholder="请输入应缴金额" maxlength="32" />
        </el-form-item>
        <el-form-item label="应缴合计（元）：">
          <el-input v-model="form.TotalPayable" placeholder="请输入应缴合计" maxlength="32" />
        </el-form-item>
        <el-form-item label="缴费日期：">
          <el-date-picker
            v-model="form.PaymentDate"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择缴费日期"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="已缴金额（元）：">
          <el-input v-model="form.PaidAmount" placeholder="请输入已缴金额" maxlength="32" />
        </el-form-item>
        <el-form-item label="备注：">
          <el-input
            v-model="form.notes"
            type="textarea"
            :rows="3"
            placeholder="请输入备注"
            maxlength="256"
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
