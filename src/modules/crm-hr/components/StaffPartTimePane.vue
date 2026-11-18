<script setup lang="ts">
/**
 * 员工编辑弹窗-兼职信息页签（T-0022：/crm/staff）
 * 对照旧前端基准 commit 87d191f7b87b4bebfe65c0c6693f53be1bad4a95：
 * src/views/crm/staff/StaffEdit.vue:178-256（兼职行渲染）、:494-525（增删行）
 * 落实 LI-093 ③：选机构/选上级由父级按行索引显式回填，本组件只负责渲染与事件上报。
 */
import { Plus, Delete } from '@element-plus/icons-vue'
import type { PartTimeRowModel } from '../types'
import type { PostItem, StationItem } from '@/api/crm/hr'

defineProps<{
  rows: PartTimeRowModel[]
  dutyList: PostItem[]
  /** 各兼职行的岗位下拉缓存（父级维护） */
  partTimeStationList: Record<number, StationItem[]>
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'remove', index: number): void
  (e: 'pick-org', index: number): void
  (e: 'pick-superior', index: number): void
  (e: 'post-change', index: number, postId: number | string): void
}>()

/**
 * 兼职职务切换（旧 StaffEdit.vue:218-219：v-model="partTime.postId" + @change="partTimePostChange"）
 * 先原地写回行模型，再清空已选岗位（避免残留与新职务不匹配的旧岗位），最后上报父级刷新岗位下拉
 */
function onPostChange(row: PartTimeRowModel, index: number, postId: number | string) {
  row.postId = postId
  row.stationId = ''
  emit('post-change', index, postId)
}
</script>

<template>
  <div class="part-time-pane">
    <div class="pane-toolbar">
      <el-button type="primary" :icon="Plus" size="small" @click="emit('add')"
        >添加兼职信息</el-button
      >
    </div>

    <el-card v-for="(row, index) in rows" :key="index" class="part-time-card" shadow="never">
      <template #header>
        <div class="card-header">
          <span>兼职信息 {{ index + 1 }}</span>
          <el-button link type="danger" size="small" :icon="Delete" @click="emit('remove', index)">
            删除
          </el-button>
        </div>
      </template>

      <el-form label-width="110px" class="part-time-form">
        <el-form-item label="兼职机构：">
          <div class="picker-trigger">
            <el-input :model-value="row.orgName" readonly placeholder="请选择兼职机构" />
            <el-button type="primary" @click="emit('pick-org', index)">选择机构</el-button>
          </div>
        </el-form-item>
        <el-form-item label="兼职上级：">
          <div class="picker-trigger">
            <el-input :model-value="row.superior" readonly placeholder="请选择兼职上级" />
            <el-button type="primary" @click="emit('pick-superior', index)">选择上级</el-button>
          </div>
        </el-form-item>
        <el-form-item label="兼职职务：">
          <el-select
            :model-value="row.postId"
            placeholder="请选择职务"
            class="full-width"
            @update:model-value="(val) => onPostChange(row, index, val as number | string)"
          >
            <el-option
              v-for="item in dutyList"
              :key="String(item.postId)"
              :label="item.shortName"
              :value="item.postId"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="兼职岗位：">
          <el-select
            :model-value="row.stationId"
            placeholder="请选择岗位"
            class="full-width"
            @update:model-value="(val) => (row.stationId = val as number | string)"
          >
            <el-option
              v-for="item in partTimeStationList[index] || []"
              :key="String(item.stationId)"
              :label="item.shortName"
              :value="item.stationId"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="兼职所在公司：">
          <el-input v-model="row.company" maxlength="50" />
        </el-form-item>
        <el-form-item label="兼职所在项目：">
          <el-input v-model="row.project" maxlength="50" />
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.part-time-pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pane-toolbar {
  display: flex;
  justify-content: flex-end;
}

.part-time-card {
  :deep(.el-card__header) {
    padding: 10px 16px;
  }
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--font-size-small);
  font-weight: 600;
  color: var(--text);
}

.part-time-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }
}

.picker-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.full-width {
  width: 100%;
}
</style>
