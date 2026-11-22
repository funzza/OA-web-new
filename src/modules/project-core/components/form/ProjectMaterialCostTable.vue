<script setup lang="ts">
/**
 * 主材用料表格（T-0032）
 * 对照旧 Edit.vue:591-633、Detail.vue:600-642、fieldmaterialCosts:1291-1302。
 */
import { computed } from 'vue'
import { ElMessageBox } from 'element-plus'
import OaDictSelect from '@/components/dict/OaDictSelect.vue'
import type { ProjectMaterialRow } from '@/api/project/coreTypes'

const props = withDefaults(
  defineProps<{ modelValue?: ProjectMaterialRow[]; readonly?: boolean }>(),
  { modelValue: () => [], readonly: false }
)
const emit = defineEmits<{ (e: 'update:modelValue', rows: ProjectMaterialRow[]): void }>()
const rows = computed(() => props.modelValue)

function updateRows(next: ProjectMaterialRow[]): void {
  emit('update:modelValue', next)
}

function addRow(): void {
  updateRows([
    ...rows.value,
    {
      metericalType: '',
      metericalTypeName: '',
      metericalName: '',
      company: '',
      companyName: '',
      contractNumber: '',
      changeNumber: '',
      remark: ''
    }
  ])
}

function onTypeChange(row: ProjectMaterialRow, item?: { valueName?: string }): void {
  row.metericalTypeName = String(item?.valueName ?? '')
}

function onCompanyChange(row: ProjectMaterialRow, item?: { valueName?: string }): void {
  row.companyName = String(item?.valueName ?? '')
}

async function removeRow(index: number): Promise<void> {
  try {
    await ElMessageBox.confirm('您确定要删除该条数据吗？', '提示', {
      type: 'warning',
      confirmButtonText: '确定',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }
  const next = [...rows.value]
  next.splice(index, 1)
  updateRows(next)
}
</script>

<template>
  <div class="project-table-card">
    <div class="project-table-toolbar">
      <p class="project-table-title">主材用料</p>
      <el-button v-if="!props.readonly" type="primary" size="small" @click="addRow">新增</el-button>
    </div>
    <el-table :data="rows" border size="small" empty-text="没有数据">
      <el-table-column label="名称" min-width="150">
        <template #default="{ row }">
          <OaDictSelect
            v-model="row.metericalType"
            source="custom"
            key-code="metericalType"
            :readonly="props.readonly"
            @change="(_value, item) => onTypeChange(row, item)"
          />
        </template>
      </el-table-column>
      <el-table-column label="类型" min-width="130">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.metericalName" size="small" /><span
            v-else
            >{{ row.metericalName }}</span
          ></template
        >
      </el-table-column>
      <el-table-column label="单位" min-width="130">
        <template #default="{ row }">
          <OaDictSelect
            v-model="row.company"
            source="custom"
            key-code="unit"
            :readonly="props.readonly"
            @change="(_value, item) => onCompanyChange(row, item)"
          />
        </template>
      </el-table-column>
      <el-table-column label="合同图纸数量" width="130">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.contractNumber" size="small" /><span
            v-else
            >{{ row.contractNumber }}</span
          ></template
        >
      </el-table-column>
      <el-table-column label="变更数量" width="120">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.changeNumber" size="small" /><span
            v-else
            >{{ row.changeNumber }}</span
          ></template
        >
      </el-table-column>
      <el-table-column label="备注" min-width="160">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.remark" size="small" /><span v-else>{{
            row.remark
          }}</span></template
        >
      </el-table-column>
      <el-table-column v-if="!props.readonly" label="操作" width="90">
        <template #default="{ $index }"
          ><el-button type="danger" link size="small" @click="removeRow($index)"
            >删除</el-button
          ></template
        >
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
@use './formStyles.scss';
</style>
