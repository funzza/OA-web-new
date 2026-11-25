<template>
  <!-- 停用标准母版确认弹窗（旧 Templates.vue:569-605） -->
  <el-dialog
    :model-value="visible"
    title="停用标准母版"
    width="480px"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="onVisibleChange"
  >
    <p>{{ message }}</p>
    <div v-if="frozen" class="dialog-section-sm">
      <el-alert type="warning" :closable="false" show-icon title="上次提交结果未知，本次操作已冻结">
        <p class="frozen-hint">重试不会重复提交。如需修改原因，请取消后重新操作。</p>
      </el-alert>
    </div>
    <template v-else>
      <div class="dialog-section-md">
        <el-input
          :model-value="reason"
          type="textarea"
          placeholder="请输入停用原因（必填）"
          :rows="3"
          @update:model-value="onReasonInput"
        ></el-input>
      </div>
      <div class="dialog-section-md">
        <el-checkbox :model-value="confirmed" @update:model-value="onConfirmedChange">
          我确认停用该标准母版
        </el-checkbox>
      </div>
    </template>
    <template #footer>
      <el-button @click="onVisibleChange(false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="$emit('confirm')">
        {{ frozen ? '重试提交' : '确定停用' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * 停用标准母版确认弹窗（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/Templates.vue:569-605` 等价改写
 * （只读参照 76d3468 基准）。权威详情先读（fail closed）、原因必填、勾选确认
 * 与「停用只禁止未来复用」的文案均在 useTemplatePresets；本组件只承载弹窗面。
 *
 * 表单态受控：原因与确认勾选的权威态在 useTemplatePresets.modal（openDisable
 * 打开时已用 createModalState() 重置），本组件不持有任何本地表单 ref，输入与
 * 勾选一律经 update:reason / update:confirmed 回传父级，visible 亦回传。
 */
withDefaults(
  defineProps<{
    visible: boolean
    message: string
    loading: boolean
    submitting: boolean
    /** 冻结重放态：只显警示，禁改原因与确认 */
    frozen: boolean
    /** 停用原因（受控；缺省空串，保证组件可独立使用） */
    reason?: string
    /** 确认勾选（受控；缺省未勾选，保证组件可独立使用） */
    confirmed?: boolean
  }>(),
  { reason: '', confirmed: false }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:reason', value: string): void
  (e: 'update:confirmed', value: boolean): void
  (e: 'confirm'): void
}>()

/** 可见性变更一律回传父级（标题栏关闭、遮罩、Esc 与底部「取消」同一路径） */
function onVisibleChange(value: boolean): void {
  emit('update:visible', value)
}

function onReasonInput(value: string): void {
  emit('update:reason', value)
}

/**
 * 确认勾选：el-checkbox 的 update:model-value 载荷为 CheckboxValueType
 * （string | number | boolean）。本弹窗未设置 label/true-value/false-value，
 * 运行时事件仅产生布尔值；此处按旧语义归一化为布尔——true 与 'true' 视为
 * 勾选，其余（false/数字/空串）一律视为未勾选，行为与旧实现一致。
 */
function onConfirmedChange(value: boolean | string | number): void {
  emit('update:confirmed', value === true || value === 'true')
}
</script>

<style scoped>
.dialog-section-sm {
  margin-top: 8px;
}
.dialog-section-md {
  margin-top: 12px;
}
.frozen-hint {
  color: var(--el-text-color-secondary);
  font-size: var(--font-size-mini);
  line-height: 1.6;
  margin: 6px 0 0;
}
</style>
