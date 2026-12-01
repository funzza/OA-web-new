<script setup lang="ts">
/**
 * 劳务分包合同动态子表 2～3：甲方提供材料清单 & 甲方调拨材料清单
 * 对照旧前端 LaborSubcontract.vue:876-956、1159-1180、2960-2997。
 */
import { Delete, Plus } from '@element-plus/icons-vue'
import type {
  PartyASuppliedMaterialItem,
  PartyATransferredMaterialItem
} from '@/api/flow/contract-manage/labor-subcontract-types'

const props = defineProps<{
  suppliedItems: PartyASuppliedMaterialItem[]
  transferredItems: PartyATransferredMaterialItem[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'update:suppliedItems', next: PartyASuppliedMaterialItem[]): void
  (e: 'update:transferredItems', next: PartyATransferredMaterialItem[]): void
}>()

function addSuppliedRow(): void {
  emit('update:suppliedItems', [
    ...props.suppliedItems,
    {
      jftgclqd_index: props.suppliedItems.length + 1,
      jftgclqd_pz: '',
      jftgclqd_ggxh: '',
      jftgclqd_dw: '',
      jftgclqd_tzsl: '',
      jftgclqd_dj: '',
      jftgclqd_shxs: '',
      jftgclqd_bz: ''
    }
  ])
}

function deleteSuppliedRow(index: number): void {
  emit(
    'update:suppliedItems',
    props.suppliedItems
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, jftgclqd_index: idx + 1 }))
  )
}

function updateSuppliedCell(
  index: number,
  field: keyof PartyASuppliedMaterialItem,
  value: string
): void {
  emit(
    'update:suppliedItems',
    props.suppliedItems.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
  )
}

function addTransferredRow(): void {
  emit('update:transferredItems', [
    ...props.transferredItems,
    {
      jfdbclqd_index: props.transferredItems.length + 1,
      jfdbclqd_pz: '',
      jfdbclqd_ggxh: '',
      jfdbclqd_dw: '',
      jfdbclqd_tzsl: '',
      jfdbclqd_dj: '',
      jfdbclqd_bz: ''
    }
  ])
}

function deleteTransferredRow(index: number): void {
  emit(
    'update:transferredItems',
    props.transferredItems
      .filter((_, idx) => idx !== index)
      .map((item, idx) => ({ ...item, jfdbclqd_index: idx + 1 }))
  )
}

function updateTransferredCell(
  index: number,
  field: keyof PartyATransferredMaterialItem,
  value: string
): void {
  emit(
    'update:transferredItems',
    props.transferredItems.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
  )
}
</script>

<template>
  <div class="labor-section-stack">
    <!-- 附表 2：甲方提供材料清单 -->
    <div class="labor-table-block">
      <div class="labor-table-header">
        <h4 class="labor-table-title">甲方提供材料清单</h4>
        <el-button
          v-if="props.isFormEdit"
          type="primary"
          link
          size="small"
          class="print-none"
          @click="addSuppliedRow"
        >
          <el-icon aria-hidden="true"><Plus /></el-icon>
          <span>新增</span>
        </el-button>
      </div>

      <el-table
        :data="props.suppliedItems"
        border
        size="small"
        empty-text="没有数据"
        class="labor-table"
      >
        <el-table-column label="序号" width="58" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="品种" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_pz"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_pz', val)"
            />
            <span v-else>{{ row.jftgclqd_pz || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="规格型号" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_ggxh"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_ggxh', val)"
            />
            <span v-else>{{ row.jftgclqd_ggxh || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单位" width="90">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_dw"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_dw', val)"
            />
            <span v-else>{{ row.jftgclqd_dw || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="图纸数量" width="100">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_tzsl"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_tzsl', val)"
            />
            <span v-else>{{ row.jftgclqd_tzsl || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单价" width="96">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_dj"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_dj', val)"
            />
            <span v-else>{{ row.jftgclqd_dj || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="损耗系数" width="96">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_shxs"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_shxs', val)"
            />
            <span v-else>{{ row.jftgclqd_shxs || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="110">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jftgclqd_bz"
              size="small"
              @update:model-value="(val) => updateSuppliedCell($index, 'jftgclqd_bz', val)"
            />
            <span v-else>{{ row.jftgclqd_bz || '—' }}</span>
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
              @click="deleteSuppliedRow($index)"
            >
              <el-icon aria-hidden="true"><Delete /></el-icon>
              <span>删除</span>
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <!-- 附表 3：甲方调拨材料清单 -->
    <div class="labor-table-block">
      <div class="labor-table-header">
        <h4 class="labor-table-title">甲方调拨材料清单</h4>
        <el-button
          v-if="props.isFormEdit"
          type="primary"
          link
          size="small"
          class="print-none"
          @click="addTransferredRow"
        >
          <el-icon aria-hidden="true"><Plus /></el-icon>
          <span>新增</span>
        </el-button>
      </div>

      <el-table
        :data="props.transferredItems"
        border
        size="small"
        empty-text="没有数据"
        class="labor-table"
      >
        <el-table-column label="序号" width="58" align="center">
          <template #default="{ $index }">{{ $index + 1 }}</template>
        </el-table-column>
        <el-table-column label="品种" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_pz"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_pz', val)"
            />
            <span v-else>{{ row.jfdbclqd_pz || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="规格型号" min-width="140">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_ggxh"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_ggxh', val)"
            />
            <span v-else>{{ row.jfdbclqd_ggxh || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单位" width="90">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_dw"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_dw', val)"
            />
            <span v-else>{{ row.jfdbclqd_dw || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="图纸数量" width="100">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_tzsl"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_tzsl', val)"
            />
            <span v-else>{{ row.jfdbclqd_tzsl || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="单价" width="96">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_dj"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_dj', val)"
            />
            <span v-else>{{ row.jfdbclqd_dj || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="110">
          <template #default="{ row, $index }">
            <el-input
              v-if="props.isFormEdit"
              :model-value="row.jfdbclqd_bz"
              size="small"
              @update:model-value="(val) => updateTransferredCell($index, 'jfdbclqd_bz', val)"
            />
            <span v-else>{{ row.jfdbclqd_bz || '—' }}</span>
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
              @click="deleteTransferredRow($index)"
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
