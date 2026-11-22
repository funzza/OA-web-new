<script setup lang="ts">
/**
 * 红头文件「发布范围」分节展示组件（对齐 PublishInfoScopeSection 交互体验）
 * 编辑态展示已选部门数量/名称摘要与人员标签（支持单项删除），只读态渲染澄空只读面板。
 */
import { Folder, User } from '@element-plus/icons-vue'
import type { PublishInfoOrgItem, PublishInfoReceiveItem } from '../types'

const props = defineProps<{
  orgs: PublishInfoOrgItem[]
  showSelOrgs: string
  receives: PublishInfoReceiveItem[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'open-org'): void
  (e: 'open-staff'): void
  (e: 'delete-receive', index: number): void
}>()
</script>

<template>
  <div class="scope-panel">
    <!-- 发布部门：编辑态展示已选部门名称摘要与选择按钮，只读态渲染澄空只读面板 -->
    <div class="scope-row">
      <span class="scope-label">{{ props.isFormEdit ? '发布部门' : '已选部门' }}</span>
      <div class="scope-body">
        <div class="scope-orgs-box" :class="{ 'is-readonly': !props.isFormEdit }">
          <div v-if="props.isFormEdit" class="scope-org-meta">
            已选 {{ props.orgs.length }} 个部门
          </div>
          <div class="scope-org-text">
            {{ props.showSelOrgs || (props.isFormEdit ? '暂未选择发布部门' : '—') }}
          </div>
        </div>
        <el-button v-if="props.isFormEdit" type="primary" @click="emit('open-org')">
          <el-icon><Folder /></el-icon>
          <span>{{ props.showSelOrgs ? '重新选择部门' : '选择部门' }}</span>
        </el-button>
      </div>
    </div>

    <!-- 接收人员：编辑态展示人员标签与单项删除，只读态渲染澄空只读面板 -->
    <div class="scope-row">
      <span class="scope-label">接收人员</span>
      <div class="scope-body">
        <div class="receives-box" :class="{ 'is-readonly': !props.isFormEdit }">
          <span v-for="(item, idx) in props.receives" :key="idx" class="receive-item">
            【{{ item.staffName }}】
            <el-button
              v-if="props.isFormEdit"
              link
              type="danger"
              size="small"
              class="receive-delete"
              @click="emit('delete-receive', idx)"
            >
              删除
            </el-button>
          </span>
          <span v-if="props.receives.length === 0" class="scope-empty">
            {{ props.isFormEdit ? '暂未选择接收人员' : '—' }}
          </span>
        </div>
        <el-button v-if="props.isFormEdit" type="primary" @click="emit('open-staff')">
          <el-icon><User /></el-icon><span>选择人员</span>
        </el-button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.scope-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.scope-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;

  .scope-label {
    width: 90px;
    flex: none;
    padding-top: 6px;
    font-size: var(--font-size-small);
    color: var(--muted);
  }

  .scope-body {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }

  .el-icon {
    margin-right: 4px;
  }
}

.scope-orgs-box {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-input);
  background-color: var(--card);

  &.is-readonly {
    border-color: var(--line-soft);
    background-color: var(--surface-2);
  }
}

.scope-org-meta {
  margin-bottom: 4px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.scope-org-text {
  max-height: 88px;
  overflow-y: auto;
  font-size: var(--font-size-small);
  color: var(--text-2);
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
}

.receives-box {
  flex: 1;
  min-width: 0;
  min-height: 36px;
  padding: 6px 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-input);
  background-color: var(--card);

  &.is-readonly {
    border-color: var(--line-soft);
    background-color: var(--surface-2);
  }

  .receive-item {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: var(--font-size-small);
    color: var(--text);
  }

  .receive-delete {
    margin-left: 2px;
    padding: 0 2px;
    font-size: var(--font-size-mini);
  }
}

.scope-empty {
  font-size: var(--font-size-small);
  color: var(--muted);
}

@media (max-width: 760px) {
  .scope-row {
    flex-direction: column;
    gap: 8px;

    .scope-label {
      width: auto;
      padding-top: 0;
    }
  }
}
</style>
