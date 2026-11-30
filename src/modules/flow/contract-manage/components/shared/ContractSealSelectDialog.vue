<script setup lang="ts">
/**
 * 合同流程电子签章选择弹窗（T-0099 共享组件）
 * 复用 pageSealSettingApi（POST /sealSetting/pageList），默认仅查询启用态印章（sealState = 1），
 * 每次打开通过 createInitialParams() 全量重置筛选条件与多选状态，严禁跨次残留。
 */
import { computed, reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { pageSealSettingApi, type SealSettingItem } from '@/api/signature'
import { CONTRACT_SEAL_TYPE_OPTIONS } from '../../types'
import { hasNonEmptyValue } from '../../utils/contractManagePure'

interface SealFilterForm {
  pageNo: number
  pageSize: number
  sealCode: string
  sealName: string
  sealType: number | string
  ownershipOfSeal: string
  state: number | string
}

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 印章状态筛选（旧 ContractCachetApplyNew.vue:432 & AlterationOfContract.vue:276 均传 1） */
    sealState?: number | string
  }>(),
  {
    sealState: 1
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', items: SealSettingItem[]): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

function createInitialParams(): SealFilterForm {
  return {
    pageNo: 1,
    pageSize: 10,
    sealCode: '',
    sealName: '',
    sealType: '',
    ownershipOfSeal: '',
    state: props.sealState
  }
}

const loading = ref(false)
const sealList = ref<SealSettingItem[]>([])
const total = ref(0)
const params = reactive<SealFilterForm>(createInitialParams())
const selectedItems = ref<SealSettingItem[]>([])

function sealTypeLabel(sealType: number | string | undefined): string {
  if (!hasNonEmptyValue(sealType)) return '未知类型'
  const hit = CONTRACT_SEAL_TYPE_OPTIONS.find((item) => String(item.value) === String(sealType))
  return hit ? hit.text : '未知类型'
}

function sealStateLabel(state: number | string | undefined): string {
  return String(state) === '1' ? '已启用' : '已停用'
}

function onSelectionChange(rows: SealSettingItem[]) {
  selectedItems.value = rows
}

async function fetchSealList() {
  loading.value = true
  try {
    const res = await pageSealSettingApi({
      pageNo: params.pageNo,
      pageSize: params.pageSize,
      sealCode: params.sealCode,
      sealName: params.sealName,
      sealType: params.sealType,
      ownershipOfSeal: params.ownershipOfSeal,
      state: params.state
    })
    sealList.value = Array.isArray(res?.list) ? res.list : []
    total.value = typeof res?.total === 'number' ? res.total : 0
  } catch {
    sealList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function resetAllState() {
  Object.assign(params, createInitialParams())
  selectedItems.value = []
}

function handleSearch() {
  params.pageNo = 1
  void fetchSealList()
}

function handleReset() {
  Object.assign(params, createInitialParams())
  void fetchSealList()
}

function handlePageChange(page: number) {
  params.pageNo = page
  void fetchSealList()
}

function handleConfirm() {
  emit('confirm', [...selectedItems.value])
  visible.value = false
}

function handleCancel() {
  emit('cancel')
  visible.value = false
}

watch(
  () => props.modelValue,
  (opened) => {
    if (opened) {
      resetAllState()
      void fetchSealList()
    }
  }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    title="选择印章"
    width="780px"
    :destroy-on-close="true"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div class="seal-filter-bar">
      <el-input
        v-model.trim="params.sealCode"
        placeholder="印章编号"
        clearable
        class="filter-input"
      />
      <el-input
        v-model.trim="params.sealName"
        placeholder="印章名称"
        clearable
        class="filter-input"
      />
      <el-select v-model="params.sealType" placeholder="印章类别" clearable class="filter-select">
        <el-option
          v-for="item in CONTRACT_SEAL_TYPE_OPTIONS"
          :key="item.value"
          :label="item.text"
          :value="item.value"
        />
      </el-select>
      <el-input
        v-model.trim="params.ownershipOfSeal"
        placeholder="所属公司/项目"
        clearable
        class="filter-input"
      />
      <el-button type="primary" @click="handleSearch">查询</el-button>
      <el-button @click="handleReset">重置</el-button>
    </div>

    <el-table
      v-loading="loading"
      :data="sealList"
      row-key="seqId"
      border
      size="small"
      class="seal-table"
      @selection-change="onSelectionChange"
    >
      <el-table-column type="selection" width="48" align="center" :reserve-selection="true" />
      <el-table-column prop="sealName" label="印章名称" min-width="140" show-overflow-tooltip />
      <el-table-column label="印章类别" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">{{ sealTypeLabel(row.sealType) }}</template>
      </el-table-column>
      <el-table-column
        prop="relevanceEntityName"
        label="关联主体"
        min-width="140"
        show-overflow-tooltip
      />
      <el-table-column prop="createManName" label="创建人" width="90" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="120" show-overflow-tooltip />
      <el-table-column label="状态" width="80" align="center">
        <template #default="{ row }">{{ sealStateLabel(row.state) }}</template>
      </el-table-column>
    </el-table>

    <div class="seal-pagination">
      <el-pagination
        v-model:current-page="params.pageNo"
        :page-size="params.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="handlePageChange"
      />
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.seal-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;

  .filter-input {
    width: 150px;
  }

  .filter-select {
    width: 160px;
  }
}

.seal-table {
  width: 100%;
}

.seal-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
