<script setup lang="ts">
/**
 * 系统日历 · 工作时间设置弹窗（夏令时 / 冬令时）
 * 对照旧前端：src/views/system/calendar/SysCalendar.vue:9-98,265-283
 * LI-076：① 补齐 10 个字段必填校验（旧实现 :state="true" 恒真、无校验）；
 *         ② 补齐取消按钮逻辑（旧 SysCalendar.vue:9 绑定未定义的 @cancel="onCancel"，点击取消报错）；
 *         ③ 保存载荷为夏/冬令时两条，日期 MM-dd、时间 HH:mm:00（任务卡 §3.2）
 */
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import OaDialog from '@/components/dialog/OaDialog.vue'
import { getWorkScheduleInfoApi, saveWorkScheduleApi } from '@/api/system/entConfig'
import {
  buildClockTimeOptions,
  buildWorkScheduleSavePayload,
  createWorkScheduleSeasonModel,
  splitWorkScheduleInfo,
  validateWorkScheduleForms,
  type WorkScheduleSeasonModel
} from '../composables/entConfigPure'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const summer = reactive<WorkScheduleSeasonModel>(createWorkScheduleSeasonModel())
const winter = reactive<WorkScheduleSeasonModel>(createWorkScheduleSeasonModel())
const clockTimeOptions = buildClockTimeOptions()
const loading = ref(false)
const saveLoading = ref(false)

/** 打开时拉取当前上下班时间配置并按季节回填（旧 SysCalendar.vue:285-313） */
watch(
  () => props.modelValue,
  async (visible) => {
    if (!visible) return
    loading.value = true
    try {
      const list = await getWorkScheduleInfoApi()
      const { summer: summerForm, winter: winterForm } = splitWorkScheduleInfo(list)
      Object.assign(summer, summerForm)
      Object.assign(winter, winterForm)
    } catch {
      ElMessage.warning('上下班时间配置加载失败')
    } finally {
      loading.value = false
    }
  },
  { immediate: true }
)

/** 保存：先校验后提交（LI-076） */
async function handleConfirm() {
  const result = validateWorkScheduleForms(summer, winter)
  if (!result.isOk) {
    ElMessage.warning(result.error)
    return
  }
  saveLoading.value = true
  try {
    await saveWorkScheduleApi(buildWorkScheduleSavePayload(summer, winter))
    ElMessage.success('保存成功')
    emit('saved')
    emit('update:modelValue', false)
  } catch {
    // 请求失败由拦截器统一提示，保持弹窗打开
  } finally {
    saveLoading.value = false
  }
}

/** 取消：仅关闭弹窗，不保存（LI-076 补齐旧代码缺失的 onCancel） */
function handleCancel() {
  emit('update:modelValue', false)
}
</script>

<template>
  <OaDialog
    :model-value="props.modelValue"
    title="工作时间设置"
    width="860px"
    :confirm-loading="saveLoading"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleConfirm"
    @cancel="handleCancel"
  >
    <div v-loading="loading" class="work-schedule-body">
      <div class="season-column">
        <h3 class="season-title">夏令时时间设置</h3>
        <div class="season-row">
          <span class="field-label required">夏令时开始日期：</span>
          <el-date-picker
            v-model="summer.effectiveDate"
            type="date"
            value-format="MM-dd"
            placeholder="请选择夏令时开始日期"
            class="date-picker"
          />
        </div>
        <div class="season-row">
          <span class="field-label required">夏令时结束日期：</span>
          <el-date-picker
            v-model="summer.endDate"
            type="date"
            value-format="MM-dd"
            placeholder="请选择夏令时结束日期"
            class="date-picker"
          />
        </div>
        <div class="season-row">
          <span class="field-label required">上午上班时间：</span>
          <el-select v-model="summer.morningStartTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">上午下班时间：</span>
          <el-select v-model="summer.morningEndTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">下午上班时间：</span>
          <el-select v-model="summer.afternoonStartTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">下午下班时间：</span>
          <el-select v-model="summer.afternoonEndTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
      </div>

      <div class="season-column">
        <h3 class="season-title">冬令时时间设置</h3>
        <div class="season-row">
          <span class="field-label required">冬令时开始日期：</span>
          <el-date-picker
            v-model="winter.effectiveDate"
            type="date"
            value-format="MM-dd"
            placeholder="请选择冬令时开始日期"
            class="date-picker"
          />
        </div>
        <div class="season-row">
          <span class="field-label required">冬令时结束日期：</span>
          <el-date-picker
            v-model="winter.endDate"
            type="date"
            value-format="MM-dd"
            placeholder="请选择冬令时结束日期"
            class="date-picker"
          />
        </div>
        <div class="season-row">
          <span class="field-label required">上午上班时间：</span>
          <el-select v-model="winter.morningStartTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">上午下班时间：</span>
          <el-select v-model="winter.morningEndTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">下午上班时间：</span>
          <el-select v-model="winter.afternoonStartTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
        <div class="season-row">
          <span class="field-label required">下午下班时间：</span>
          <el-select v-model="winter.afternoonEndTime" placeholder="请选择" class="time-select">
            <el-option v-for="item in clockTimeOptions" :key="item" :label="item" :value="item" />
          </el-select>
        </div>
      </div>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.work-schedule-body {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}

.season-column {
  flex: 1;
  min-width: 300px;
}

.season-title {
  margin: 0 0 12px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}

.season-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.field-label {
  min-width: 130px;
  font-size: var(--font-size-small);
  color: var(--text);
  text-align: right;

  &.required::before {
    content: '*';
    margin-right: 2px;
    color: var(--red);
  }
}

.date-picker,
.time-select {
  flex: 1;
}
</style>
