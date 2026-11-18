<script setup lang="ts">
/**
 * 选择签章主体弹窗（T-0029，印章设置页「关联签章主体」）
 * 对照旧前端：src/views/signatureManagement/SealSetting.vue:133-144,410-422 内嵌 EntitySetting 的选人形态
 * 行为对齐：旧版内嵌实体组件以 seal-state=1 传入，但 EntitySetting 未声明该 prop（死属性），
 * 故主体列表实际不做启用状态过滤；新实现同样不过滤，接口参数与旧一致（pageNo=1/pageSize=10）
 * 交互对齐：旧版点击行单选（onRowClicked → selectedItem），确定后由父组件回填 relevanceEntity
 * 组件模式：单选表格 + radio 列对齐仓库通用选人弹窗 OaStaffPickerDialog.vue:288-313
 */
import { computed, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { pageEntitySettingApi, type EntitySettingItem } from '@/api/signature'
import { formatEnableState, isValidSeqId } from '../composables/signaturePure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
  }>(),
  {}
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', seqId: number | string): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

const loading = ref(false)
const entityList = ref<EntitySettingItem[]>([])
const selectedSeqId = ref<number | string | null>(null)

/** 打开时加载主体列表（对齐旧内嵌 EntitySetting created 时 getData） */
watch(
  () => props.modelValue,
  (opened) => {
    if (!opened) return
    selectedSeqId.value = null
    void loadData()
  },
  { immediate: true }
)

async function loadData() {
  loading.value = true
  try {
    const res = await pageEntitySettingApi({ pageNo: 1, pageSize: 10 })
    entityList.value = res.list || []
  } finally {
    loading.value = false
  }
}

/** 行点选（单选，对齐旧 onRowClicked/updateSelection 语义）
 *  铁律④：主体 seqId 为包装类型 Long，空串/null 不入选中态，避免空串通过确认守卫被回传 */
function selectRow(row: EntitySettingItem) {
  selectedSeqId.value = isValidSeqId(row.seqId) ? row.seqId : null
}

/** 表格行点击（与 radio 列同一单选语义） */
function handleRowClick(row: EntitySettingItem) {
  selectRow(row)
}

/** 确定：回传选中主体 seqId；未选中时不动作（对齐 OaStaffPickerDialog onConfirm 守卫） */
function handleConfirm() {
  const selected = selectedSeqId.value
  if (!isValidSeqId(selected)) return
  emit('confirm', selected)
  visible.value = false
}
</script>

<template>
  <OaDialog v-model="visible" title="选择签章主体" width="720px" @confirm="handleConfirm">
    <el-table
      v-loading="loading"
      :data="entityList"
      row-key="seqId"
      border
      height="300"
      class="entity-picker-table"
      @row-click="handleRowClick"
    >
      <el-table-column width="55" align="center">
        <template #default="{ row }">
          <el-radio
            :model-value="row.seqId === selectedSeqId"
            :label="true"
            @click.stop="selectRow(row)"
          >
            <span />
          </el-radio>
        </template>
      </el-table-column>
      <el-table-column prop="orgName" label="主体名称" min-width="150" show-overflow-tooltip />
      <el-table-column prop="transactorName" label="经办人" min-width="110" show-overflow-tooltip />
      <el-table-column
        prop="transactorPhone"
        label="经办人电话"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="entryManName" label="录入人" min-width="110" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="130" show-overflow-tooltip />
      <el-table-column label="状态" min-width="90" align="center">
        <template #default="{ row }">
          <span>{{ formatEnableState(row.state) }}</span>
        </template>
      </el-table-column>
    </el-table>
  </OaDialog>
</template>
