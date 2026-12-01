<script setup lang="ts">
/**
 * 红头文件「发布范围」分节展示组件（对齐 PublishInfoScopeSection 交互体验）
 * 编辑态展示已选部门数量、Tag 折叠摘要（>6 自动折叠 + 展开全部）与次级选择按钮，
 * 人员标签支持单项删除，只读态渲染澄空只读面板。
 */
import { computed, ref, watch } from 'vue'
import { Folder, User } from '@element-plus/icons-vue'
import type { PublishInfoOrgItem, PublishInfoReceiveItem } from '../types'

const COLLAPSE_ORG_LIMIT = 6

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

const orgsExpanded = ref(false)

/** 解析已选部门名称清单（优先消费结构化 orgs，兼容仅传 showSelOrgs 的历史调用场景） */
const orgLabels = computed<string[]>(() => {
  const fromOrgs = props.orgs
    .map((item) => String(item.orgName ?? '').trim())
    .filter((name) => name !== '')
  if (fromOrgs.length > 0) return fromOrgs

  const raw = String(props.showSelOrgs ?? '').trim()
  if (!raw) return []

  const bracketMatches = Array.from(raw.matchAll(/【([^】]+)】/g))
    .map((m) => m[1].trim())
    .filter(Boolean)
  if (bracketMatches.length > 0) return bracketMatches

  return raw
    .split(/[,，、;\n]+/)
    .map((seg) => seg.trim())
    .filter(Boolean)
})

const hasOverflowOrgs = computed(() => orgLabels.value.length > COLLAPSE_ORG_LIMIT)

const visibleOrgLabels = computed(() =>
  orgsExpanded.value || !hasOverflowOrgs.value
    ? orgLabels.value
    : orgLabels.value.slice(0, COLLAPSE_ORG_LIMIT)
)

const hiddenOrgCount = computed(() => Math.max(0, orgLabels.value.length - COLLAPSE_ORG_LIMIT))

watch(
  () => orgLabels.value.length,
  (len) => {
    if (len <= COLLAPSE_ORG_LIMIT) {
      orgsExpanded.value = false
    }
  }
)
</script>

<template>
  <div class="scope-panel">
    <!-- 发布部门：>6 个部门自动折叠为 Tag 摘要 + 展开全部(N)，根除纯文本裁切 -->
    <div class="scope-row">
      <span class="scope-label">{{ props.isFormEdit ? '发布部门' : '已选部门' }}</span>
      <div class="scope-body">
        <div class="scope-orgs-box" :class="{ 'is-readonly': !props.isFormEdit }">
          <div v-if="props.isFormEdit" class="scope-org-meta">
            已选 {{ orgLabels.length || props.orgs.length }} 个部门
          </div>
          <div v-if="orgLabels.length > 0" class="scope-org-tags">
            <el-tag
              v-for="(name, idx) in visibleOrgLabels"
              :key="`${name}-${idx}`"
              size="small"
              type="info"
              effect="plain"
              class="scope-org-tag"
            >
              {{ name }}
            </el-tag>
            <el-button
              v-if="hasOverflowOrgs"
              link
              type="primary"
              size="small"
              class="scope-org-toggle"
              @click="orgsExpanded = !orgsExpanded"
            >
              {{
                orgsExpanded ? '收起' : `展开全部(${orgLabels.length}) · 其余 ${hiddenOrgCount} 个`
              }}
            </el-button>
          </div>
          <div v-else class="scope-empty">
            {{ props.isFormEdit ? '暂未选择发布部门' : '—' }}
          </div>
        </div>
        <el-button v-if="props.isFormEdit" type="primary" plain @click="emit('open-org')">
          <el-icon><Folder /></el-icon>
          <span>{{ orgLabels.length > 0 || props.showSelOrgs ? '重新选择部门' : '选择部门' }}</span>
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
        <el-button v-if="props.isFormEdit" type="primary" plain @click="emit('open-staff')">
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
  margin-bottom: 6px;
  font-size: var(--font-size-mini);
  color: var(--muted);
}

.scope-org-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.scope-org-tag {
  max-width: 100%;
  white-space: normal;
  height: auto;
  line-height: 1.45;
  padding-block: 2px;
}

.scope-org-toggle {
  padding: 0 4px;
  font-size: var(--font-size-mini);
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
