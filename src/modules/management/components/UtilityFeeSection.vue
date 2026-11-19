<script setup lang="ts">
/**
 * 电费登记（type=1）与水费登记（type=7）分区（T-0031）
 * 对照旧前端：src/views/management/Index.vue:279-356（电费表格）、:357-433（水费表格）、
 * :753-808（电费弹窗 formData1）、:810-850（水费弹窗 formData5）、
 * :1917-1959（onhydropowerOk）、:1982-1992（onhydropowerDelete）、:1797-1834（onwaterOk）、
 * :1969-1979（onwaterDelete）、:2166-2195（consumption/waters 列表）
 *
 * 保存语义与旧代码一致：serialNumber 非空走 *_update.php、为空走 *_insert.php，
 * 保存载荷为旧嵌套 { 字段: { value, state: true } } 线格式（旧 onhydropowerOk/onwaterOk
 * 直接 POST 整个 this.form1/form5，AGENTS.md §6 原样保留）；select 传裸 projectId；
 * 删除传裸 serialNumber。
 * 端点按旧代码实测（management_consumption_insert/update.php、
 * management_water_insert/update.php；任务卡 §6.2.2 所写 _up.php 与旧代码不符，已按旧代码落实）。
 *
 * 联动计算（任务卡 §6.2.2；旧代码无任何计算 watch，公式见 useManagementPure 文件头）：
 * 电实用量 = 本月表底 - 上月表底；总余额（基本电费）= 用量 × 电费价格；总结余 = 总余额。
 * 水表旧仅有抄表日期无表底数字段，水费各项保持手工输入。
 * T-0069 返工：电费联动 watch 加 hydrating 守卫 + sync flush（回填/重置窗口不覆写 '0'），
 * 并补 projectId 切换的全量重置与重载（铁律⑤）。
 * 弹窗约定：OaDialog 默认挂载 document.body（T-0069 铁律② 移除 append-to-body=false），
 * 防 SPA 切路由卸载时 parentNode 空指针锁死 <router-view />。
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  deleteElectricityFeeApi,
  deleteWaterFeeApi,
  insertElectricityFeeApi,
  insertWaterFeeApi,
  selectElectricityFeeApi,
  selectWaterFeeApi,
  updateElectricityFeeApi,
  updateWaterFeeApi,
  type ManagementElectricityFeeItem,
  type ManagementWaterFeeItem
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import {
  buildLedgerPayload,
  calcElectricityFeeTotals,
  fillFormFromRow,
  formatCellText,
  isEditRow,
  normalizeLegacyList,
  readSerialNumber
} from '../composables/useManagementPure'
import {
  createElectricityFeeForm,
  createWaterFeeForm,
  ELECTRICITY_DATE_KEYS,
  ELECTRICITY_FEE_COLUMNS,
  WATER_DATE_KEYS,
  WATER_FEE_COLUMNS,
  type ElectricityFeeForm,
  type WaterFeeForm
} from '../types'

const props = defineProps<{
  projectId: string
  isScan: boolean
  /** power=电费登记（type=1），water=水费登记（type=7） */
  feeKind: 'power' | 'water'
}>()

/** 水电两账种行数据（电费/水费响应行；列表为二者之一的运行态联合） */
type UtilityFeeRow = ManagementElectricityFeeItem | ManagementWaterFeeItem

/** 水电两账种弹窗表单（保存时按当前账种取其一，字段以旧 formData1/formData5 为准） */
type UtilityFeeForm = ElectricityFeeForm | WaterFeeForm

const isPower = computed(() => props.feeKind === 'power')
const columns = computed(() => (isPower.value ? ELECTRICITY_FEE_COLUMNS : WATER_FEE_COLUMNS))

const loading = ref(false)
const powerList = ref<ManagementElectricityFeeItem[]>([])
const waterList = ref<ManagementWaterFeeItem[]>([])
const list = computed<UtilityFeeRow[]>(() => (isPower.value ? powerList.value : waterList.value))

const dialogVisible = ref(false)
const saving = ref(false)
const powerForm = reactive(createElectricityFeeForm())
const waterForm = reactive(createWaterFeeForm())

/**
 * 程序回填/重置守卫标记（T-0069 返工 P1-2，语义同 useLedgerSection.hydrating：
 * 思路见 docs/legacy-issues.md LI-059「初始化守卫标记」）
 * openCreate / openEdit / 项目切换三处全量重置表单期间为 true，同步赋值窗口内的
 * 联动 watch 据此跳过重算；业务代码严禁写入本标记。
 */
const hydrating = ref(false)

async function load() {
  if (!props.projectId) return
  loading.value = true
  try {
    if (isPower.value) {
      const res = await selectElectricityFeeApi(props.projectId)
      powerList.value = normalizeLegacyList(res).list
    } else {
      const res = await selectWaterFeeApi(props.projectId)
      waterList.value = normalizeLegacyList(res).list
    }
  } finally {
    loading.value = false
  }
}

/** 新增：重置当前账种表单（旧 onhydropower/onwater） */
function openCreate() {
  // 守卫窗口：全量重置期间联动 watch 不重算，新增弹窗的派生字段保持工厂初始空串 ''
  hydrating.value = true
  if (isPower.value) {
    Object.assign(powerForm, createElectricityFeeForm())
  } else {
    Object.assign(waterForm, createWaterFeeForm())
  }
  hydrating.value = false
  dialogVisible.value = true
}

/** 编辑：行值回填当前账种表单（旧 rowClicked1/rowClicked5 + up* 组合行为） */
function openEdit(row: UtilityFeeRow) {
  // 守卫窗口：行上持久化的派生值（如手工微调过的总结余、缺表底的历史行）不被覆写为 '0'
  hydrating.value = true
  if (isPower.value) {
    Object.assign(
      powerForm,
      fillFormFromRow<ElectricityFeeForm>(row, createElectricityFeeForm(), ELECTRICITY_DATE_KEYS)
    )
  } else {
    Object.assign(
      waterForm,
      fillFormFromRow<WaterFeeForm>(row, createWaterFeeForm(), WATER_DATE_KEYS)
    )
  }
  hydrating.value = false
  dialogVisible.value = true
}

/** 保存：serialNumber 判定 insert/update，载荷为旧嵌套线格式（旧 onhydropowerOk/onwaterOk） */
async function save() {
  const currentForm: UtilityFeeForm = isPower.value ? { ...powerForm } : { ...waterForm }
  const payload = buildLedgerPayload(currentForm, props.projectId)
  saving.value = true
  try {
    if (isEditRow(currentForm)) {
      if (isPower.value) {
        await updateElectricityFeeApi(payload)
      } else {
        await updateWaterFeeApi(payload)
      }
    } else if (isPower.value) {
      await insertElectricityFeeApi(payload)
    } else {
      await insertWaterFeeApi(payload)
    }
    ElMessage.success('保存成功！')
    dialogVisible.value = false
    await load()
  } finally {
    saving.value = false
  }
}

/** 删除：确认后传裸 serialNumber（旧 onhydropowerDelete/onwaterDelete） */
async function remove(row: UtilityFeeRow) {
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确认',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch {
    return
  }
  const id = readSerialNumber(row)
  if (isPower.value) {
    await deleteElectricityFeeApi(id)
  } else {
    await deleteWaterFeeApi(id)
  }
  ElMessage.success('删除成功！')
  await load()
}

/**
 * 电费联动计算（任务卡 §6.2.2）
 * hydrating 守卫 + { flush: 'sync' }（T-0069 返工 P1-2）：openCreate/openEdit/项目切换
 * 全量重置表单期间不触发重算，防止回填的持久化派生值（或新增态初始空串 ''）被反向
 * 覆写为 '0'；仅用户实际编辑表底数/电费价格后才重算。sync flush 是必须的——默认 pre
 * flush 的联动 watch 要到 Object.assign 之后的微任务才跑，届时守卫标记已被复位。
 */
watch(
  () => [powerForm.PowerStart, powerForm.PowerEnd, powerForm.PowerConsumptionCost],
  () => {
    if (hydrating.value) return
    Object.assign(powerForm, calcElectricityFeeTotals(powerForm))
  },
  { flush: 'sync' }
)

/**
 * 同路由 ?projectId= 切换（AGENTS.md §4 铁律⑤，T-0069 返工 P1-1）：
 * SPA 同路由切换不重筑组件，先清空两账种列表、关闭弹窗并按工厂函数全量重置表单，
 * 再按新项目重查，严禁残留上一条项目的列表数据与弹窗表单（跨项目串改风险）。
 * 非 immediate：首载由 onMounted(load) 负责。
 */
watch(
  () => props.projectId,
  (next) => {
    powerList.value = []
    waterList.value = []
    dialogVisible.value = false
    hydrating.value = true
    Object.assign(powerForm, createElectricityFeeForm())
    Object.assign(waterForm, createWaterFeeForm())
    hydrating.value = false
    if (!next) return
    void load()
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
      <el-button v-if="!isScan" type="success" @click="openCreate">新增</el-button>
    </div>

    <OaTable :list="list" :loading="loading" :show-pagination="false" row-key="serialNumber">
      <el-table-column
        v-for="col in columns"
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
      :title="isPower ? '电费登记' : '水费登记'"
      width="640px"
      :confirm-loading="saving"
      @confirm="save"
    >
      <!-- 电费登记表单（旧 Index.vue:753-808 formData1） -->
      <el-form v-if="isPower" label-width="170px">
        <el-form-item v-if="powerForm.serialNumber" label="序号：">
          <el-input :model-value="powerForm.serialNumber" readonly />
        </el-form-item>
        <el-form-item label="单位名称：">
          <el-input v-model="powerForm.UnitName" placeholder="请输入单位名称" maxlength="128" />
        </el-form-item>
        <el-form-item label="联系人：">
          <el-input v-model="powerForm.contacts" placeholder="请输入联系人" maxlength="64" />
        </el-form-item>
        <el-form-item label="户号：">
          <el-input v-model="powerForm.ContactsPhone" placeholder="请输入户号" maxlength="64" />
        </el-form-item>
        <el-form-item label="1月电表度数（千瓦）：">
          <el-input v-model="powerForm.PowerStart" placeholder="请输入电表度数" maxlength="32" />
        </el-form-item>
        <el-form-item label="6月电表度数（千瓦）：">
          <el-input v-model="powerForm.PowerEnd" placeholder="请输入电表度数" maxlength="32" />
        </el-form-item>
        <el-form-item label="电表第一次抄表时间：">
          <el-date-picker
            v-model="powerForm.PowerStarttime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择抄表时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="电表第二次抄表时间：">
          <el-date-picker
            v-model="powerForm.PowerEndtime"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择抄表时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="电实用量（度）：">
          <el-input
            v-model="powerForm.electricityConsumption"
            placeholder="请输入电实用量"
            maxlength="32"
          />
        </el-form-item>
        <el-form-item label="电费价格：">
          <el-input
            v-model="powerForm.PowerConsumptionCost"
            placeholder="请输入电费价格"
            maxlength="32"
          />
        </el-form-item>
        <el-form-item label="总余额：">
          <el-input v-model="powerForm.Balance" placeholder="请输入总余额" maxlength="32" />
        </el-form-item>
        <el-form-item label="总结余：">
          <el-input v-model="powerForm.MonthBalance" placeholder="请输入总结余" maxlength="32" />
        </el-form-item>
        <el-form-item label="备注：">
          <el-input
            v-model="powerForm.electricityNotes"
            type="textarea"
            :rows="3"
            placeholder="请输入备注"
            maxlength="256"
          />
        </el-form-item>
      </el-form>

      <!-- 水费登记表单（旧 Index.vue:810-850 formData5） -->
      <el-form v-else label-width="170px">
        <el-form-item v-if="waterForm.serialNumber" label="序号：">
          <el-input :model-value="waterForm.serialNumber" readonly />
        </el-form-item>
        <el-form-item label="单位名称：">
          <el-input v-model="waterForm.UnitName" placeholder="请输入单位名称" maxlength="128" />
        </el-form-item>
        <el-form-item label="联系人：">
          <el-input v-model="waterForm.contacts" placeholder="请输入联系人" maxlength="64" />
        </el-form-item>
        <el-form-item label="水表第一次抄表时间：">
          <el-date-picker
            v-model="waterForm.waterStart"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择抄表时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="水表第二次抄表时间：">
          <el-date-picker
            v-model="waterForm.waterEnd"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择抄表时间"
            clearable
            class="dialog-date"
          />
        </el-form-item>
        <el-form-item label="水实用量（吨）：">
          <el-input
            v-model="waterForm.waterConsumption"
            placeholder="请输入水实用量"
            maxlength="32"
          />
        </el-form-item>
        <el-form-item label="总余额：">
          <el-input v-model="waterForm.Balance" placeholder="请输入总余额" maxlength="32" />
        </el-form-item>
        <el-form-item label="总结余：">
          <el-input v-model="waterForm.MonthBalance" placeholder="请输入总结余" maxlength="32" />
        </el-form-item>
        <el-form-item label="备注：">
          <el-input
            v-model="waterForm.PowerConsumption"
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
