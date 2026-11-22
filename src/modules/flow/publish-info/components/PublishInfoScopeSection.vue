<script setup lang="ts">
/**
 * 通用信息发布「发布范围」分节组件（任务卡 T-0046 分片 A）
 * 对照旧 NewsContent.vue：
 * - 已选部门展示 :122-134（orgs.length>0 && !isFormEdit 时只读展示 showSelOrgs）
 * - 已选人员展示 :138-153（【staffName】列表，编辑态支持单项删除）
 * - 选人入口：旧内联 SelectUser 组件（:136），新实现改为 OaStaffPickerDialog 弹窗多选
 * 发布范围部门/人员选择能力由任务卡 §2.2 要求补齐（旧选部门入口为死代码）
 */
import { ref } from 'vue'
import OaStaffPickerDialog from '@/components/staff/OaStaffPickerDialog.vue'
import type { StaffItem } from '@/api/staff'
import type { OrgTreeNode } from '@/api/sys/org'
import type { PublishInfoOrgItem, PublishInfoReceiveItem } from '../types'
import PublishInfoOrgModal from './PublishInfoOrgModal.vue'

const props = defineProps<{
  orgs: PublishInfoOrgItem[]
  showSelOrgs: string
  receives: PublishInfoReceiveItem[]
  orgTreeData: OrgTreeNode[]
  checkedOrgIds: string[]
  isFormEdit: boolean
}>()

const emit = defineEmits<{
  (e: 'confirm-orgs', orgs: PublishInfoOrgItem[]): void
  (e: 'confirm-receives', receives: StaffItem[]): void
  (e: 'delete-receive', index: number): void
}>()

const orgModalVisible = ref(false)
const staffPickerVisible = ref(false)

/** 人员选择确认：原样回传勾选人员，由父级映射为接收人结构（旧 getUploadData :914-921） */
function confirmStaffSelect(selection: StaffItem | StaffItem[]) {
  emit('confirm-receives', Array.isArray(selection) ? selection : [selection])
}
</script>

<template>
  <div class="publish-scope">
    <!-- 发布部门：编辑态提供选择入口，只读态渲染澄空只读展示面板（无拖拽角） -->
    <div class="scope-row">
      <span class="scope-label">{{ props.isFormEdit ? '发布部门' : '已选部门' }}</span>
      <div class="scope-body">
        <template v-if="props.isFormEdit">
          <el-input
            class="scope-org-input"
            :model-value="props.showSelOrgs"
            type="textarea"
            :rows="3"
            resize="none"
            readonly
            placeholder="请选择发布部门"
          />
          <el-button type="primary" @click="orgModalVisible = true">
            {{ props.showSelOrgs ? '重新选择部门' : '点击选择部门' }}
          </el-button>
        </template>
        <div v-else class="scope-readonly-panel scope-org-readonly">
          {{ props.showSelOrgs || '—' }}
        </div>
      </div>
    </div>

    <!-- 接收人员：编辑态支持多选与单项删除，只读态展示澄空只读面板 -->
    <div class="scope-row">
      <span class="scope-label">接收人员</span>
      <div class="scope-body">
        <div class="receive-list" :class="{ 'is-readonly': !props.isFormEdit }">
          <span v-for="(item, index) in props.receives" :key="index" class="receive-tag">
            【{{ item.staffName }}】
            <el-button
              v-if="props.isFormEdit"
              link
              type="danger"
              size="small"
              class="receive-delete"
              @click="emit('delete-receive', index)"
            >
              删除
            </el-button>
          </span>
          <span v-if="!props.receives.length" class="scope-empty">
            {{ props.isFormEdit ? '暂未选择接收人员' : '—' }}
          </span>
        </div>
        <el-button v-if="props.isFormEdit" type="primary" @click="staffPickerVisible = true">
          选择人员
        </el-button>
      </div>
    </div>

    <!-- 部门选择弹窗 -->
    <PublishInfoOrgModal
      v-model="orgModalVisible"
      :tree-data="props.orgTreeData"
      :checked-keys="props.checkedOrgIds"
      @confirm="(orgs) => emit('confirm-orgs', orgs)"
    />

    <!-- 人员选择弹窗（编辑态按需挂载，避免默认触发人员分页查询） -->
    <OaStaffPickerDialog
      v-if="staffPickerVisible"
      v-model="staffPickerVisible"
      multiple
      title="选择接收人员"
      @confirm="confirmStaffSelect"
    />
  </div>
</template>

<style scoped lang="scss">
.publish-scope {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.scope-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;

  .scope-label {
    width: 90px;
    flex-shrink: 0;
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
}

.scope-org-input {
  flex: 1;
  min-width: 0;
}

.scope-readonly-panel {
  flex: 1;
  min-width: 0;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid var(--line-soft);
  border-radius: var(--radius-input);
  background-color: var(--surface-2);
  font-size: var(--font-size-small);
  line-height: 1.65;
  color: var(--text-2);
  word-break: break-word;
  white-space: pre-wrap;
}

.receive-list {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 10px;
  border: 1px solid var(--table-border);
  border-radius: var(--radius-input);
  background-color: var(--card);

  &.is-readonly {
    border-color: var(--line-soft);
    background-color: var(--surface-2);
  }
}

.receive-tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--font-size-small);
  color: var(--text);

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
