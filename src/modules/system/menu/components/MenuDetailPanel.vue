<script setup lang="ts">
/**
 * 系统菜单属性只读预览面板（D28 / T-0109）
 * 展示选中菜单的类型、路由、权限码、编码、排序号、图标与启用状态，消除宽屏右侧大面积留白。
 */
import { computed } from 'vue'
import { Edit, Plus } from '@element-plus/icons-vue'
import { toStateFlag } from '../composables/menuPure'
import type { MenuTreeNodeView } from '../types'

const props = defineProps<{
  menu: MenuTreeNodeView | null
}>()

const emit = defineEmits<{
  (e: 'add-sub'): void
  (e: 'edit'): void
}>()

const menuTypeLabel = computed(() => {
  const typeFlag = toStateFlag(props.menu?.menuType)
  if (typeFlag === 2) return '按钮权限'
  if (typeFlag === 1) return '菜单项'
  return '未配置'
})

const menuTypeTagType = computed<'primary' | 'warning' | 'info'>(() => {
  const typeFlag = toStateFlag(props.menu?.menuType)
  if (typeFlag === 2) return 'warning'
  if (typeFlag === 1) return 'primary'
  return 'info'
})

const stateFlag = computed(() => toStateFlag(props.menu?.state))

const stateLabel = computed(() => {
  if (stateFlag.value === 1) return '已启用'
  if (stateFlag.value === 0) return '已停用'
  return '未配置'
})

const sortDisplay = computed(() => {
  const raw = props.menu?.sort
  if (raw === '' || raw === null || raw === undefined) return '未配置'
  return String(raw)
})

function textOrEmpty(value: string | number | null | undefined): string {
  if (value === '' || value === null || value === undefined) return '未配置'
  const text = String(value).trim()
  return text || '未配置'
}
</script>

<template>
  <aside class="menu-detail-panel" aria-label="菜单属性预览">
    <template v-if="menu">
      <header class="detail-head">
        <div class="detail-title-group">
          <h3 class="detail-title">{{ menu.menuName || menu.title }}</h3>
          <div class="detail-badges">
            <el-tag :type="menuTypeTagType" size="small">{{ menuTypeLabel }}</el-tag>
            <el-tag
              v-if="stateFlag === 1 || stateFlag === 0"
              :type="stateFlag === 1 ? 'success' : 'danger'"
              size="small"
            >
              {{ stateLabel }}
            </el-tag>
          </div>
        </div>
        <div class="detail-actions">
          <el-button size="small" :icon="Plus" @click="emit('add-sub')">添加子级</el-button>
          <el-button type="primary" plain size="small" :icon="Edit" @click="emit('edit')">
            编辑
          </el-button>
        </div>
      </header>

      <el-descriptions :column="1" border class="detail-descriptions">
        <el-descriptions-item label="菜单名称">
          {{ textOrEmpty(menu.menuName) }}
        </el-descriptions-item>
        <el-descriptions-item label="菜单类型">
          {{ menuTypeLabel }}
        </el-descriptions-item>
        <el-descriptions-item label="路由地址">
          <span class="mono-text">{{ textOrEmpty(menu.menuUrl) }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="权限码">
          <span class="mono-text">{{ textOrEmpty(menu.perms) }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="菜单编码">
          <span class="mono-text">{{ textOrEmpty(menu.menuCode) }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="排序号">
          {{ sortDisplay }}
        </el-descriptions-item>
        <el-descriptions-item label="状态">
          <span
            class="detail-state"
            :class="{
              'is-enabled': stateFlag === 1,
              'is-disabled': stateFlag === 0
            }"
          >
            <span v-if="stateFlag === 1 || stateFlag === 0" class="detail-state-dot" />
            <span>{{ stateLabel }}</span>
          </span>
        </el-descriptions-item>
        <el-descriptions-item label="菜单图标">
          <span class="mono-text">{{ textOrEmpty(menu.menuIcon) }}</span>
        </el-descriptions-item>
        <el-descriptions-item label="说明描述">
          {{ textOrEmpty(menu.menuDesc) }}
        </el-descriptions-item>
      </el-descriptions>
    </template>

    <div v-else class="detail-empty">
      <el-empty description="未选择菜单项">
        <p class="detail-empty-hint">
          在左侧菜单树点击任意菜单或按钮权限，可查看类型、路由、权限码、排序与状态属性。
        </p>
      </el-empty>
    </div>
  </aside>
</template>

<style scoped lang="scss">
.menu-detail-panel {
  padding: 18px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
  min-height: 360px;
}

.detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line-soft);
}

.detail-title-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.detail-title {
  margin: 0;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}

.detail-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.detail-descriptions {
  :deep(.el-descriptions__label) {
    width: 112px;
    color: var(--muted);
    background-color: var(--surface-2);
  }
}

.mono-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: var(--font-size-caption);
  color: var(--text);
  word-break: break-all;
}

.detail-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);

  &.is-enabled {
    color: var(--green);

    .detail-state-dot {
      background-color: var(--green);
    }
  }

  &.is-disabled {
    color: var(--red);

    .detail-state-dot {
      background-color: var(--red);
    }
  }
}

.detail-state-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.detail-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 320px;
}

.detail-empty-hint {
  margin: 6px 0 0;
  max-width: 320px;
  font-size: var(--font-size-caption);
  color: var(--muted);
  line-height: 1.6;
}
</style>
