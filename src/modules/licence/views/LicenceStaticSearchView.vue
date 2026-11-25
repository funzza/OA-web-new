<script setup lang="ts">
/**
 * 证件办理-证件查询静态壳页（T-0028，/licence/search）
 * 对照旧前端：src/views/licence/Search.vue:1-155（零接口静态骨架，LI-103）
 * 保留旧筛选（专业/姓名/办理状态）与表格列结构，提供前往「证照查询」的快捷入口。
 */
import { reactive } from 'vue'
import { ElMessage } from 'element-plus'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { LICENCE_HANDLE_STATE_OPTIONS, LICENCE_STATIC_MAINTAIN_FIELDS } from '../types'

const router = useRouter()

/** 筛选条件（旧 licence/Search.vue:8-21：专业/姓名/办理状态） */
const search = reactive({ key4: '', key1: '', keyCode: '' })

function handleSearch() {
  // 静态壳：无后端请求，仅保留查询交互
}

function handleReset() {
  search.key4 = ''
  search.key1 = ''
  search.keyCode = ''
}

/** 导出（旧 onDelete 为空函数；静态页无数据可导出，指引至在用证照查询页） */
function handleExport() {
  ElMessage.warning({
    message: '证件办理为历史静态页面，无后端数据，请前往「证照查询」进行操作',
    duration: 3000
  })
  router.push('/licencemanage/search')
}
</script>

<template>
  <div class="licence-static-view">
    <el-alert type="info" :closable="false" class="quick-entry" title="证件办理为历史静态页面">
      <template #default>
        <span>真实证照业务已迁移至证照管理，</span>
        <el-link type="primary" @click="router.push('/licencemanage/search')">前往证照查询</el-link>
      </template>
    </el-alert>

    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="专业：">
        <el-input v-model="search.key4" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="姓名：">
        <el-input v-model="search.key1" placeholder="请输入.." clearable class="query-input" />
      </el-form-item>
      <el-form-item label="办理状态：">
        <el-select v-model="search.keyCode" placeholder="请选择" clearable class="query-select">
          <el-option
            v-for="item in LICENCE_HANDLE_STATE_OPTIONS"
            :key="item"
            :label="item"
            :value="item"
          />
        </el-select>
      </el-form-item>
    </OaSearchBar>

    <OaTable :list="[]" :total="0" :show-pagination="false">
      <template #toolbar-left>
        <div class="toolbar-actions">
          <el-button @click="handleExport">导出</el-button>
        </div>
      </template>
      <el-table-column type="index" label="勾选" width="60" align="center" />
      <el-table-column
        v-for="field in LICENCE_STATIC_MAINTAIN_FIELDS.slice(1)"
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
  width: 200px;
}

.query-select {
  width: 180px;
}
</style>
