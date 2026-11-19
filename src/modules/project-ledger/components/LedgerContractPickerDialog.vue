<script setup lang="ts">
/**
 * 台账选合同弹窗（任务卡 T-0033，模块内共用）
 * 对照旧前端（基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95）：
 * - src/views/project/show/ProjectContractList.vue:1-277（弹窗结构、懒加载、单选语义、分页）
 * 接口：POST /project/contract/getContractWindow（响应 data 包一层 pageInfo，与台账分页不同）
 */
import { computed, reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageContractWindowApi } from '@/api/project/ledger'
import type { ContractWindowItem, ContractWindowParams } from '@/api/project/ledgerTypes'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 关联项目 ID（旧 props.projectId，懒加载时带入查询） */
    projectId?: string | number
    /** 已选合同 ID（旧 props.contractId，用于回显勾选） */
    contractId?: string | number
  }>(),
  { projectId: '', contractId: '' }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'ok', row: ContractWindowItem): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 查询参数（旧 ProjectContractList.vue:173-182 的 param，pageSize 固定 5；后端仅用 projectId/contractName） */
const param = reactive<ContractWindowParams>({
  projectId: '',
  contractName: '',
  pageNo: 1,
  pageSize: 5
})

const contractList = ref<ContractWindowItem[]>([])
const total = ref(0)
const loading = ref(false)
const currRow = ref<ContractWindowItem | null>(null)

/** 分页查询项目合同（旧 getList，响应取 res.data.pageInfo） */
async function loadList() {
  loading.value = true
  try {
    const res = await pageContractWindowApi(param)
    contractList.value = res.pageInfo?.list || []
    total.value = res.pageInfo?.total || 0
    if (props.contractId !== '' && props.contractId !== null && props.contractId !== undefined) {
      const matched = contractList.value.find(
        (item) => String(item.contractId) === String(props.contractId)
      )
      currRow.value = matched || null
    }
  } finally {
    loading.value = false
  }
}

function onSearch() {
  param.pageNo = 1
  void loadList()
}

function onPaginationChange(params: { pageNo: number; pageSize: number }) {
  param.pageNo = params.pageNo
  param.pageSize = params.pageSize
  void loadList()
}

/** 单选互斥（旧 checkedChange/rowClicked） */
function selectRow(row: unknown) {
  currRow.value = row as ContractWindowItem
}

function onConfirm() {
  if (!currRow.value) return
  emit('ok', currRow.value)
  visible.value = false
}

function onCancel() {
  emit('cancel')
  visible.value = false
}

// 旧懒加载语义：父组件打开弹窗时先带入 projectId 再请求（ProjectContractList.vue:191-201）
// 缺陷 5：重开时重置 contractName/pageNo，防止上次筛选条件与页码残留
watch(
  () => props.modelValue,
  (val) => {
    if (!val) return
    param.projectId = props.projectId
    param.contractName = ''
    param.pageNo = 1
    currRow.value = null
    void loadList()
  },
  { immediate: true }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    title="选择合同"
    width="760px"
    :show-cancel="true"
    @confirm="onConfirm"
    @cancel="onCancel"
  >
    <div class="ledger-picker">
      <div class="ledger-picker__filter">
        <el-input
          v-model="param.contractName"
          placeholder="请输入合同名称"
          clearable
          class="picker-input"
          @keyup.enter="onSearch"
        />
        <el-button type="primary" @click="onSearch">搜索</el-button>
      </div>

      <OaTable
        :list="contractList"
        :total="total"
        :loading="loading"
        :page-no="param.pageNo"
        :page-size="param.pageSize"
        :page-sizes="[5]"
        row-key="contractId"
        @pagination-change="onPaginationChange"
        @row-click="selectRow"
      >
        <el-table-column label="勾选" width="56" align="center">
          <template #default="{ row }">
            <el-radio
              :model-value="
                currRow !== null && String(currRow.contractId) === String(row.contractId)
              "
              :value="true"
              @change="selectRow(row)"
            >
              <span />
            </el-radio>
          </template>
        </el-table-column>
        <el-table-column prop="contractNo" label="合同编号" min-width="160" show-overflow-tooltip />
        <el-table-column
          prop="contractName"
          label="合同名称"
          min-width="200"
          show-overflow-tooltip
        />
        <el-table-column prop="signatory" label="签约人" min-width="120" show-overflow-tooltip />
        <el-table-column prop="contractPrice" label="合同暂估价(元)" min-width="140" />
      </OaTable>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.ledger-picker {
  &__filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
  }
}

.picker-input {
  width: 220px;
}
</style>
