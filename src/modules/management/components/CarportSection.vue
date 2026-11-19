<script setup lang="ts">
/**
 * 车位登记分区（T-0031，type=2）
 * 对照旧前端：src/views/management/Index.vue:434-488（表格）、:729-750（弹窗）、
 * :1665-1709（oncarOk）、:2241-2251（onDelete）、:2148-2165（cars 列表）
 * 字段与旧 formData（:1149-1174）一致：单位名称/车牌号/电话/备注；
 * 保存前 code = projectId、serialNumber 非空走 update、为空走 insert（旧 :1678-1707），
 * 载荷为旧嵌套 { 字段: { value, state: true } } 线格式（AGENTS.md §6 原样保留）。
 * LI-110①：旧硬编码 https://192.168.3.247:443/management_car_*.php 收敛至 src/api/management。
 * 任务卡 §6.2.3 另列的月租标准/租赁起止日期/应收实收/缴费日期旧代码无对应字段，
 * 未臆造键名（已在 docs/checklists/management.md 第八节登记）。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { onMounted, toRef } from 'vue'
import {
  deleteCarportApi,
  insertCarportApi,
  selectCarportApi,
  updateCarportApi,
  type ManagementCarportItem
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { useLedgerSection } from '../composables/useLedgerSection'
import { formatCellText } from '../composables/useManagementPure'
import { CARPORT_COLUMNS, createCarportForm, type CarportForm } from '../types'

const props = defineProps<{ projectId: string; isScan: boolean }>()

// 显式双泛型：行类型取接口契约、表单类型取模块表单（避免推断回落为行类型）
const { loading, list, dialogVisible, saving, form, openCreate, openEdit, save, remove, load } =
  useLedgerSection<ManagementCarportItem, CarportForm>(
    {
      select: selectCarportApi,
      insert: insertCarportApi,
      update: updateCarportApi,
      remove: deleteCarportApi
    },
    { projectId: toRef(props, 'projectId'), createForm: createCarportForm }
  )

/** 空值展示 /（对齐旧模板 v-if="!x">/ 习惯） */
function formatCell(_row: unknown, _column: unknown, cellValue: unknown): string {
  return formatCellText(cellValue)
}

onMounted(load)
</script>

<template>
  <div class="management-section">
    <div class="section-toolbar">
      <el-button v-if="!isScan" type="success" @click="openCreate">新增</el-button>
    </div>

    <OaTable :list="list" :loading="loading" :show-pagination="false" row-key="serialNumber">
      <el-table-column
        v-for="col in CARPORT_COLUMNS"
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
      title="车位登记"
      width="560px"
      :confirm-loading="saving"
      @confirm="save"
    >
      <el-form label-width="110px">
        <el-form-item label="单位名称：">
          <el-input v-model="form.UnitName" placeholder="请输入单位名称" maxlength="128" />
        </el-form-item>
        <el-form-item label="车牌号：">
          <el-input v-model="form.CarNumber" placeholder="请输入车牌号" maxlength="32" />
        </el-form-item>
        <el-form-item label="电话：">
          <el-input v-model="form.ContactsPhone" placeholder="请输入电话" maxlength="32" />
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
</style>
