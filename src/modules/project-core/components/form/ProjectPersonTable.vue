<script setup lang="ts">
/**
 * 公司派驻管理人员表格
 * 只读态对联系电话与三类薪资列接入 OaSensitiveText 脱敏（SEC-036），编辑态维持原值 v-model 直绑。
 */
import { computed } from 'vue'
import { ElMessageBox } from 'element-plus'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type { ProjectPersonRow } from '@/api/project/coreTypes'

const props = withDefaults(defineProps<{ modelValue?: ProjectPersonRow[]; readonly?: boolean }>(), {
  modelValue: () => [],
  readonly: false
})
const emit = defineEmits<{ (e: 'update:modelValue', rows: ProjectPersonRow[]): void }>()
const rows = computed(() => props.modelValue)

function updateRows(next: ProjectPersonRow[]): void {
  emit('update:modelValue', next)
}

function addRow(): void {
  updateRows([
    ...rows.value,
    {
      personName: '',
      relaPhone: '',
      inTime: '',
      outTime: '',
      receivableSalary: '',
      finalSalary: '',
      salary: ''
    }
  ])
}

async function removeRow(index: number): Promise<void> {
  try {
    await ElMessageBox.confirm('您确认删除该条数据吗？', '提示', {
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
      <p class="project-table-title">公司派驻管理人员</p>
      <el-button v-if="!props.readonly" type="primary" size="small" @click="addRow">新增</el-button>
    </div>
    <el-table :data="rows" border size="small" empty-text="没有数据">
      <el-table-column label="派驻人员" min-width="130">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.personName" size="small" /><span v-else>{{
            row.personName
          }}</span></template
        >
      </el-table-column>
      <el-table-column label="联系电话" min-width="130">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.relaPhone" size="small" /><OaSensitiveText
            v-else
            :value="row.relaPhone"
            type="phone"
            empty-text=""
        /></template>
      </el-table-column>
      <el-table-column label="进场时间" width="150">
        <template #default="{ row }">
          <el-date-picker
            v-if="!props.readonly"
            v-model="row.inTime"
            type="date"
            value-format="YYYY-MM-DD"
            size="small"
            placeholder="进场时间"
          />
          <span v-else>{{ row.inTime }}</span>
        </template>
      </el-table-column>
      <el-table-column label="退场时间" width="150">
        <template #default="{ row }">
          <el-date-picker
            v-if="!props.readonly"
            v-model="row.outTime"
            type="date"
            value-format="YYYY-MM-DD"
            size="small"
            placeholder="退场时间"
          />
          <span v-else>{{ row.outTime }}</span>
        </template>
      </el-table-column>
      <el-table-column label="工资标准(公司应收)" min-width="150">
        <template #default="{ row }"
          ><el-input
            v-if="!props.readonly"
            v-model="row.receivableSalary"
            size="small" /><OaSensitiveText
            v-else
            :value="row.receivableSalary"
            type="salary"
            empty-text=""
        /></template>
      </el-table-column>
      <el-table-column label="工资标准(公司实发)" min-width="150">
        <template #default="{ row }"
          ><el-input
            v-if="!props.readonly"
            v-model="row.finalSalary"
            size="small" /><OaSensitiveText
            v-else
            :value="row.finalSalary"
            type="salary"
            empty-text=""
        /></template>
      </el-table-column>
      <el-table-column label="派驻人员工资收入情况" min-width="170">
        <template #default="{ row }"
          ><el-input v-if="!props.readonly" v-model="row.salary" size="small" /><OaSensitiveText
            v-else
            :value="row.salary"
            type="salary"
            empty-text=""
        /></template>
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
