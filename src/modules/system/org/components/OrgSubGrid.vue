<script setup lang="ts">
/**
 * 下属机构分页列表（T-0014）
 * 对照旧前端：src/views/system/org/OrgGrid.vue
 * upOrgId 规则：选中机构为企业（orgType == 1）时传 ''，否则传 orgId（旧 OrgGrid.vue:243）；
 * 未选中机构时不发请求且禁用全部操作（旧 isEnabled 语义，OrgGrid.vue:171-178,213-217）
 */
import { computed, reactive, ref, watch } from 'vue'
import { Plus, Refresh } from '@element-plus/icons-vue'
import OaTable from '@/components/table/OaTable.vue'
import { pageOrgApi, type OrgPageItem } from '@/api/sys/org'
import { getOrgTypeLabel } from '../composables/orgPure'
import { ORG_STATE_VALID } from '../types'

const props = defineProps<{
  /** 当前选中机构（机构树节点深拷贝） */
  selectedOrg: Record<string, unknown> | null
  /** 下属机构类型：2 分部 / 3 部门 */
  subType: 2 | 3
  /** 选中机构是否与当前登录用户同企业 */
  entMatch: boolean
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'edit', row: OrgPageItem): void
  (e: 'delete', row: OrgPageItem): void
}>()

/** 查询条件（对齐旧 OrgGrid.vue:75-83 paramData 初值） */
const query = reactive({
  pageNo: 1,
  pageSize: 10,
  upOrgId: '' as number | string,
  deleteMark: 0,
  orgName: '',
  orgType: props.subType as number,
  state: '1'
})

const list = ref<OrgPageItem[]>([])
const total = ref(0)
const loading = ref(false)

/** 未选中机构或非同企业时禁用添加/刷新/编辑/删除 */
const actionDisabled = computed<boolean>(() => !props.entMatch || !props.selectedOrg?.orgId)

/** 加载下属机构分页 */
async function loadData() {
  // 未选中机构时不发请求（旧 isEnabled 语义，防止空查）
  if (!props.selectedOrg?.orgId) {
    list.value = []
    total.value = 0
    return
  }
  loading.value = true
  try {
    const res = await pageOrgApi({
      ...query,
      upOrgId:
        Number(props.selectedOrg?.orgType) === 1
          ? ''
          : (props.selectedOrg?.orgId as number | string),
      orgType: props.subType
    })
    list.value = res.list || []
    total.value = res.total || 0
  } catch {
    list.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/** 选中机构变化：回到第 1 页并重新加载（旧 OrgGrid.vue:196-203） */
watch(
  () => props.selectedOrg,
  () => {
    query.pageNo = 1
    loadData()
  },
  { immediate: true }
)

/** 下属类型切换（分部/部门）：回到第 1 页并重新加载（旧 OrgGrid.vue:205-211） */
watch(
  () => props.subType,
  () => {
    query.orgType = props.subType
    query.pageNo = 1
    loadData()
  }
)

function onPaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageNo
  query.pageSize = params.pageSize
  loadData()
}

defineExpose({ reload: loadData })
</script>

<template>
  <OaTable
    :list="list"
    :total="total"
    :loading="loading"
    :page-no="query.pageNo"
    :page-size="query.pageSize"
    row-key="orgId"
    @pagination-change="onPaginationChange"
  >
    <template #toolbar-left>
      <div class="panel-toolbar">
        <el-button type="primary" :icon="Plus" :disabled="actionDisabled" @click="emit('add')">
          添加
        </el-button>
        <el-button type="success" :icon="Refresh" :disabled="actionDisabled" @click="loadData">
          刷新
        </el-button>
      </div>
    </template>

    <el-table-column prop="fullName" label="机构全称" min-width="150" show-overflow-tooltip />
    <el-table-column prop="shortName" label="简称" min-width="110" show-overflow-tooltip />
    <el-table-column prop="orgType" label="机构类型" width="100">
      <template #default="{ row }">
        <span>{{ getOrgTypeLabel(row.orgType) }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="orgManName" label="机构负责人" min-width="110" show-overflow-tooltip />
    <el-table-column prop="orgLeaderName" label="机构领导" min-width="110" show-overflow-tooltip />
    <el-table-column prop="jobStaffNum" label="在职人数" width="100" />
    <el-table-column prop="state" label="状态" width="90">
      <template #default="{ row }">
        <el-tag v-if="Number(row.state) === ORG_STATE_VALID" type="success">有效</el-tag>
        <el-tag v-else-if="Number(row.state) === 0" type="danger">无效</el-tag>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column prop="sort" label="排序" width="80" />
    <el-table-column label="操作" width="140" fixed="right">
      <template #default="{ row }">
        <div class="row-actions">
          <el-button
            link
            type="primary"
            :disabled="actionDisabled"
            @click="emit('edit', row as OrgPageItem)"
          >
            编辑
          </el-button>
          <el-button
            link
            type="danger"
            :disabled="actionDisabled"
            @click="emit('delete', row as OrgPageItem)"
          >
            删除
          </el-button>
        </div>
      </template>
    </el-table-column>
  </OaTable>
</template>

<style scoped lang="scss">
.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
