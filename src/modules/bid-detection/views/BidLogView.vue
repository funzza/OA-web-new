<script setup lang="ts">
/**
 * 投标修改日志主视图（T-0030，/bid/log · 静态壳页保真）
 * 对照旧前端：src/views/bid/Log.vue:1-183（name: 'licence'，从 licence/Search.vue 复制的静态壳：
 * items: []、onSearch(){}、查询/分页均不发请求）
 *
 * LI-109②：新仓保留 /bid/log 路由与筛选项/表格结构，并在页面顶部提供醒目提示与
 * 「前往投标项目管理（/bid/manage）」快捷跳转按钮。
 */
import { reactive } from 'vue'
import { useRouter } from 'vue-router'
import OaSearchBar from '@/components/search-bar/OaSearchBar.vue'
import OaTable from '@/components/table/OaTable.vue'

const router = useRouter()

/** 筛选项（旧 :122-131 的 ownerName/idCard/licenceNo 三变量绑定点，原样保留字段集） */
const param = reactive({
  projectNo: '',
  projectType: '',
  modifyMan: '',
  projectName: '',
  startTime: '',
  endTime: '',
  pageNo: 1,
  pageSize: 10
})

/** 表格列（旧 :110-116 fields，数据恒为空数组） */
const logFields = [
  { key: 'projectCateName', label: '项目类别' },
  { key: 'projectCode', label: '项目编号' },
  { key: 'projectName', label: '项目名称' },
  { key: 'modifyMan', label: '修改人' },
  { key: 'modifyDate', label: '修改日期' }
]

/** 查询：旧 onSearch(){ this.currentPage = 1 }，仅回第 1 页不发请求 */
function handleSearch() {
  param.pageNo = 1
}

/** 重置：清空筛选项并回第 1 页（旧页无重置按钮，按新仓查询栏规范补齐） */
function handleReset() {
  param.projectNo = ''
  param.projectType = ''
  param.modifyMan = ''
  param.projectName = ''
  param.startTime = ''
  param.endTime = ''
  param.pageNo = 1
}

/** 前往投标项目管理（LI-109②） */
function goBidManage() {
  router.push('/bid/manage')
}
</script>

<template>
  <div class="bid-log-view">
    <el-alert type="warning" :closable="false" show-icon class="static-shell-alert">
      <template #title>投标修改日志为历史静态壳页</template>
      <div class="alert-body">
        <p>
          本页面沿用旧系统结构（旧 `src/views/bid/Log.vue` 为静态壳，筛选与表格均不加载数据）。
          投标项目的修改记录请前往「投标项目管理」查看，或从项目详情/项目修改页进入。
        </p>
        <el-button type="primary" size="small" @click="goBidManage">前往投标项目管理</el-button>
      </div>
    </el-alert>

    <OaSearchBar @search="handleSearch" @reset="handleReset">
      <el-form-item label="项目编号：">
        <el-input
          v-model="param.projectNo"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="工程类型：">
        <el-input
          v-model="param.projectType"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="修改人：">
        <el-input
          v-model="param.modifyMan"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="项目名称：">
        <el-input
          v-model="param.projectName"
          placeholder="请输入.."
          clearable
          class="query-input"
          @keyup.enter="handleSearch"
        />
      </el-form-item>
      <el-form-item label="开始时间：">
        <el-date-picker
          v-model="param.startTime"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="请输入.."
          class="query-date"
        />
      </el-form-item>
      <el-form-item label="结束时间：">
        <el-date-picker
          v-model="param.endTime"
          type="date"
          value-format="YYYY-MM-DD"
          clearable
          placeholder="请输入.."
          class="query-date"
        />
      </el-form-item>
    </OaSearchBar>

    <OaTable
      :list="[]"
      :total="0"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      row-key="projectCode"
    >
      <el-table-column
        v-for="field in logFields"
        :key="field.key"
        :prop="field.key"
        :label="field.label"
        min-width="120"
        show-overflow-tooltip
      />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.static-shell-alert {
  margin-bottom: 16px;
}

.alert-body {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  font-size: var(--font-size-small);
  color: var(--text);
  line-height: 1.6;

  p {
    margin: 0;
  }
}

.query-input {
  width: 180px;
}

.query-date {
  width: 160px;
}
</style>
