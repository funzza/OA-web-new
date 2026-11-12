<script setup lang="ts">
/**
 * 入退宿统计视图（T-0036，/stat/administrative · name Administrative）
 * 对照旧④ views/stat/administrative/index.vue（479 行，行号相对旧仓 src/views/stat/）：
 * - 页面实为「员工入退宿台账」增删改查，无图表/导出；本页无任何权限码（旧④全文）
 * - 筛选：姓名 stayPerson（回车查询）、类型 inOutStay（''/ '1' 入宿 / '0' 退宿，字符串值）
 * - 「部门」列 key 为空串恒无数据（g1·G-11 死列，按旧保真保留空列）
 * - 行点击灌表单不开弹窗（g1·G-12 怪交互保真，见 useAdministrativeStay）
 * - 接口四条（pageStay/save/update/deleteStayRpt）经 src/api/stat 调用（D18）
 */
import OaTable from '@/components/table/OaTable.vue'
import StatFilterCard from '../components/StatFilterCard.vue'
import AdministrativeStayDialog from '../components/AdministrativeStayDialog.vue'
import { formatStatCellDate } from '../composables/useSealUseStat'
import {
  useAdministrativeStay,
  type StayRptFormState,
  type StayRptRow
} from '../composables/useAdministrativeStay'

const stat = useAdministrativeStay()

/** 行点击（旧④:452-462：灌表单不开弹窗；OaTable 透传 el-table row-click） */
function onRowClick(row: unknown) {
  stat.rowClicked(row as StayRptRow)
}

/** 弹窗字段编辑回写（vue/no-mutating-props 范式：子 emit、父回写） */
function onUpdateField(field: keyof StayRptFormState, value: unknown) {
  ;(stat.form as unknown as Record<string, unknown>)[field] = value
}

/** 删除（旧④:463-472：confirm 由 composable 弹出；取消/失败静默，错误提示走统一拦截器） */
async function handleDelete(seqId: number | string) {
  try {
    await stat.onDelete(seqId)
  } catch {
    // 用户取消 confirm：静默；请求失败由 http 统一拦截器提示
  }
}

/* 旧 created()：挂载即查询（旧④:316-318 init → getDetail） */
void stat.getDetail()
</script>

<template>
  <div class="stat-administrative-view">
    <StatFilterCard>
      <el-form-item label="姓名：">
        <el-input
          v-model="stat.filter.stayPerson"
          placeholder="请输入姓名"
          clearable
          class="administrative-filter-input"
          @keyup.enter="stat.onSearch()"
        />
      </el-form-item>

      <el-form-item label="类型：">
        <el-select v-model="stat.filter.inOutStay" class="administrative-filter-select">
          <el-option value="" label="请选择" />
          <el-option value="1" label="入宿" />
          <el-option value="0" label="退宿" />
        </el-select>
      </el-form-item>

      <el-form-item>
        <el-button type="primary" @click="stat.onSearch()">查询</el-button>
        <el-button type="warning" @click="stat.onReset()">重置</el-button>
      </el-form-item>
    </StatFilterCard>

    <OaTable
      :list="stat.rows.value"
      :total="stat.total.value"
      :loading="stat.loading.value"
      :page-no="stat.pageNo.value"
      :page-size="stat.pageSize.value"
      :page-sizes="[stat.pageSize.value]"
      row-key="seqId"
      @row-click="onRowClick"
      @pagination-change="stat.changePage"
    >
      <template #toolbar-left>
        <!-- 添加（旧④:33-36，无权限码） -->
        <el-button type="success" @click="stat.addStaffComtract()">添加</el-button>
      </template>

      <el-table-column prop="ordNum" label="序号" width="70" align="center" />
      <el-table-column prop="stayPerson" label="入住人" min-width="100" show-overflow-tooltip />
      <!-- 旧④:273 key 为空串的「部门」死列（g1·G-11）：按旧保真保留空列 -->
      <el-table-column label="部门" min-width="110" />
      <el-table-column prop="goodsName" label="领/退用物资" min-width="120" show-overflow-tooltip />
      <el-table-column prop="phone" label="联系方式" min-width="120" show-overflow-tooltip />
      <el-table-column prop="inOutStayName" label="入退宿" min-width="90" align="center" sortable />
      <el-table-column prop="stayNumber" label="宿舍号" min-width="100" sortable />
      <el-table-column label="入退宿日期" min-width="115" align="center" sortable>
        <template #default="{ row }">
          <span>{{ formatStatCellDate(row.stayDate) }}</span>
        </template>
      </el-table-column>
      <el-table-column prop="remark" label="备注" min-width="120" show-overflow-tooltip />
      <el-table-column label="操作" width="160" align="center" fixed="right">
        <template #default="{ row }">
          <!-- 不阻断冒泡：旧 bootstrap-vue row-clicked 直接绑 <tr> 不过滤按钮点击
              （bootstrap-vue.common.js:12283,12714-12719），点「编辑/删除」同次点击
               亦灌行数据进表单（编辑不按 seqId 拉取，g1·G-12 怪交互依赖此冒泡） -->
          <el-button link type="primary" @click="stat.updateCarMessage()">编辑</el-button>
          <el-button link type="danger" @click="handleDelete(row.seqId)">删除</el-button>
        </template>
      </el-table-column>
    </OaTable>

    <!-- 新增/修改弹窗（旧④:71-124；确定是否关窗由提交结果决定） -->
    <AdministrativeStayDialog
      v-model="stat.showModal.value"
      :title="stat.title.value"
      :form="stat.form"
      :saving="stat.saving.value"
      @ok="stat.onOk"
      @update-field="onUpdateField"
    />
  </div>
</template>

<style scoped lang="scss">
.administrative-filter-input {
  width: 180px;
}

.administrative-filter-select {
  width: 140px;
}
</style>
