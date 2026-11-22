<script setup lang="ts">
/**
 * 租金登记分区（T-0031，type=3）
 * 对照旧前端：src/views/management/Index.vue:489-559（表格）、:953-994（弹窗）、
 * :1756-1796（onRentalContractok）、:1836-1846（onRentalContractDelete）、
 * :2227-2240（rentalcontract 列表）
 * 字段与旧 formData4（:1381-1422）一致：开始/结束时间、租金、已收金额、未收金额、
 * 发票、收据、签收状态；保存前 code = projectId、serialNumber 判定 insert/update，
 * 载荷为旧嵌套 { 字段: { value, state: true } } 线格式（AGENTS.md §6 原样保留）。
 * 联动（任务卡 §3，旧代码无计算逻辑）：未收金额 = max(租金 - 已收金额, 0)，
 * 公式已在 docs/checklists/management.md 第八节登记。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { onMounted, toRef, watch } from 'vue'
import {
  deleteRentRegisterApi,
  insertRentRegisterApi,
  selectRentRegisterApi,
  updateRentRegisterApi,
  type ManagementRentRegisterItem
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { useLedgerSection } from '../composables/useLedgerSection'
import { calcRentBalance, formatCellText } from '../composables/useManagementPure'
import {
  createRentRegisterForm,
  RENT_DATE_KEYS,
  RENT_REGISTER_COLUMNS,
  type RentRegisterForm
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
} = useLedgerSection<ManagementRentRegisterItem, RentRegisterForm>(
  {
    select: selectRentRegisterApi,
    insert: insertRentRegisterApi,
    update: updateRentRegisterApi,
    remove: deleteRentRegisterApi
  },
  {
    projectId: toRef(props, 'projectId'),
    createForm: createRentRegisterForm,
    dateKeys: RENT_DATE_KEYS
  }
)

/**
 * 未收金额联动（租金/已收金额变化时自动带出）
 * hydrating 守卫（T-0069 返工 P1-2）：openCreate/openEdit/项目切换全量重置表单期间
 * 不触发重算，防止行上持久化值（或新增态初始空串 ''）被反向覆写为 '0'；
 * 仅用户实际编辑租金/已收金额后才重算。
 * 必须 { flush: 'sync' }：默认 pre flush 的联动 watch 要到 Object.assign 之后的微任务
 * 才跑，届时守卫标记已被复位，只有 sync flush 才能让守卫在同步赋值窗口内生效。
 */
watch(
  () => [form.ContractRent, form.RentDeposit],
  () => {
    if (hydrating.value) return
    Object.assign(form, calcRentBalance(form))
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
        v-for="col in RENT_REGISTER_COLUMNS"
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
      title="租金登记"
      width="640px"
      :confirm-loading="saving"
      @confirm="save"
    >
      <el-form label-width="130px">
        <el-form-item label="开始时间：">
          <el-date-picker
            v-model="form.year"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择开始时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="结束时间：">
          <el-date-picker
            v-model="form.year1"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择结束时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="租金：">
          <el-input v-model="form.ContractRent" placeholder="请输入租金" maxlength="32" />
        </el-form-item>
        <el-form-item label="已收金额：">
          <el-input v-model="form.RentDeposit" placeholder="请输入已收金额" maxlength="32" />
        </el-form-item>
        <el-form-item label="未收金额：">
          <el-input v-model="form.NoRentDeposit" placeholder="请输入未收金额" maxlength="32" />
        </el-form-item>
        <el-form-item label="发票：">
          <el-input v-model="form.invoice" placeholder="请输入发票" maxlength="64" />
        </el-form-item>
        <el-form-item label="收据：">
          <el-input v-model="form.receipt" placeholder="请输入收据" maxlength="64" />
        </el-form-item>
        <el-form-item label="收据/发票签收状态：">
          <el-input v-model="form.state" placeholder="请输入签收状态" maxlength="64" />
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
