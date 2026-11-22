<script setup lang="ts">
/**
 * 车辆维护记录弹窗（T-0025，/car/bmdefend）
 * 对照旧前端：src/views/car/message_maintenance/MsgMaintenance.vue:86-106,213-221,226-241
 * 分页契约：POST /car/manage/pageCarMaintain，请求体 { carId, pageSize, pageNo }，
 * 每页 5 条（旧 :186 recPageSize=5；注意分页参数名为 pageNo 而非 pageNum）
 */
import { computed, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageCarMaintainApi, type CarMaintainRecordItem } from '@/api/car-qual'
import {
  buildCarMaintainRecordQuery,
  formatMaintainType,
  withSerialNumbers
} from '../composables/carQualPure'
import { DEFAULT_CAR_MAINTAIN_RECORD_QUERY } from '../types'

const props = defineProps<{
  modelValue: boolean
  carId: number | string
  carNo: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 记录弹窗标题（对齐旧 :219：'【' + selCarNo + '】维护记录'） */
const recordTitle = computed(() => `【${props.carNo}】维护记录`)

const loading = ref(false)
const recList = ref<CarMaintainRecordItem[]>([])
const recTotal = ref(0)
const pageNo = ref(DEFAULT_CAR_MAINTAIN_RECORD_QUERY.pageNo)
const pageSize = ref(DEFAULT_CAR_MAINTAIN_RECORD_QUERY.pageSize)

async function loadRecords() {
  loading.value = true
  try {
    const res = await pageCarMaintainApi(
      buildCarMaintainRecordQuery(props.carId, { pageNo: pageNo.value, pageSize: pageSize.value })
    )
    recList.value = withSerialNumbers(res.list)
    recTotal.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  pageNo.value = params.pageSize !== pageSize.value ? 1 : params.pageNo
  pageSize.value = params.pageSize
  void loadRecords()
}

/** 打开时回到第 1 页并全量重置记录列表（铁律⑤；immediate 覆盖初始可见态） */
watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      pageNo.value = DEFAULT_CAR_MAINTAIN_RECORD_QUERY.pageNo
      pageSize.value = DEFAULT_CAR_MAINTAIN_RECORD_QUERY.pageSize
      recList.value = []
      recTotal.value = 0
      void loadRecords()
    }
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    :title="recordTitle"
    width="720px"
    :show-confirm="false"
    :show-cancel="false"
  >
    <OaTable
      :list="recList"
      :total="recTotal"
      :loading="loading"
      :page-no="pageNo"
      :page-size="pageSize"
      :page-sizes="[5]"
      row-key="serialNum"
      @pagination-change="handlePaginationChange"
    >
      <el-table-column prop="serialNum" label="序号" width="60" align="center" />
      <el-table-column label="维护类型" width="120" align="center">
        <template #default="{ row }">
          <span>{{ formatMaintainType(row.maintainType) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="maintainDate" label="维护时间" min-width="180" />
      <el-table-column prop="maintainFee" label="维护费用(元)" min-width="140" />
    </OaTable>
  </OaDialog>
</template>
