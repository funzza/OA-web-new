<script setup lang="ts">
/**
 * 角色用户「配置角色」弹窗（T-0015）
 * 对照旧前端：src/views/system/role_user/Index.vue:100-136,353-404（添加角色弹窗）
 * LI-074：角色分页与页码跳转绑定角色分页自身（修复旧代码误绑外层用户表总页数的问题）
 * 说明：本组件为控制单文件 ≤400 行硬门禁（D18）的抽取件，属任务卡文件清单外的必要新增
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaTable from '@/components/table/OaTable.vue'
import {
  pageRoleApi,
  saveUserRoleApi,
  type RoleItem,
  type UserRoleItem
} from '@/api/system/roleAuth'
import { joinIds } from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    /** 单行配置的目标用户 */
    user: UserRoleItem | null
    /** 批量配置的目标用户 ID 列表（非空时优先生效） */
    batchUserIds?: Array<number | string>
  }>(),
  {
    user: null,
    batchUserIds: () => []
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const loading = ref(false)
const saving = ref(false)
const roleList = ref<RoleItem[]>([])
const total = ref(0)
const selectedRoles = ref<RoleItem[]>([])

/** 角色查询参数（对齐旧 role_user/Index.vue:156-161 的 roleParamData） */
const query = reactive({
  pageNo: 1,
  pageSize: 10,
  roleName: ''
})

/** 待配置用户提示文案 */
const targetText = ref('')

async function loadData() {
  loading.value = true
  try {
    const res = await pageRoleApi({
      pageNo: query.pageNo,
      pageSize: query.pageSize,
      entId: '',
      roleName: query.roleName
    })
    roleList.value = res.list || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function resetDialog() {
  query.pageNo = 1
  query.pageSize = 10
  query.roleName = ''
  selectedRoles.value = []
  if (props.batchUserIds && props.batchUserIds.length) {
    targetText.value = `当前批量配置用户数：${props.batchUserIds.length}`
  } else if (props.user) {
    targetText.value = `当前待配置角色用户：${props.user.userName}`
  } else {
    targetText.value = ''
  }
}

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      resetDialog()
      loadData()
    }
  }
)

function handleSearch() {
  query.pageNo = 1
  loadData()
}

function handlePaginationChange(params: { pageNo: number; pageSize: number }) {
  query.pageNo = params.pageSize !== query.pageSize ? 1 : params.pageNo
  query.pageSize = params.pageSize
  loadData()
}

function handleSelectionChange(rows: unknown[]) {
  selectedRoles.value = rows as RoleItem[]
}

function handleClose() {
  emit('update:modelValue', false)
}

async function handleConfirm() {
  if (!selectedRoles.value.length) {
    ElMessage.warning('请选择需要配置的角色')
    return
  }
  const roleIds = joinIds(selectedRoles.value.map((item) => item.roleId))
  const userIds =
    props.batchUserIds && props.batchUserIds.length
      ? joinIds(props.batchUserIds)
      : String(props.user?.userId ?? '')
  if (!userIds) {
    ElMessage.warning('请选择需要配置角色的用户')
    return
  }
  saving.value = true
  try {
    await saveUserRoleApi({ roleIds, userIds })
    ElMessage.success('配置成功！')
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  // 预加载角色列表，保证弹窗打开即有数据
  loadData()
})
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="添加角色"
    width="640px"
    :confirm-loading="saving"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <template #default>
      <div class="role-assign-body">
        <div v-if="targetText" class="assign-target">{{ targetText }}</div>
        <div class="assign-toolbar">
          <el-input
            v-model="query.roleName"
            class="role-search-input"
            placeholder="角色名称"
            clearable
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          />
          <el-button type="primary" @click="handleSearch">搜索</el-button>
        </div>
        <OaTable
          :list="roleList"
          :total="total"
          :loading="loading"
          :page-no="query.pageNo"
          :page-size="query.pageSize"
          row-key="roleId"
          @pagination-change="handlePaginationChange"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="50" align="center" />
          <el-table-column prop="roleName" label="角色名称" min-width="140" show-overflow-tooltip />
          <el-table-column prop="roleDesc" label="角色描述" min-width="200" show-overflow-tooltip />
        </OaTable>
      </div>
    </template>
  </OaDialog>
</template>

<style scoped lang="scss">
.role-assign-body {
  min-width: 0;
  overflow: hidden;

  :deep(.table-pagination) {
    max-width: 100%;
    overflow: hidden;
  }

  :deep(.table-pagination .el-pagination) {
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 6px 0;
    max-width: 100%;
  }
}

.assign-target {
  margin-bottom: 12px;
  font-size: var(--font-size-small);
  color: var(--text);
}

.assign-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.role-search-input {
  width: 180px;
}
</style>
