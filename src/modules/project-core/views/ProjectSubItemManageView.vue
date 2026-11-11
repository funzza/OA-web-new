<script setup lang="ts">
/**
 * 项目详情分项管理（/project/detailProjectEdit，任务卡 T-0032）
 * 对照旧前端 projectEdit.vue:1-119。
 */
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import SubItemBasicInfo from '../components/subitem/SubItemBasicInfo.vue'
import SubItemCostWorkTable from '../components/subitem/SubItemCostWorkTable.vue'
import SubItemBillOfMaterials from '../components/subitem/SubItemBillOfMaterials.vue'
import SubItemContract from '../components/subitem/SubItemContract.vue'
import SubItemSummaryTables from '../components/subitem/SubItemSummaryTables.vue'

const route = useRoute()
const activeTab = ref('BasicInfo')
const projectId = computed(() => {
  const value = route.query.projectId
  return typeof value === 'string' ? value : ''
})
const readonly = computed(() => route.query.readMode === '0')

const tabComponents = {
  BasicInfo: SubItemBasicInfo,
  CostAndWorkTable: SubItemCostWorkTable,
  BillOfMaterials: SubItemBillOfMaterials,
  Contract: SubItemContract,
  UpStreamCost: SubItemSummaryTables,
  DownStreamCost: SubItemSummaryTables,
  LegalCase: SubItemSummaryTables
} as const

const currentComponent = computed(
  () => tabComponents[activeTab.value as keyof typeof tabComponents]
)
const summaryKind = computed(() => {
  if (activeTab.value === 'UpStreamCost') return 'upstream'
  if (activeTab.value === 'DownStreamCost') return 'downstream'
  return 'legal'
})
</script>

<template>
  <el-card class="subitem-manage-view">
    <el-tabs v-model="activeTab">
      <el-tab-pane label="基本信息" name="BasicInfo" />
      <el-tab-pane label="成本/工作量清单" name="CostAndWorkTable" />
      <el-tab-pane label="材料清单" name="BillOfMaterials" />
      <el-tab-pane label="合同列表" name="Contract" />
      <el-tab-pane label="对上成本数据" name="UpStreamCost" />
      <el-tab-pane label="对下成本数据" name="DownStreamCost" />
      <el-tab-pane label="法务详情" name="LegalCase" />
    </el-tabs>
    <component
      :is="currentComponent"
      :project-id="projectId"
      :readonly="readonly"
      :kind="summaryKind"
    />
  </el-card>
</template>

<style scoped lang="scss">
.subitem-manage-view {
  min-height: 400px;
}
</style>
