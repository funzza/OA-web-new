<template>
  <div class="licence-info-grid">
    <!-- 查询区（旧 LicenceInfoGrid.vue:5-37） -->
    <div class="query-bar">
      <div class="query-item query-type">
        <span class="query-label">证照类型：</span>
        <el-input :model-value="cateName" placeholder="选择证照类型" readonly />
        <el-button type="primary" size="small" @click="emit('onCardSelect')"
          >选择证照类型</el-button
        >
      </div>
      <div class="query-item">
        <span class="query-label">证照名称：</span>
        <el-input
          v-model="param.professionalName"
          placeholder="请输入证照名称"
          clearable
          @keyup.enter="loadData"
        />
      </div>
      <div class="query-item">
        <span class="query-label">姓名：</span>
        <el-input
          v-model="param.ownerName"
          placeholder="请输入姓名"
          clearable
          @keyup.enter="loadData"
        />
      </div>
      <div class="query-buttons">
        <el-button type="primary" size="small" @click="loadData">查询</el-button>
        <el-button size="small" @click="reloadData">重置</el-button>
      </div>
    </div>

    <!-- 证照信息库表格 -->
    <el-table
      v-loading="loading"
      :data="modLists"
      row-key="licenceId"
      border
      size="small"
      class="licence-table"
      @row-click="onRowClick"
    >
      <el-table-column label="勾选" width="60" align="center">
        <template #default="{ row }">
          <el-checkbox
            :model-value="Boolean(row.checked)"
            :disabled="Number(row.isLend) !== 0"
            @change="checkedChange(row)"
            @click.stop
          />
        </template>
      </el-table-column>
      <el-table-column label="是否已借出" width="150">
        <template #default="{ row }">
          <span v-if="Number(row.isLend) === 0">可借</span>
          <span v-else class="lend-text">已借出，点击查看流程</span>
        </template>
      </el-table-column>
      <el-table-column prop="ownerName" label="姓名" width="100" />
      <el-table-column prop="cateName" label="证照类型" width="140" />
      <el-table-column
        prop="professionalName"
        label="证照名称"
        min-width="160"
        show-overflow-tooltip
      />
      <el-table-column prop="dayFee" label="日费用(元)" width="110" align="right" />
      <el-table-column prop="grade" label="职称等级" width="110" />
      <el-table-column prop="licenceNo" label="证书编号" min-width="160" show-overflow-tooltip />
    </el-table>

    <!-- 分页（旧 pageSize 恒为 5） -->
    <div class="pagination-bar">
      <el-pagination
        v-model:current-page="param.pageNo"
        :page-size="param.pageSize"
        :total="totalRows"
        layout="total, prev, pager, next"
        size="small"
        @current-change="changeCurrPage"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 证照信息库勾选表格（任务卡 T-0049 公共子组件 S1）
 * 对照旧前端 LicenceInfoGrid.vue（294 行）：
 * - 查询区 5-37、表格列 139-148、数据加载与勾选 186-241、delId/cateId watch 166-185
 * 接口：GET /licence/info/page（pageLicenceInfoApi）；wfInstId 非 0 时先
 * GET /busi/licenceuse/info（getLicenceUseInfoApi）回填勾选态
 */

import { onMounted, reactive, ref, watch } from 'vue'
import { pageLicenceInfoApi } from '@/api/licence'
import { getLicenceUseInfoApi } from '@/api/flow/admin-seal-licence'
import type { LicenceSelectRow } from '../../types'

const props = withDefaults(
  defineProps<{
    /** 主表删除行的 licenceId，变化后移除勾选并重载 */
    delId?: number
    /** 流程实例 ID，非 0 时预勾选已选证照 */
    wfInstId?: number | string
    /** 证照类别 ID（0 表示全部） */
    cateId?: number | string
    /** 证照类别名称（查询区展示） */
    cateName?: string
  }>(),
  {
    delId: 0,
    wfInstId: 0,
    cateId: 0,
    cateName: ''
  }
)

const emit = defineEmits<{
  (e: 'rowClicked', row: LicenceSelectRow, selectLists: LicenceSelectRow[]): void
  (e: 'onCardSelect'): void
  (e: 'reset'): void
}>()

const loading = ref(false)
const modLists = ref<LicenceSelectRow[]>([])
const selectLists = ref<LicenceSelectRow[]>([])
const totalRows = ref(0)
const param = reactive({
  professionalName: '',
  cateId: null as number | string | null,
  ownerName: '',
  pageNo: 1,
  pageSize: 5
})

async function loadData() {
  loading.value = true
  try {
    const res = await pageLicenceInfoApi({
      professionalName: param.professionalName,
      cateId: param.cateId,
      ownerName: param.ownerName,
      pageNo: param.pageNo,
      pageSize: param.pageSize
    })
    const list = (res?.list || []) as LicenceSelectRow[]
    if (list.length > 0) {
      if (selectLists.value.length > 0) {
        list.forEach((item) => {
          delete item.remark
          item.needOriginal = item.needOriginal ? String(item.needOriginal) : '1'
          const exit = selectLists.value.find(
            (it) => String(it.licenceId) === String(item.licenceId)
          )
          item.checked = exit !== undefined
        })
      }
      modLists.value = list
      totalRows.value = res.total
    } else {
      modLists.value = []
      totalRows.value = 0
    }
  } catch {
    modLists.value = []
    totalRows.value = 0
  } finally {
    loading.value = false
  }
}

function reloadData() {
  param.professionalName = ''
  param.cateId = null
  param.ownerName = ''
  param.pageNo = 1
  // 证照类别由父级弹窗持有，重置需同步清理（旧代码直接改 props，新实现改为事件上行）
  emit('reset')
  loadData()
}

function checkedChange(item: LicenceSelectRow) {
  const index = selectLists.value.findIndex((it) => String(it.licenceId) === String(item.licenceId))
  if (index >= 0) {
    selectLists.value.splice(index, 1)
  } else {
    selectLists.value.push(item)
  }
}

function onRowClick(row: LicenceSelectRow) {
  if (Number(props.wfInstId) === 0) {
    delete row.remark
  }
  emit('rowClicked', row, selectLists.value)
}

function changeCurrPage(currPage: number) {
  param.pageNo = currPage
  loadData()
}

// delId 变化：移除已删除行的勾选并重载（旧 watch delId）
watch(
  () => props.delId,
  (val) => {
    if (val && Number(val) !== 0) {
      const index = selectLists.value.findIndex((it) => String(it.licenceId) === String(val))
      if (index >= 0) {
        selectLists.value.splice(index, 1)
      }
      loadData()
    }
  }
)

// cateId 变化：0 表示全部（旧 watch cateId）
watch(
  () => props.cateId,
  (val) => {
    param.cateId = Number(val) === 0 ? null : val
    loadData()
  }
)

onMounted(() => {
  loadData()
  if (Number(props.wfInstId) !== 0) {
    getLicenceUseInfoApi(props.wfInstId)
      .then((res) => {
        selectLists.value = res.licences || []
        loadData()
      })
      .catch(() => {
        // 预勾选失败保持空勾选态
      })
  }
})
</script>

<style scoped lang="scss">
.query-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;

  .query-item {
    display: flex;
    align-items: center;
    gap: 6px;

    .query-label {
      font-size: var(--font-size-small);
      color: var(--text);
      white-space: nowrap;
    }
  }

  .query-type {
    .el-input {
      width: 160px;
    }
  }

  .query-buttons {
    display: flex;
    gap: 8px;
  }
}

.licence-table {
  width: 100%;
}

.lend-text {
  color: var(--blue);
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
</style>
