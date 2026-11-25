<script setup lang="ts">
/**
 * 证照到期查询静态壳页（T-0028，/licencemanage/expiresearch）
 * 对照旧前端：src/views/licenceManage/ExpireSearch.vue:1-191（零接口静态骨架，LI-103）
 * 保留旧筛选（办理类型/证照类型/证书编号/姓名）与表格列结构，
 * 提供前往「证照查询」的快捷入口（旧 onSearch 为空函数，无后端）。
 */
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import { LICENCE_EXPIRE_SEARCH_FIELDS } from '../types'

const router = useRouter()

/** 筛选条件（旧 ExpireSearch.vue:8-29） */
const search = reactive({ handleType: '', cardType: '', No: '', name: '' })

function handleSearch() {
  // 静态壳：无后端请求，仅保留查询交互
}

function handleReset() {
  search.handleType = ''
  search.cardType = ''
  search.No = ''
  search.name = ''
}
</script>

<template>
  <div class="licence-static-view">
    <el-alert type="info" :closable="false" class="quick-entry" title="证照到期查询为历史静态页面">
      <template #default>
        <span>真实证照业务已迁移至证照管理，</span>
        <el-link type="primary" @click="router.push('/licencemanage/search')">前往证照查询</el-link>
      </template>
    </el-alert>

    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="办理类型：">
        <el-select v-model="search.handleType" placeholder="请选择" clearable class="query-select">
          <el-option label="Option 1" value="1" />
          <el-option label="Option 2" value="2" />
          <el-option label="Option 3" value="3" />
        </el-select>
      </el-form-item>
      <el-form-item label="证照类型：">
        <el-input v-model="search.cardType" placeholder="" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="证书编号：">
        <el-input v-model="search.No" placeholder="" clearable class="query-input" />
      </el-form-item>
      <el-form-item label="姓名：">
        <el-input v-model="search.name" placeholder="" clearable class="query-input" />
      </el-form-item>
    </OaSearchBar>

    <OaTable :list="[]" :total="0" :show-pagination="false">
      <el-table-column
        v-for="field in LICENCE_EXPIRE_SEARCH_FIELDS"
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

.query-input {
  width: 200px;
}

.query-select {
  width: 180px;
}
</style>
