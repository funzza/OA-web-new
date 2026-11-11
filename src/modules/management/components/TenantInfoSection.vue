<script setup lang="ts">
/**
 * 租户信息登记分区（T-0031，type=0）
 * 对照旧前端：src/views/management/Index.vue:21-189（表单与合计区）、
 * :1619-1633（pom 查询回填）、:1634-1644（onSubmit 保存）、
 * :191-278（type=10 历史表格：fieldsList 永不填充、upfields/onfieldsDelete 未定义的死代码）
 *
 * - 表单 20 字段与旧 formData0（:1126-1147）逐键一致，UnitName 旧为只读（:43）原样保留；
 * - 保存语义：POST management_update.php 整行回传（旧 :1635-1636），
 *   新仓以「查询原始行 + 表单值」合并，保留整行回传；
 * - 合同历史记录：任务卡 §3 要求；旧 type=10 死表格列定义（:1495-1512）复用为只读表，
 *   数据取同一 management_select1.php 响应行（旧编辑/删除方法本就不存在，不提供）；
 * - 批量导入：任务卡 §6.2.1 新增端点 management_import.php（旧代码无导入调用，
 *   已在 docs/checklists/management.md 第八/九节登记）；
 * - 只读模式：任务卡 §6.2，isScan=true 时隐藏保存/导入并禁用全部录入控件。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  importManagementTenantApi,
  updateManagementTenantApi,
  type ManagementTenantInfo
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import {
  buildTenantUpdatePayload,
  fillTenantFormFromRow,
  formatCellText
} from '../composables/useManagementPure'
import { createTenantInfoForm, TENANT_HISTORY_COLUMNS, TENANT_SUMMARY_LABELS } from '../types'

const props = defineProps<{
  projectId: string
  isScan: boolean
  tenantRows: ManagementTenantInfo[]
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'saved'): void
}>()

/** 当前租户行（旧 pom：this.param = res.data[0]，Index.vue:1625） */
const tenantRow = computed(() => props.tenantRows[0] ?? null)

const form = reactive(createTenantInfoForm())
const saving = ref(false)
const importing = ref(false)

/** 租户行变化时回填表单（旧 pom 成功后整体替换 this.param） */
watch(
  () => props.tenantRows,
  (rows) => {
    Object.assign(form, fillTenantFormFromRow(rows[0]))
  },
  { immediate: true }
)

/** 保存租户信息（旧 onSubmit，:1634-1644；成功提示「修改成功！」） */
async function save() {
  saving.value = true
  try {
    await updateManagementTenantApi(buildTenantUpdatePayload(tenantRow.value, form))
    ElMessage.success('修改成功！')
    emit('saved')
  } finally {
    saving.value = false
  }
}

/** 批量导入（任务卡 §6.2.1：FormData 字段 file；返回 false 阻止 el-upload 自动上传） */
async function handleImport(file: File): Promise<false> {
  if (!/\.(xls|xlsx)$/i.test(file.name)) {
    ElMessage.warning('仅支持 .xls / .xlsx 文件')
    return false
  }
  importing.value = true
  try {
    await importManagementTenantApi(file)
    ElMessage.success('导入成功！')
    emit('saved')
  } catch {
    // 失败提示由 http 拦截器统一处理
  } finally {
    importing.value = false
  }
  return false
}

/** 空值展示 /（对齐旧模板习惯） */
function formatCell(_row: unknown, _column: unknown, cellValue: unknown): string {
  return formatCellText(cellValue)
}
</script>

<template>
  <div class="management-section">
    <div class="section-toolbar">
      <el-button v-if="!isScan" type="success" :loading="saving" @click="save">保存</el-button>
      <el-upload
        v-if="!isScan"
        :show-file-list="false"
        :before-upload="handleImport"
        accept=".xls,.xlsx"
      >
        <el-button type="warning" :loading="importing">批量导入</el-button>
      </el-upload>
    </div>

    <el-form label-width="190px" class="tenant-form">
      <el-row :gutter="16">
        <el-col :span="24">
          <el-form-item label="单位名称：">
            <el-input
              v-model="form.UnitName"
              placeholder="请输入单位名称"
              readonly
              maxlength="128"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="联系人：">
            <el-input
              v-model="form.Contacts"
              placeholder="请输入联系人"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="联系人电话：">
            <el-input
              v-model="form.ContactsPhone"
              placeholder="请输入联系人电话"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="房租押金（元）：">
            <el-input
              v-model="form.RentDeposit"
              placeholder="请输入房租押金"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="合同签订时间：">
            <el-date-picker
              v-model="form.ContractSigningTime"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择合同签订时间"
              :disabled="isScan"
              clearable
              class="dialog-date"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="合同到期时间：">
            <el-date-picker
              v-model="form.ContractExpirationDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择合同到期时间"
              :disabled="isScan"
              clearable
              class="dialog-date"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="当前租赁面积m²：">
            <el-input
              v-model="form.CurrentLeasedArea"
              placeholder="请输入房屋面积"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="租赁面积变动情况：">
            <el-input
              v-model="form.ChangesInRentalArea"
              placeholder="请输入租赁面积变动情况"
              :disabled="isScan"
              maxlength="128"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="合同单价元/m²：">
            <el-input
              v-model="form.ContractUnitPrice"
              placeholder="请输入合同单价"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="合同租金（元）²：">
            <el-input
              v-model="form.ContractRent"
              placeholder="请输入合同租金"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="当前应付租金月/季度/元：">
            <el-input
              v-model="form.CurrentRentPayable"
              placeholder="请输入租金"
              :disabled="isScan"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="是否含水电费：">
            <el-input
              v-model="form.IfWaterAndElectricityFees"
              placeholder="请输入水电费"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="租金支付方式：">
            <el-input
              v-model="form.RentPaymentMethod"
              placeholder="请输入支付方式"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="12">
          <el-form-item label="房租递增约定：">
            <el-input
              v-model="form.RentIncreaseAgreement"
              placeholder="请输入房租递增约定"
              :disabled="isScan"
              maxlength="128"
            />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item label="租金增减变化情况：">
            <el-input
              v-model="form.ChangesInRent"
              placeholder="请输入租金增减变化情况"
              :disabled="isScan"
              maxlength="128"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="6">
          <el-form-item label="发票：">
            <el-input
              v-model="form.invoice"
              placeholder="请输入是否开发票"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="收据：">
            <el-input
              v-model="form.receipt"
              placeholder="请输入是否开收据"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="是否退租：">
            <el-input
              v-model="form.RentingTermination"
              placeholder="请输入是否退租"
              :disabled="isScan"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="6">
          <el-form-item label="车辆收费约定：">
            <el-input
              v-model="form.VehicleFeeAgreement"
              placeholder="请输入车辆收费约定"
              :disabled="isScan"
              maxlength="128"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="24">
          <el-form-item label="备注：">
            <el-input
              v-model="form.Notes"
              type="textarea"
              :rows="3"
              placeholder="请输入备注"
              :disabled="isScan"
              maxlength="256"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>

    <div class="tenant-summary">
      <span v-for="label in TENANT_SUMMARY_LABELS" :key="label" class="summary-item">
        {{ label }}
      </span>
    </div>

    <h3 class="history-title">合同历史记录</h3>
    <OaTable :list="tenantRows" :loading="loading" :show-pagination="false" row-key="serialNumber">
      <el-table-column
        v-for="col in TENANT_HISTORY_COLUMNS"
        :key="col.key"
        :prop="col.key"
        :label="col.label"
        :min-width="col.minWidth"
        :formatter="formatCell"
        show-overflow-tooltip
      />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.section-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.tenant-form {
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.dialog-date {
  width: 100%;
}

.tenant-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin: 16px 0;
  padding: 12px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  color: var(--text);
  font-size: var(--font-size-base);
  font-weight: 600;
}

.history-title {
  margin: 16px 0 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
</style>
