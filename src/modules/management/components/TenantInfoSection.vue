<script setup lang="ts">
/**
 * 租户信息登记分区（type=0）
 * - 表单 20 字段与旧 formData0 逐键一致，UnitName 保持只读；
 * - 保存语义：POST management_update.php 整行回传，新仓以「查询原始行 + 表单值」合并，保留整行回传；
 * - 合同历史记录：旧 type=10 死表格列定义复用为只读表，数据取同一 management_select1.php 响应行（旧编辑/删除方法本就不存在，不提供）；
 * - 批量导入：新增端点 management_import.php（旧代码无导入调用，已在 docs/checklists/management.md 第八/九节登记）；
 * - 只读模式：isScan=true 时隐藏保存/导入并禁用全部录入控件。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  importManagementTenantApi,
  updateManagementTenantApi,
  type ManagementTenantInfo
} from '@/api/management'
import OaTable from '@/components/table/OaTable.vue'
import TenantInfoForm from './TenantInfoForm.vue'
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
      <el-button v-if="!isScan" type="primary" :loading="saving" @click="save">保存</el-button>
      <el-upload
        v-if="!isScan"
        :show-file-list="false"
        :before-upload="handleImport"
        accept=".xls,.xlsx"
      >
        <el-button plain :loading="importing">批量导入</el-button>
      </el-upload>
    </div>

    <TenantInfoForm :form="form" :is-scan="isScan" />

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
