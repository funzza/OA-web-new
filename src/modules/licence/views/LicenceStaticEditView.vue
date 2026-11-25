<script setup lang="ts">
/**
 * 证件办理-证件信息录入静态壳页（T-0028，/licence/edit）
 * 对照旧前端：src/views/licence/Edit.vue:1-180（零接口静态骨架，LI-103）
 * 旧弹窗 licence_edit/LicenceEdit.vue:1-165 全部输入框误绑同一 keyName 字段（复制粘贴缺陷），
 * 新实现按旧字段标签逐项独立绑定；数据仅本地演示，保存/删除/导入指引至在用证照管理页。
 */
import { computed, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { LICENCE_STATIC_EDIT_FIELDS } from '../types'

const router = useRouter()

/** 本地演示数据（旧 items 恒为空数组，此处支持添加后本地展示与筛选） */
interface StaticRow {
  keyId: string
  username: string
  registered: string
  Member: string
  role: string
  key4: string
  sort: string
  keyCode: string
}
const items = ref<StaticRow[]>([])

/** 筛选条件（旧 licence/Edit.vue 无筛选栏，新增本地筛选便于演示核对） */
const search = reactive({ username: '', keyCode: '' })

/** 本地筛选结果 */
const filteredItems = computed(() =>
  items.value.filter(
    (row) =>
      (!search.username || row.username.includes(search.username)) &&
      (!search.keyCode || row.keyCode === search.keyCode)
  )
)

/** 添加弹窗表单（旧 licence_edit/LicenceEdit.vue 字段标签） */
const dialogVisible = ref(false)
const form = reactive({
  keyName: '',
  registered: '',
  Member: '',
  role: '',
  key4: '',
  sort: ''
})

/** 静态页写操作统一指引（旧 onSave/onDelete/onImport 均为空函数，无后端） */
function guideToLicenceManageEdit() {
  ElMessage.warning({
    message: '证件办理为历史静态页面，无后端数据，请前往「证照信息录入」进行操作',
    duration: 3000
  })
  router.push('/licencemanage/edit')
}

function handleSearch() {
  // 静态壳：仅本地筛选，无后端请求
}

function handleReset() {
  search.username = ''
  search.keyCode = ''
}

function handleAdd() {
  dialogVisible.value = true
}

function handleDialogConfirm() {
  items.value.push({
    keyId: String(items.value.length + 1),
    username: form.keyName,
    registered: form.registered,
    Member: form.Member,
    role: form.role,
    key4: form.key4,
    sort: form.sort,
    keyCode: '待办理'
  })
  dialogVisible.value = false
  form.keyName = ''
  form.registered = ''
  form.Member = ''
  form.role = ''
  form.key4 = ''
  form.sort = ''
}
</script>

<template>
  <div class="licence-static-view">
    <el-alert type="info" :closable="false" class="quick-entry" title="证件办理为历史静态页面">
      <template #default>
        <span>真实证照业务已迁移至证照管理，</span>
        <el-link type="primary" @click="router.push('/licencemanage/edit')"
          >前往证照信息录入</el-link
        >
      </template>
    </el-alert>

    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="公司名称：">
        <el-input v-model="search.username" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="办理状态：">
        <el-select v-model="search.keyCode" placeholder="请选择" clearable class="query-select">
          <el-option label="待办理" value="待办理" />
          <el-option label="已办理" value="已办理" />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable :list="filteredItems" :total="filteredItems.length" :show-pagination="false">
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button type="primary" @click="handleAdd">添加</el-button>
          <el-button type="primary" @click="guideToLicenceManageEdit">保存</el-button>
          <el-button type="danger" @click="guideToLicenceManageEdit">删除</el-button>
          <el-button @click="guideToLicenceManageEdit">导入</el-button>
        </div>
      </template>
      <el-table-column type="index" label="勾选" width="60" align="center" />
      <el-table-column
        v-for="field in LICENCE_STATIC_EDIT_FIELDS.slice(1)"
        :key="field.key"
        :prop="field.key"
        :label="field.label"
        :min-width="field.sensitiveType ? 180 : 120"
        :show-overflow-tooltip="!field.sensitiveType"
      >
        <template v-if="field.sensitiveType" #default="{ row }">
          <OaSensitiveText :value="row[field.key]" :type="field.sensitiveType" />
        </template>
      </el-table-column>
    </OaTable>

    <OaDialog
      v-model="dialogVisible"
      title="证件办理录入"
      width="560px"
      @confirm="handleDialogConfirm"
    >
      <el-form label-width="100px">
        <el-form-item label="公司名称：">
          <el-input v-model="form.keyName" />
        </el-form-item>
        <el-form-item label="姓名：">
          <el-input v-model="form.registered" />
        </el-form-item>
        <el-form-item label="身份证号：">
          <el-input v-model="form.Member" maxlength="18" />
        </el-form-item>
        <el-form-item label="证件类型：">
          <el-input v-model="form.role" />
        </el-form-item>
        <el-form-item label="专业：">
          <el-input v-model="form.key4" />
        </el-form-item>
        <el-form-item label="备注：">
          <el-input v-model="form.sort" />
        </el-form-item>
      </el-form>
    </OaDialog>
  </div>
</template>

<style scoped lang="scss">
.quick-entry {
  margin-bottom: 16px;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.query-input {
  width: 220px;
}

.query-select {
  width: 180px;
}
</style>
