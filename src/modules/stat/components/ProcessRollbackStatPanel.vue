<script setup lang="ts">
/**
 * 流程回退/超时统计共用面板（T-0036 流程费用组）
 *
 * 旧① views/stat/processRollback/Index.vue 与旧② views/stat/processTimeout/Index.vue
 * 模板逐行同构（diff 实测仅列表 action、导出 fromFlag 与 data 声明顺序差异），本面板承接
 * 全部页面结构，两视图仅传 kind（核对表 5.2/5.3/5.6）：
 * - 归档按钮组「全部/未归档/已归档」（旧①:9-25；旧 `type !=3` 条件恒真，v-else 关键字
 *   查询分支为不可达死代码，g4·G-06 不承接）
 * - 导出按钮：`v-if="isDownLoad"`，权限码 process:inst:exportProc（旧①:41,356-358）
 * - 筛选：流程类型 / 流程名称 / 流程标题 / 创建日期 / createTimeType==6 时的发起时间起止
 *   （旧①:49-121；旧 b-form-input type="date" 换 el-date-picker，值仍为 yyyy-MM-dd 字符串）
 * - 明细表 9 列 + 分页（旧①:137-211；跳页输入由 el-pagination jumper 等价承接）
 * - 本页无图表（核对表 5.2.4）
 * 状态与请求链路全部在 useProcessRollbackStat。
 */
import { onMounted } from 'vue'
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from './StatFilterCard.vue'
import { createProcCostRowKey } from '../composables/processRollbackReportShared'
import {
  PROC_CREATE_TIME_CUSTOM,
  PROC_CREATE_TIME_OPTIONS,
  procIsHText,
  procWfNameText,
  useProcessRollbackStat,
  type ProcStatKind
} from '../composables/useProcessRollbackStat'

const props = defineProps<{
  /** 孪生页标识：rollback → /rpt/proc/pageProcBack + fromFlag 5；timeout → pageProcOvertime + 6 */
  kind: ProcStatKind
}>()

/** 行唯一键（旧 b-table 无 key；同一 wfInstId 可对应多行，无可靠唯一字段） */
const rowKey = createProcCostRowKey()

const {
  isDownLoad,
  loading,
  exporting,
  param,
  pageList,
  total,
  cateLists,
  wfList,
  init,
  handleIsH,
  onSearch,
  reloadData,
  changeWfCate,
  changePage,
  checkDateSide,
  onOutput,
  rowClicked
} = useProcessRollbackStat(props.kind)

/**
 * 日期控件回写：el-date-picker 清空给 null，归一为 ''（旧 date input 空值即 ''，
 * GET query 中保留 `beginDate=` 空串键），随后做起止倒置校验（旧①:330-348 双 watch）
 */
function setDate(field: 'beginDate' | 'endDate', value: unknown) {
  param[field] = typeof value === 'string' ? value : ''
  checkDateSide(field)
}

/* 旧 created() → init()：流程分类 → 流程名称 → 列表（旧①:378-381,395-409） */
onMounted(() => {
  void init()
})
</script>

<template>
  <div class="process-rollback-stat-panel">
    <StatFilterCard>
      <template #actions>
        <!-- 旧①:41 导出按钮显隐 isDownLoad；点击后 onOutput 内再次校验权限码 -->
        <el-button v-if="isDownLoad" type="success" :loading="exporting" @click="onOutput">
          导出
        </el-button>
      </template>

      <div class="proc-filter-items">
        <!-- 旧①:9-25 归档按钮组：点击即重查（不回第 1 页，旧①:497-500） -->
        <el-form-item>
          <el-button-group class="proc-is-h-group">
            <el-button :type="param.isH === null ? 'primary' : 'default'" @click="handleIsH(null)">
              全部
            </el-button>
            <el-button :type="param.isH === 0 ? 'primary' : 'default'" @click="handleIsH(0)">
              未归档
            </el-button>
            <el-button :type="param.isH === 1 ? 'primary' : 'default'" @click="handleIsH(1)">
              已归档
            </el-button>
          </el-button-group>
        </el-form-item>

        <el-form-item label="流程类型">
          <el-select v-model="param.wfCateId" class="proc-filter-control" @change="changeWfCate">
            <el-option label="全部" value="" />
            <el-option
              v-for="(item, index) in cateLists"
              :key="index"
              :label="item.cateName"
              :value="item.wfCateId ?? ''"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="流程名称">
          <el-select v-model="param.wfId" class="proc-filter-control">
            <el-option label="全部" value="" />
            <el-option
              v-for="(item, index) in wfList"
              :key="index"
              :label="item.wfName"
              :value="item.wfId ?? ''"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="流程标题">
          <el-input
            v-model="param.wfTitle"
            placeholder="请输入.."
            clearable
            class="proc-filter-control"
            @keyup.enter="onSearch"
          />
        </el-form-item>

        <el-form-item label="创建日期">
          <el-select v-model="param.createTimeType" class="proc-filter-control">
            <el-option
              v-for="item in PROC_CREATE_TIME_OPTIONS"
              :key="String(item.value)"
              :label="item.text"
              :value="item.value"
            />
          </el-select>
        </el-form-item>

        <!-- 旧①:102-121 仅 createTimeType==6（指定日期范围）显示起止 -->
        <template v-if="Number(param.createTimeType) === PROC_CREATE_TIME_CUSTOM">
          <el-form-item label="发起时间">
            <el-date-picker
              :model-value="param.beginDate"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择开始时间"
              class="proc-filter-date"
              @update:model-value="(val: unknown) => setDate('beginDate', val)"
            />
          </el-form-item>
          <el-form-item label="至">
            <el-date-picker
              :model-value="param.endDate"
              type="date"
              value-format="YYYY-MM-DD"
              clearable
              placeholder="请选择结束时间"
              class="proc-filter-date"
              @update:model-value="(val: unknown) => setDate('endDate', val)"
            />
          </el-form-item>
        </template>

        <el-form-item>
          <el-button type="primary" @click="onSearch">查询</el-button>
          <el-button type="warning" @click="reloadData">重置</el-button>
        </el-form-item>
      </div>
    </StatFilterCard>

    <!-- 明细列表（旧①:137-211，fieldsData 旧①:241-251） -->
    <OaTable
      :list="pageList"
      :total="total"
      :loading="loading"
      :page-no="param.pageNo"
      :page-size="param.pageSize"
      :page-sizes="[param.pageSize ?? 10]"
      :row-key="rowKey"
      empty-text="没有数据"
      @pagination-change="changePage"
    >
      <el-table-column prop="wfCateName" label="流程类型" min-width="110" show-overflow-tooltip />
      <!-- 旧①:149-155 slot 实际渲染 wfTitle（g4·G-01，按 T-0012 先例保真）；backFlag 标红 -->
      <el-table-column label="流程名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">
          <span
            :class="{ 'proc-back-flag': Boolean(row.backFlag) }"
            :title="row.backFlag ? '此流程有回退记录' : ''"
          >
            {{ procWfNameText(row) }}
          </span>
        </template>
      </el-table-column>
      <!-- 旧①:156-163 蓝色链接，点击查看流程详情 -->
      <el-table-column label="流程标题" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="proc-title-link" title="点我查看流程详情" @click="rowClicked(row)">
            {{ row.wfTitle }}
          </span>
        </template>
      </el-table-column>
      <el-table-column label="是否归档" width="95" align="center">
        <template #default="{ row }">
          <span>{{ procIsHText(row.isH) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="createMan" label="发起人" min-width="100" show-overflow-tooltip />
      <el-table-column prop="createTime" label="发起时间" min-width="160" show-overflow-tooltip />
      <el-table-column prop="actName" label="当前节点" min-width="120" show-overflow-tooltip />
      <el-table-column prop="userName" label="当前处理人" min-width="110" show-overflow-tooltip />
      <el-table-column
        prop="processStateName"
        label="流程状态"
        min-width="110"
        show-overflow-tooltip
      />
    </OaTable>
  </div>
</template>

<style scoped lang="scss">
.process-rollback-stat-panel {
  display: block;
}

/* 筛选项行内自动换行（骨架 StatFilterCard 的 el-form 未设 inline，此处自带弹性容器） */
.proc-filter-items {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
}

.proc-filter-control {
  width: 170px;
}

.proc-filter-date {
  width: 160px;
}

/* 旧 class red：有回退记录的流程名称标红 */
.proc-back-flag {
  color: var(--red);
}

/* 旧 class blue link：流程标题可点击 */
.proc-title-link {
  color: var(--blue);
  cursor: pointer;

  &:hover {
    color: var(--blue-hover);
    text-decoration: underline;
  }
}
</style>
