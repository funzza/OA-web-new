<script setup lang="ts">
/**
 * 员工管理页（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/Staff.vue（左侧机构树 + 右侧员工面板 + 详细信息页签 + 员工编辑弹窗）
 * 落实 LI-093：④ 切换员工前先清空详情/附件/三类经历残留数据（旧 :1255-1264 未清空）。
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import OaOrgTree from '@/components/org/OaOrgTree.vue'
import type { OrgTreeNode } from '@/api/sys/org'
import StaffGridPanel from '../components/StaffGridPanel.vue'
import StaffEditDialog from '../components/StaffEditDialog.vue'
import StaffDetailPanel from '../components/StaffDetailPanel.vue'
import { useStaffBase } from '../composables/useStaffBase'
import { useStaffDetail } from '../composables/useStaffDetail'
import type { PartTimeRowModel, StaffFormModel } from '../types'

const staffBase = useStaffBase()
const staffDetail = useStaffDetail()

/** 左侧机构树实例（用于首屏自动展开一级部门，告别 90% 留白） */
const orgTreeRef = ref<InstanceType<typeof OaOrgTree> | null>(null)
/** 员工列表面板实例（取其 expose 的 tableRef，供批量操作后清空勾选） */
const staffGridPanelRef = ref<InstanceType<typeof StaffGridPanel> | null>(null)

/** 机构树加载完成后默认展开根节点，展示一级部门列表 */
async function handleOrgTreeLoaded(tree: OrgTreeNode[]): Promise<void> {
  if (!Array.isArray(tree) || tree.length === 0) return
  await nextTick()
  const elTree = orgTreeRef.value?.elTreeRef
  if (!elTree) return
  for (const root of tree) {
    if (root.orgId === undefined || root.orgId === null) continue
    const node = elTree.getNode(root.orgId)
    if (node && !node.expanded) {
      node.expand(undefined, false)
    }
  }
}

/** 页签：基本信息 / 详细信息【姓名】 */
const activeTab = ref('base')
const personInfoTitle = computed(() =>
  staffBase.selectedStaff.value
    ? `详细信息【${staffBase.selectedStaff.value.staffName}】`
    : '个人信息'
)

/** 只显示有效员工复选框（勾选 state=1，否则 ''） */
const onlyValid = computed({
  get: () => String(staffBase.query.state) === '1',
  set: (val: boolean) => {
    staffBase.query.state = val ? 1 : ''
  }
})

const staffName = computed({
  get: () => staffBase.query.staffName,
  set: (val: string) => {
    staffBase.query.staffName = val
  }
})

const stationName = computed({
  get: () => staffBase.query.stationName,
  set: (val: string) => {
    staffBase.query.stationName = val
  }
})

/** 员工行点击：先整体重置再加载（LI-093 ④） */
watch(
  () => staffBase.selectedStaff.value,
  (row) => {
    if (!row) {
      staffDetail.resetDetailData()
      return
    }
    staffDetail.resetDetailData()
    const staffId = row.staffId
    staffDetail.loadDetail(staffId)
    staffDetail.loadStaffFile(staffId)
    staffDetail.loadPrecvs(staffId)
    staffDetail.loadProjects(staffId)
    staffDetail.loadEducations(staffId)
  }
)

/** 编辑弹窗：职务/岗位下拉联动 */
function handlePostChange(index: number | undefined, postId: number | string) {
  staffBase.loadStationsByPost(postId, index)
}

/** 编辑弹窗：兼职行增删后重建岗位下拉缓存 */
function handleReloadPartTime(rows: PartTimeRowModel[]) {
  Object.keys(staffBase.partTimeStationList.value).forEach((key) => {
    delete staffBase.partTimeStationList.value[Number(key)]
  })
  rows.forEach((row, index) => {
    if (row.postId) {
      staffBase.loadStationsByPost(row.postId, index)
    }
  })
}

/** 员工保存 */
async function handleStaffSubmit(params: {
  form: StaffFormModel
  partTimeInfoList: PartTimeRowModel[]
}) {
  await staffBase.handleSubmit(params)
}

onMounted(() => {
  // 员工列表子组件 expose 的 tableRef 交给 useStaffBase，保证批量操作后 clearSelection() 真正生效
  staffBase.tableRef.value = staffGridPanelRef.value?.tableRef ?? null
  staffBase.init()
})
</script>

<template>
  <div class="crm-staff-view">
    <div class="staff-layout">
      <div class="staff-tree-side">
        <OaOrgTree
          ref="orgTreeRef"
          :exclude-virtual="true"
          :show-state-switch="false"
          @loaded="handleOrgTreeLoaded"
          @node-click="staffBase.handleOrgNodeClick"
        />
      </div>

      <div class="staff-main-side">
        <el-tabs v-model="activeTab" class="staff-tabs">
          <el-tab-pane label="基本信息" name="base">
            <StaffGridPanel
              ref="staffGridPanelRef"
              :list="staffBase.list.value"
              :total="staffBase.total.value"
              :loading="staffBase.loading.value"
              :error="staffBase.loadError.value"
              :page-no="staffBase.query.pageNo"
              :page-size="staffBase.query.pageSize"
              :staff-name="staffName"
              :station-name="stationName"
              :only-valid="onlyValid"
              :selected-rows="staffBase.selectedRows.value"
              :cross-enterprise="staffBase.crossEnterprise.value"
              :selected-staff-id="staffBase.selectedStaff.value?.staffId ?? ''"
              @update:staff-name="(val) => (staffName = val)"
              @update:station-name="(val) => (stationName = val)"
              @update:only-valid="(val) => (onlyValid = val)"
              @search="staffBase.handleSearch"
              @reset="staffBase.handleReset"
              @add="staffBase.handleAdd"
              @edit="staffBase.handleEdit"
              @delete="staffBase.handleDelete"
              @enable="staffBase.handleEnable"
              @disable="staffBase.handleDisable"
              @batch="(op) => staffBase.handleBatch(op)"
              @row-click="staffBase.handleStaffRowClick"
              @selection-change="staffBase.handleSelectionChange"
              @pagination-change="staffBase.handlePaginationChange"
              @retry="staffBase.loadData"
            />
          </el-tab-pane>
          <el-tab-pane
            :label="personInfoTitle"
            name="detail"
            :disabled="!staffBase.selectedStaff.value"
          >
            <StaffDetailPanel
              :detail-form="staffDetail.detailForm"
              :detail-loading="staffDetail.detailLoading.value"
              :attach-type-items="staffDetail.attachTypeItems.value"
              :used-attach-types="staffDetail.usedAttachTypes.value"
              :attachs="staffDetail.attachs.value"
              :precvs="staffDetail.precvs.value"
              :projects="staffDetail.projects.value"
              :educations="staffDetail.educations.value"
              :precv-form="staffDetail.precvForm"
              :project-form="staffDetail.projectForm"
              :edu-form="staffDetail.eduForm"
              :education-items="staffDetail.educationItems.value"
              :experience-dialog-visible="staffDetail.experienceDialogVisible.value"
              :experience-mode="staffDetail.experienceMode.value"
              @save-detail="staffDetail.saveDetail"
              @add-types="staffDetail.addAttachTypes"
              @update-attachs="staffDetail.updateAttachsOfType"
              @save-attachments="staffDetail.saveAttachments"
              @experience-add="staffDetail.openExperienceDialog"
              @experience-edit="(mode, index) => staffDetail.openExperienceDialog(mode, index)"
              @experience-delete="staffDetail.deleteExperience"
              @experience-save="staffDetail.saveExperience"
              @experience-confirm="staffDetail.submitExperienceDialog"
              @update:experience-dialog-visible="
                (val) => (staffDetail.experienceDialogVisible.value = val)
              "
            />
          </el-tab-pane>
        </el-tabs>
      </div>
    </div>

    <StaffEditDialog
      v-model="staffBase.dialogVisible.value"
      :editing-row="staffBase.editingRow.value"
      :state-list="staffBase.stateList.value"
      :duty-list="staffBase.dutyList.value"
      :station-list="staffBase.stationList.value"
      :part-time-station-list="staffBase.partTimeStationList.value"
      :selected-org-id="staffBase.selectedOrg.value.orgId"
      @submit="handleStaffSubmit"
      @post-change="handlePostChange"
      @reload-part-time="handleReloadPartTime"
    />
  </div>
</template>

<style scoped lang="scss">
.crm-staff-view {
  height: 100%;
}

.staff-layout {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 16px;
  align-items: start;
  height: 100%;
}

.staff-tree-side {
  height: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  overflow: hidden;
  background-color: var(--card);
}

.staff-main-side {
  min-width: 0;
  height: 100%;
}

.staff-tabs {
  height: 100%;

  :deep(.el-tabs__content) {
    padding-top: 8px;
    height: calc(100% - 40px);
    overflow-y: auto;
  }
}

@media (max-width: 992px) {
  .staff-layout {
    grid-template-columns: 1fr;
  }

  .staff-tree-side {
    height: 320px;
  }
}
</style>
