<script setup lang="ts">
/**
 * 当前机构详情单行表格（T-0014，落实 LI-071）
 * 对照旧前端：src/views/system/org/OrgInfo.vue
 * LI-071：未选中机构（orgId 为空）时不发起 /sm/org/info 请求，
 *          修复旧 OrgInfo.vue:177-180,205 以 orgId=undefined 请求的问题；
 *          企业/分部/部门节点均展示详情（旧 Index.vue:29-31 导致企业节点右侧空白）
 */
import { computed, ref, watch } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import { getOrgInfoApi, type OrgInfoItem } from '@/api/sys/org'
import { getOrgTypeLabel, toStateFlag } from '../composables/orgPure'
import { ORG_STATE_VALID, type SelectedOrgNode } from '../types'

const props = defineProps<{
  /** 当前选中机构（机构树节点深拷贝） */
  org: SelectedOrgNode | null
  /** 选中机构是否与当前登录用户同企业 */
  entMatch: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', row: OrgInfoItem): void
  (e: 'toggle-state', row: OrgInfoItem, state: 0 | 1): void
}>()

const orgInfo = ref<OrgInfoItem | null>(null)
const loading = ref(false)

/** 空态文案：未选中机构提示选择，已选中但无数据提示暂无数据 */
const emptyText = computed<string>(() => (props.org?.orgId ? '暂无数据' : '请选择机构'))

/** 加载机构详情：orgId 为空时绝不发请求（LI-071） */
async function loadData() {
  const orgId = props.org?.orgId
  if (!orgId) {
    orgInfo.value = null
    return
  }
  loading.value = true
  try {
    orgInfo.value = await getOrgInfoApi(orgId)
  } catch {
    orgInfo.value = null
  } finally {
    loading.value = false
  }
}

watch(
  () => props.org?.orgId,
  () => {
    loadData()
  },
  { immediate: true }
)

defineExpose({ reload: loadData })
</script>

<template>
  <OaTable
    :list="orgInfo ? [orgInfo] : []"
    :loading="loading"
    :empty-text="emptyText"
    :show-pagination="false"
    row-key="orgId"
  >
    <el-table-column prop="fullName" label="机构全称" min-width="150" show-overflow-tooltip />
    <el-table-column prop="shortName" label="简称" min-width="110" show-overflow-tooltip />
    <el-table-column prop="orgType" label="机构类型" width="100">
      <template #default="{ row }">
        <span>{{ getOrgTypeLabel(row.orgType) }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="orgManName" label="负责人" min-width="110" show-overflow-tooltip />
    <el-table-column prop="orgLeaderName" label="分管领导" min-width="110" show-overflow-tooltip />
    <el-table-column prop="jobStaffNum" label="在职人数" width="100" />
    <el-table-column prop="state" label="状态" width="90">
      <template #default="{ row }">
        <el-tag v-if="toStateFlag(row.state) === ORG_STATE_VALID" type="success">有效</el-tag>
        <el-tag v-else-if="toStateFlag(row.state) === 0" type="danger">无效</el-tag>
        <span v-else>-</span>
      </template>
    </el-table-column>
    <el-table-column prop="sort" label="排序" width="80" />
    <el-table-column label="操作" width="150" fixed="right">
      <template #default="{ row }">
        <div class="row-actions">
          <el-button
            link
            type="primary"
            :disabled="!entMatch"
            @click="emit('edit', row as OrgInfoItem)"
          >
            编辑
          </el-button>
          <el-button
            v-if="toStateFlag(row.state) === ORG_STATE_VALID"
            link
            type="warning"
            :disabled="!entMatch"
            @click="emit('toggle-state', row as OrgInfoItem, 0)"
          >
            停用
          </el-button>
          <el-button
            v-else
            link
            type="success"
            :disabled="!entMatch"
            @click="emit('toggle-state', row as OrgInfoItem, 1)"
          >
            启用
          </el-button>
        </div>
      </template>
    </el-table-column>
  </OaTable>
</template>

<style scoped lang="scss">
.row-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
