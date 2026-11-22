<script setup lang="ts">
/**
 * 个人日程列表视图
 * 对照旧前端：src/views/personal/Index.vue:1-190
 * 落实 LI-068：
 * 1. 默认查询当天日程，点击「重置」恢复为当天日期 getTodayYmd() 并重新拉取
 * 2. 调度 ScheduleEditDialog 弹窗，支持日程的新增、编辑与删除二次确认闭环
 */
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Search, RefreshRight, Edit, Delete } from '@element-plus/icons-vue'
import { listScheduleApi, removeScheduleApi, type ScheduleItem } from '@/api'
import ScheduleEditDialog from '../components/ScheduleEditDialog.vue'
import { getTodayYmd, formatScheduleDateString } from '../utils/personalPure'

const loading = ref(false)
const someDay = ref<string>('')
const scheduleList = ref<ScheduleItem[]>([])

const showEditDialog = ref(false)
const currRow = ref<ScheduleItem | null>(null)

async function loadScheduleList() {
  loading.value = true
  try {
    const list = await listScheduleApi({ someDay: someDay.value })
    scheduleList.value = Array.isArray(list) ? list : []
  } catch {
    scheduleList.value = []
  } finally {
    loading.value = false
  }
}

function handleSearch() {
  void loadScheduleList()
}

/** 落实 LI-068：重置时恢复日期为当天并刷新列表 */
function handleReset() {
  someDay.value = getTodayYmd()
  void loadScheduleList()
}

function handleAdd() {
  currRow.value = null
  showEditDialog.value = true
}

function handleEdit(row: ScheduleItem) {
  currRow.value = { ...row }
  showEditDialog.value = true
}

async function handleDelete(row: ScheduleItem) {
  if (!row.schId) return
  try {
    await ElMessageBox.confirm('您确认删除该条信息吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    await removeScheduleApi({ schId: row.schId })
    ElMessage.success('删除成功！')
    await loadScheduleList()
  } catch {
    // 用户取消或失败
  }
}

onMounted(() => {
  someDay.value = getTodayYmd()
  void loadScheduleList()
})
</script>

<template>
  <div class="personal-schedule-container">
    <!-- 顶部查询栏 -->
    <el-card shadow="never" class="filter-card">
      <el-form :inline="true" class="filter-form" @submit.prevent>
        <el-form-item label="日程时间：">
          <el-date-picker
            v-model="someDay"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="请选择日程时间"
            clearable
            class="filter-date-picker"
            @change="handleSearch"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :icon="Search" @click="handleSearch"> 查询 </el-button>
          <el-button :icon="RefreshRight" @click="handleReset"> 重置 </el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 列表数据卡片 -->
    <el-card shadow="never" class="table-card">
      <div class="table-toolbar">
        <el-button type="primary" :icon="Plus" @click="handleAdd"> 添加 </el-button>
      </div>

      <el-table v-loading="loading" :data="scheduleList" stripe border class="schedule-table">
        <template #empty>
          <el-empty description="暂无日程安排" :image-size="72" />
        </template>
        <el-table-column
          prop="createUserName"
          label="安排人"
          min-width="110"
          show-overflow-tooltip
        />
        <el-table-column
          prop="schToUserName"
          label="执行人"
          min-width="110"
          show-overflow-tooltip
        />
        <el-table-column prop="schTitle" label="日程标题" min-width="180" show-overflow-tooltip />
        <el-table-column prop="startTime" label="开始时间" min-width="170">
          <template #default="{ row }">
            {{ formatScheduleDateString(row.startTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="endTime" label="结束时间" min-width="170">
          <template #default="{ row }">
            {{ formatScheduleDateString(row.endTime) }}
          </template>
        </el-table-column>
        <el-table-column
          prop="schTypeName"
          label="日程类型"
          min-width="120"
          show-overflow-tooltip
        />
        <el-table-column label="操作" width="150" fixed="right" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" :icon="Edit" @click="handleEdit(row)">
              修改
            </el-button>
            <el-button link type="danger" size="small" :icon="Delete" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 编辑/新增日程弹窗 -->
    <ScheduleEditDialog v-model="showEditDialog" :edit-data="currRow" @success="loadScheduleList" />
  </div>
</template>

<style scoped lang="scss">
.personal-schedule-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card,
.table-card {
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  background: var(--card);
  box-shadow: var(--shadow-base);
}

.filter-form {
  display: flex;
  flex-wrap: wrap;
  align-items: center;

  :deep(.el-form-item) {
    margin-bottom: 0;
    margin-right: 16px;
  }
}

.filter-date-picker {
  width: 220px;
}

.table-toolbar {
  margin-bottom: 16px;
}

.schedule-table {
  width: 100%;
}
</style>
