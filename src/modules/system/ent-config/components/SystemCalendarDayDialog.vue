<script setup lang="ts">
/**
 * 系统日历 · 设置日期弹窗
 * 对照旧前端：src/views/system/calendar/SysCalendar.vue:120-153,552-577
 * LI-076：① 默认类别按当前态推导（节假日/调休上班/普通工作日→节假日，普通周末→调休上班）；
 *         ② 补齐取消逻辑（旧代码仅置 visible=false，未回滚任何状态）；
 *         ③ 取消设置仅对本次会话新增条目开放（后端未提供删除接口）
 */
import { ref, watch } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { buildCalendarDayState, type ExceptionDayMaps } from '../composables/entConfigPure'
import type { CalendarDateType } from '../types'

const props = defineProps<{
  modelValue: boolean
  /** 日期（yyyy-MM-dd） */
  date: string
  /** 当前工作副本（含本次会话新增），用于推导默认类别与回显备注 */
  maps: ExceptionDayMaps
  /** 是否为已持久化条目（存在于原快照），为 true 时禁止取消设置并给出说明 */
  isPersisted: boolean
  /** 是否属于本次会话新增（工作副本有、原快照无），决定取消设置按钮是否可用 */
  canCancelSetting: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'confirm', payload: { date: string; type: CalendarDateType; note: string }): void
  (e: 'cancel-setting'): void
}>()

const dateType = ref<CalendarDateType>(0)
const note = ref('')

/** 打开时按当前态回填：已是节假日选节假日、已是调休上班选调休上班、普通工作日选节假日、普通周末选调休上班 */
watch(
  () => props.modelValue,
  (visible) => {
    if (!visible) return
    const state = buildCalendarDayState(props.date, props.maps)
    dateType.value = state.kind === 'weekendWork' || state.kind === 'weekend' ? 1 : 0
    note.value = state.note
  },
  { immediate: true }
)

/** 确定：把选择写回工作副本（由视图执行），关闭弹窗 */
function handleConfirm() {
  emit('confirm', { date: props.date, type: dateType.value, note: note.value.trim() })
  emit('update:modelValue', false)
}

/** 取消：仅关闭弹窗，不写入工作副本（LI-076 补齐旧代码缺失的取消回滚语义） */
function handleCancel() {
  emit('update:modelValue', false)
}

/** 取消设置：从工作副本移除该日期并关闭（仅本次会话新增条目可点） */
function handleCancelSetting() {
  emit('cancel-setting')
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="设置日期"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <el-form label-width="90px" class="day-form">
      <el-form-item label="日期：">
        <el-input :model-value="props.date" readonly />
      </el-form-item>
      <el-form-item label="日期类别：" required>
        <el-radio-group v-model="dateType">
          <el-radio :value="0">节假日</el-radio>
          <el-radio :value="1">周末调休上班</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="备注信息：">
        <el-input v-model="note" placeholder="请输入备注信息" maxlength="50" />
      </el-form-item>
      <el-form-item label="取消设置：">
        <div class="cancel-setting-row">
          <el-button :disabled="!props.canCancelSetting" @click="handleCancelSetting">
            取消设置
          </el-button>
          <span v-if="props.isPersisted" class="persist-tip">
            已保存的设置暂不支持取消（后端未提供删除接口），可切换类别或修改备注
          </span>
        </div>
      </el-form-item>
    </el-form>
  </OaDialog>
</template>

<style scoped lang="scss">
.day-form {
  padding-top: 12px;
}

.cancel-setting-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.persist-tip {
  font-size: var(--font-size-mini);
  line-height: var(--line-height-base);
  color: var(--muted);
}
</style>
