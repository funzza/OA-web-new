<script setup lang="ts">
/**
 * 角色流程权限适用机构范围配置弹窗（T-0015）
 * 对照旧前端：src/views/system/role_auth/AuthTree.vue:24-47,232-351（机构范围 b-modal）
 * LI-074：前端分页 currPage 初值必须为 1（修复旧代码初值 "" 导致 slice(-10, 0) 空白的 bug）；
 * 未选机构时拦截且不关闭弹窗（修复旧代码校验失败仍关闭的问题）
 */
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { pageRoleMenuOrgApi, saveRoleWfOrgApi, type RoleWfOrgItem } from '@/api/system/roleAuth'
import {
  joinIds,
  sliceOrgPage,
  ORG_PAGE_SIZE,
  isOrgPageAllChecked
} from '../composables/roleAuthPure'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    roleId: number | string
    wfId: number | string
    /** 弹窗是否挂载到 body（对齐 UserEditDialog 约定，默认 false） */
    appendToBody?: boolean
  }>(),
  {
    roleId: '',
    wfId: '',
    appendToBody: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const loading = ref(false)
const saving = ref(false)
/** 全量机构列表（后端一次返回，前端分页） */
const orgList = ref<RoleWfOrgItem[]>([])
/** 当前页码：LI-074 初值必须为 1 */
const currPage = ref(1)
/** 已选机构 ID 集合 */
const checkList = ref<Array<number | string>>([])

/** 当前页数据 */
const currentPageList = computed(() => sliceOrgPage(orgList.value, currPage.value, ORG_PAGE_SIZE))

/** 当前页是否全部选中 */
const pageAllChecked = computed(() => isOrgPageAllChecked(currentPageList.value, checkList.value))

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) {
      open()
    }
  }
)

async function open() {
  // LI-074：每次打开都重置为第 1 页并清空旧勾选
  currPage.value = 1
  checkList.value = []
  orgList.value = []
  loading.value = true
  try {
    const list = await pageRoleMenuOrgApi({ roleId: props.roleId, wfId: props.wfId })
    orgList.value = Array.isArray(list) ? list : []
    // 回显已授权机构
    orgList.value.forEach((item) => {
      if (Number(item.isCheck) === 1) {
        checkList.value.push(item.orgId)
      }
    })
  } finally {
    loading.value = false
  }
}

/** 行勾选切换 */
function toggleOrg(orgId: number | string) {
  const exists = checkList.value.some((id) => String(id) === String(orgId))
  if (exists) {
    checkList.value = checkList.value.filter((id) => String(id) !== String(orgId))
  } else {
    checkList.value.push(orgId)
  }
}

function isChecked(orgId: number | string) {
  return checkList.value.some((id) => String(id) === String(orgId))
}

/** 全选 / 取消全选（对全量列表操作） */
function handleToggleAll() {
  if (pageAllChecked.value) {
    // 取消当前页全部
    currentPageList.value.forEach((item) => {
      checkList.value = checkList.value.filter((id) => String(id) !== String(item.orgId))
    })
  } else {
    // 选中当前页全部
    currentPageList.value.forEach((item) => {
      if (!isChecked(item.orgId)) {
        checkList.value.push(item.orgId)
      }
    })
  }
}

function handleClose() {
  emit('update:modelValue', false)
}

/** 保存机构范围 */
async function handleConfirm() {
  if (!checkList.value.length) {
    ElMessage.warning('至少需要选择一个机构！')
    return
  }
  saving.value = true
  try {
    await saveRoleWfOrgApi({
      orgIds: joinIds(checkList.value),
      roleId: props.roleId,
      wfId: props.wfId
    })
    ElMessage.success('配置成功！')
    emit('saved')
    emit('update:modelValue', false)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="配置流程权限适用范围"
    width="640px"
    :confirm-loading="saving"
    :append-to-body="props.appendToBody"
    @update:model-value="handleClose"
    @confirm="handleConfirm"
  >
    <template #default>
      <div v-loading="loading" class="org-dialog-body">
        <div class="org-toolbar">
          <el-button size="small" @click="handleToggleAll">
            {{ pageAllChecked ? '取消全选' : '全选' }}
          </el-button>
          <span class="org-total">共 {{ orgList.length }} 个机构</span>
        </div>

        <el-table :data="currentPageList" border row-key="orgId" max-height="320">
          <el-table-column label="勾选" width="60" align="center">
            <template #default="{ row }">
              <el-checkbox :model-value="isChecked(row.orgId)" @change="toggleOrg(row.orgId)" />
            </template>
          </el-table-column>
          <el-table-column prop="fullName" label="机构名称" min-width="180" show-overflow-tooltip />
        </el-table>

        <div class="org-pagination">
          <el-pagination
            v-model:current-page="currPage"
            :page-size="ORG_PAGE_SIZE"
            :total="orgList.length"
            layout="total, prev, pager, next"
            size="small"
            background
          />
        </div>
      </div>
    </template>
  </OaDialog>
</template>

<style scoped lang="scss">
.org-dialog-body {
  min-height: 200px;
}

.org-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.org-total {
  font-size: var(--font-size-small);
  color: var(--muted);
}

.org-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
