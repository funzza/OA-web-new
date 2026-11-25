<script setup lang="ts">
/**
 * 租户信息登记表单面板（自 TenantInfoSection.vue 拆分以保持单文件精简）
 * 表单 20 字段与后端契约逐键一致；UnitName 保持只读，isScan=true 时禁用全部录入控件。
 */
import { reactive } from 'vue'
import type { TenantInfoForm } from '../types'

const props = defineProps<{
  form: TenantInfoForm
  isScan: boolean
}>()

const form = reactive(props.form)
</script>

<template>
  <el-form label-width="190px" class="tenant-form">
    <el-row :gutter="16">
      <el-col :span="24">
        <el-form-item label="单位名称：">
          <el-input v-model="form.UnitName" placeholder="请输入单位名称" readonly maxlength="128" />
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
</template>

<style scoped lang="scss">
.tenant-form {
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.dialog-date {
  width: 100%;
}
</style>
