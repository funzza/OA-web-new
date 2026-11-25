<script setup lang="ts">
/**
 * 离职申请 6 个审批环节交接弹窗聚合容器
 */

import CertExchangeDialog from './CertExchangeDialog.vue'
import CertFeeExchangeDialog from './CertFeeExchangeDialog.vue'
import DeptExchangeDialog from './DeptExchangeDialog.vue'
import AdminExchangeDialog from './AdminExchangeDialog.vue'
import FinanceExchangeDialog from './FinanceExchangeDialog.vue'
import HrExchangeDialog from './HrExchangeDialog.vue'
import {
  HANDOVER_TACHE_MAP,
  type ResignExchangeFormKey,
  type ResignExchangeForms
} from '../../composables/resignPure'

defineProps<{
  exchangeForms: ResignExchangeForms
  certVisible: boolean
  certFeeVisible: boolean
  deptVisible: boolean
  adminVisible: boolean
  financeVisible: boolean
  hrVisible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:certVisible', val: boolean): void
  (e: 'update:certFeeVisible', val: boolean): void
  (e: 'update:deptVisible', val: boolean): void
  (e: 'update:adminVisible', val: boolean): void
  (e: 'update:financeVisible', val: boolean): void
  (e: 'update:hrVisible', val: boolean): void
  (e: 'change', formKey: ResignExchangeFormKey, key: string, value: string): void
  (e: 'confirm', formKey: ResignExchangeFormKey): void
}>()
</script>

<template>
  <CertExchangeDialog
    :visible="certVisible"
    :title="HANDOVER_TACHE_MAP.CertExchange.dialogTitle"
    :form="exchangeForms.certExchangeForm"
    @update:visible="(val) => emit('update:certVisible', val)"
    @change="(key, value) => emit('change', 'certExchangeForm', key, value)"
    @confirm="emit('confirm', 'certExchangeForm')"
    @cancel="emit('update:certVisible', false)"
  />
  <CertFeeExchangeDialog
    :visible="certFeeVisible"
    :title="HANDOVER_TACHE_MAP.CertFeeExchange.dialogTitle"
    :form="exchangeForms.certFeeExchangeForm"
    :cert-form="exchangeForms.certExchangeForm"
    @update:visible="(val) => emit('update:certFeeVisible', val)"
    @change="(key, value) => emit('change', 'certFeeExchangeForm', key, value)"
    @confirm="emit('confirm', 'certFeeExchangeForm')"
    @cancel="emit('update:certFeeVisible', false)"
  />
  <DeptExchangeDialog
    :visible="deptVisible"
    :title="HANDOVER_TACHE_MAP.DeptExchange.dialogTitle"
    :form="exchangeForms.deptExchangeForm"
    @update:visible="(val) => emit('update:deptVisible', val)"
    @change="(key, value) => emit('change', 'deptExchangeForm', key, value)"
    @confirm="emit('confirm', 'deptExchangeForm')"
    @cancel="emit('update:deptVisible', false)"
  />
  <AdminExchangeDialog
    :visible="adminVisible"
    :title="HANDOVER_TACHE_MAP.AdminExchange.dialogTitle"
    :form="exchangeForms.adminExchangeForm"
    @update:visible="(val) => emit('update:adminVisible', val)"
    @change="(key, value) => emit('change', 'adminExchangeForm', key, value)"
    @confirm="emit('confirm', 'adminExchangeForm')"
    @cancel="emit('update:adminVisible', false)"
  />
  <FinanceExchangeDialog
    :visible="financeVisible"
    :title="HANDOVER_TACHE_MAP.FinanceExchange.dialogTitle"
    :form="exchangeForms.financeExchangeForm"
    @update:visible="(val) => emit('update:financeVisible', val)"
    @change="(key, value) => emit('change', 'financeExchangeForm', key, value)"
    @confirm="emit('confirm', 'financeExchangeForm')"
    @cancel="emit('update:financeVisible', false)"
  />
  <HrExchangeDialog
    :visible="hrVisible"
    :title="HANDOVER_TACHE_MAP.HRExchange.dialogTitle"
    :form="exchangeForms.hrExchangeForm"
    @update:visible="(val) => emit('update:hrVisible', val)"
    @change="(key, value) => emit('change', 'hrExchangeForm', key, value)"
    @confirm="emit('confirm', 'hrExchangeForm')"
    @cancel="emit('update:hrVisible', false)"
  />
</template>
