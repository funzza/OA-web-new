<script setup lang="ts">
/**
 * 选择用印弹窗（员工入职 / 员工合同签署共用）
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - 旧 StaffEntryApply.vue:397-408 / StaffContractSignApply.vue:264-275 以 is-embedded 模式
 *   内嵌 signatureManagement/SealSetting.vue，经 @selection-change 回传选中印章；
 * - 旧 SealSetting.vue:152-160,359-367 的 paramData（sealCode/sealName/sealType/ownershipOfSeal/state
 *   五个筛选项恒传，嵌入态 state 恒为空串）与分页 pageSize=10；
 * - 旧 SealSetting.vue:248-255 印章类别字典、:257-266 嵌入态展示列（隐藏 sealCode 列）。
 * 差异：旧嵌入表格无分页控件（仅展示前 10 条），此处补齐分页；请求契约零改动。
 */
import { computed, reactive, ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { pageSealSettingApi, type SealSettingItem } from '@/api/signature'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', items: SealSettingItem[]): void
  (e: 'cancel'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 旧 SealSetting.vue:248-255 印章类别字典 */
const SEAL_TYPE_OPTIONS: ReadonlyArray<{ value: number; text: string }> = [
  { value: 101, text: '企业-公章' },
  { value: 102, text: '企业-人事专用章' },
  { value: 103, text: '企业-合同专用章' },
  { value: 104, text: '企业-财务专用章' },
  { value: 105, text: '企业-其他章' },
  { value: 201, text: '法人章' }
]

const loading = ref(false)
const sealList = ref<SealSettingItem[]>([])
const total = ref(0)

/** 旧 SealSetting.vue:152-160 paramData 原样（嵌入态 state 恒空串，接口契约零改动） */
const params = reactive({
  pageNo: 1,
  pageSize: 10,
  sealCode: '',
  sealName: '',
  sealType: '' as number | string,
  ownershipOfSeal: '',
  state: ''
})

/** 多选集合：key 为 seqId（旧 SealSetting.vue:317-323 selectedItemsMap 同口径） */
const selectedMap = ref<Record<string, SealSettingItem>>({})

const selectedItems = computed<SealSettingItem[]>(() => Object.values(selectedMap.value))

/** el-table selection-change 回传：以 seqId 为键覆盖式更新 */
function onSelectionChange(rows: SealSettingItem[]) {
  selectedMap.value = Object.fromEntries(rows.map((row) => [String(row.seqId), row]))
}

function sealTypeName(sealType: unknown): string {
  const hit = SEAL_TYPE_OPTIONS.find((item) => String(item.value) === String(sealType))
  return hit ? hit.text : '未知类型'
}

function stateText(state: unknown): string {
  return String(state) === '1' ? '已启用' : '已停用'
}

async function fetchSealList() {
  loading.value = true
  try {
    const res = await pageSealSettingApi({ ...params })
    sealList.value = res?.list || []
    total.value = res?.total || 0
  } catch {
    sealList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  params.pageNo = 1
  fetchSealList()
}

function handleReset() {
  params.pageNo = 1
  params.sealCode = ''
  params.sealName = ''
  params.sealType = ''
  params.ownershipOfSeal = ''
  fetchSealList()
}

function onPageChange(page: number) {
  params.pageNo = page
  fetchSealList()
}

/** 旧 StaffEntryApply.vue:1007-1010 addSeal：打开时重置上次选择 */
function resetSelection() {
  selectedMap.value = {}
}

function onConfirm() {
  emit('confirm', selectedItems.value)
  visible.value = false
}

function onCancel() {
  emit('cancel')
  visible.value = false
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      params.pageNo = 1
      resetSelection()
      fetchSealList()
    }
  }
)
</script>

<template>
  <OaDialog
    v-model="visible"
    title="选择印章"
    width="760px"
    :append-to-body="false"
    :destroy-on-close="true"
    @confirm="onConfirm"
    @cancel="onCancel"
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
          v-for="item in SEAL_TYPE_OPTIONS"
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
      <el-table-column type="selection" width="50" align="center" :reserve-selection="true" />
      <el-table-column prop="sealName" label="印章名称" min-width="130" show-overflow-tooltip />
      <el-table-column label="印章类别" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ sealTypeName(row.sealType) }}</template>
      </el-table-column>
      <el-table-column
        prop="relevanceEntityName"
        label="关联主体"
        min-width="130"
        show-overflow-tooltip
      />
      <el-table-column prop="createManName" label="创建人" width="90" show-overflow-tooltip />
      <el-table-column prop="remark" label="备注" min-width="120" show-overflow-tooltip />
      <el-table-column label="状态" width="80" align="center">
        <template #default="{ row }">{{ stateText(row.state) }}</template>
      </el-table-column>
    </el-table>

    <div class="seal-pagination">
      <el-pagination
        v-model:current-page="params.pageNo"
        :page-size="params.pageSize"
        :total="total"
        layout="total, prev, pager, next"
        size="small"
        @current-change="onPageChange"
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
