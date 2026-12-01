<script setup lang="ts">
/**
 * 劳务分包合同动态子表 4～5：甲方提供机械设备清单 & 乙方投入主要人员表
 * 对照旧前端 LaborSubcontract.vue:958-1038、1182-1202、2999-3034（补齐遗漏的 jftgjxsbqd_ggxh 初始字段）。
 */
import { Delete, Plus } from '@element-plus/icons-vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import type {
  PartyAEquipmentItem,
  PartyBPersonnelItem
} from '@/api/flow/contract-manage/labor-subcontract-types'

const props = defineProps<{
  equipmentItems: PartyAEquipmentItem[]
  personnelItems: PartyBPersonnelItem[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update:equipmentItems', next: PartyAEquipmentItem[]): void
  (e: 'update:personnelItems', next: PartyBPersonnelItem[]): void
}>()

function addEquipmentRow(): void {
  emit('update:equipmentItems', [
    ...props.equipmentItems,
    {
      jftgjxsbqd_index: props.equipmentItems.length + 1,
      jftgjxsbqd_sbmc: '',
      jftgjxsbqd_ggxh: '',
      jftgjxsbqd_dw: '',
      jftgjxsbqd_sl: '',
      jftgjxsbqd_dcsj: '',
      jftgjxsbqd_bz: ''
    }
  ])
}

function deleteEquipmentRow(index: number): void {
  emit(
    'update:equipmentItems',
    props.equipmentItems
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, jftgjxsbqd_index: idx + 1 }))
  )
}

function updateEquipmentCell(index: number, field: keyof PartyAEquipmentItem, value: string): void {
  emit(
    'update:equipmentItems',
    props.equipmentItems.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
  )
}

function addPersonnelRow(): void {
  emit('update:personnelItems', [
    ...props.personnelItems,
    {
      yftrzyryb_index: props.personnelItems.length + 1,
      yftrzyryb_gwhgz: '',
      yftrzyryb_xm: '',
      yftrzyryb_sfzh: '',
      yftrzyryb_cnwyj: '',
      yftrzyryb_dcsj: '',
      yftrzyryb_bz: ''
    }
  ])
}

function deletePersonnelRow(index: number): void {
  emit(
    'update:personnelItems',
    props.personnelItems
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, yftrzyryb_index: idx + 1 }))
  )
}

function updatePersonnelCell(index: number, field: keyof PartyBPersonnelItem, value: string): void {
  emit(
    'update:personnelItems',
    props.personnelItems.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
  )
}
</script>

<template>
  <div class="labor-section-stack">
    <!-- 附表 4：甲方提供机械设备清单 -->
    <div class="labor-table-block">
      <div class="labor-table-header">
        <h4 class="labor-table-title">甲方提供机械设备清单</h4>
        <el-button
          v-if="props.isFormEdit"
          type="primary"
          link
          size="small"
          class="print-none"
          @click="addEquipmentRow"
        >
          <el-icon aria-hidden="true"><Plus /></el-icon>
          <span>新增</span>
        </el-button>
      </div>

      <el-table
        :data="props.equipmentItems"
        border
        size="small"
        empty-text="没有数据"
        class="labor-table"
      >
        <el-table-column label="序号" width="58" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="设备名称" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_sbmc"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_sbmc', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_sbmc || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="规格型号" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_ggxh"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_ggxh', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_ggxh || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单位" width="84">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_dw"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_dw', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_dw || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="数量" width="90">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_sl"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_sl', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_sl || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="到场时间" width="120">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_dcsj"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_dcsj', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_dcsj || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="110">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgjxsbqd_bz"
              size="small"
              @update:model-value="(val) => updateEquipmentCell($index, 'jftgjxsbqd_bz', val)"
            />
            <span v-else>{{ row.jftgjxsbqd_bz || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="props.isFormEdit"
          label="操作"
          width="76"
          align="center"
          fixed="right"
        >
          <template #default="{ $index }">
            <el-button
              type="danger"
              link
              size="small"
              class="print-none"
              @click="deleteEquipmentRow($index)"
            >
              <el-icon aria-hidden="true"><Delete /></el-icon>
              <span>删除</span>
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 附表 5：乙方投入主要人员表 -->
    <div class="labor-table-block">
      <div class="labor-table-header">
        <h4 class="labor-table-title">乙方投入主要人员表</h4>
        <el-button
          v-if="props.isFormEdit"
          type="primary"
          link
          size="small"
          class="print-none"
          @click="addPersonnelRow"
        >
          <el-icon aria-hidden="true"><Plus /></el-icon>
          <span>新增</span>
        </el-button>
      </div>

      <el-table
        :data="props.personnelItems"
        border
        size="small"
        empty-text="没有数据"
        class="labor-table"
      >
        <el-table-column label="序号" width="58" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="岗位或工种" min-width="130">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_gwhgz"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_gwhgz', val)"
            />
            <span v-else>{{ row.yftrzyryb_gwhgz || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="姓名" width="120">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_xm"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_xm', val)"
            />
            <span v-else>{{ row.yftrzyryb_xm || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="身份证号" min-width="165">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_sfzh"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_sfzh', val)"
            />
            <OaSensitiveText v-else :value="row.yftrzyryb_sfzh" type="idCard" />
          </template>
        </el-table-column>
        <el-table-column label="承诺违约金" width="106">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_cnwyj"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_cnwyj', val)"
            />
            <span v-else>{{ row.yftrzyryb_cnwyj || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="到场时间" width="120">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_dcsj"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_dcsj', val)"
            />
            <span v-else>{{ row.yftrzyryb_dcsj || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="110">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.yftrzyryb_bz"
              size="small"
              @update:model-value="(val) => updatePersonnelCell($index, 'yftrzyryb_bz', val)"
            />
            <span v-else>{{ row.yftrzyryb_bz || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column
          v-if="props.isFormEdit"
          label="操作"
          width="76"
          align="center"
          fixed="right"
        >
          <template #default="{ $index }">
            <el-button
              type="danger"
              link
              size="small"
              class="print-none"
              @click="deletePersonnelRow($index)"
            >
              <el-icon aria-hidden="true"><Delete /></el-icon>
              <span>删除</span>
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use './laborSubcontractLayout.scss';
</style>
