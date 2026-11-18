<template>
  <el-dialog
    :model-value="visible"
    title="兼职多岗位选择"
    width="480px"
    class="part-time-job-dialog"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :show-close="false"
    align-center
  >
    <div class="job-dialog-body">
      <p class="job-dialog-tip">检测到您的账号拥有多个兼职岗位，请选择本次登录的职务：</p>
      <el-radio-group v-model="selectedJobId" class="job-radio-group">
        <div v-for="job in jobs" :key="String(job.seqId)" class="job-radio-item">
          <el-radio :value="job.seqId">
            <span class="job-org">{{ job.orgName }}</span>
            <span class="job-sep">-</span>
            <span class="job-station">{{ job.stationName }}</span>
          </el-radio>
        </div>
      </el-radio-group>
    </div>
    <template #footer>
      <div class="job-dialog-footer">
        <el-button type="primary" :loading="loading" @click="handleConfirm">
          确认进入系统
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import type { StaffPartTimeJob } from '@/api'

const props = withDefaults(
  defineProps<{
    visible: boolean
    jobs?: StaffPartTimeJob[]
    loading?: boolean
  }>(),
  {
    visible: false,
    jobs: () => [],
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'confirm', jobId: number | string): void
}>()

const selectedJobId = ref<number | string>(0)

watch(
  () => props.jobs,
  (newJobs) => {
    const firstSeqId = newJobs && newJobs.length > 0 ? newJobs[0].seqId : undefined
    // 空串非空守卫：后端 Jackson2Object 把 null 序列化为 ""，严禁把空串当岗位 ID（铁律④）
    selectedJobId.value =
      firstSeqId !== undefined && firstSeqId !== null && firstSeqId !== '' ? firstSeqId : 0
  },
  { immediate: true }
)

function handleConfirm(): void {
  emit('confirm', selectedJobId.value)
}
</script>

<style scoped lang="scss">
.part-time-job-dialog {
  border-radius: var(--radius-dialog);
}

.job-dialog-body {
  padding: 10px 0;
}

.job-dialog-tip {
  font-size: var(--font-size-small);
  color: var(--muted);
  margin-bottom: 16px;
  line-height: var(--line-height-base);
}

.job-radio-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.job-radio-item {
  display: flex;
  align-items: center;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius-button);
  background-color: var(--card);
  transition: border-color 0.16s;

  &:hover {
    border-color: var(--blue-light-5);
  }
}

.job-org {
  font-weight: 500;
  color: var(--text);
}

.job-sep {
  margin: 0 6px;
  color: var(--muted);
}

.job-station {
  color: var(--blue);
}

.job-dialog-footer {
  display: flex;
  justify-content: flex-end;
}
</style>
