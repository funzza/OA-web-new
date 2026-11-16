<template>
  <div class="licence-wf-info">
    <!-- 证照使用流程信息表（旧 LicenceWfInfo.vue:70-123） -->
    <el-table :data="licenceWf" border size="small" class="licence-wf-table">
      <el-table-column prop="wfTitle" label="流程标题" min-width="220" show-overflow-tooltip />
      <el-table-column prop="applyManName" label="申请人" width="110" />
      <el-table-column prop="applyDate" label="申请时间" width="130" />
      <el-table-column prop="backTime" label="预计还证时间" width="130" />
      <el-table-column prop="useDesc" label="用途说明" min-width="200" show-overflow-tooltip />
    </el-table>
  </div>
</template>

<script setup lang="ts">
/**
 * 证照使用流程信息表（任务卡 T-0049 公共子组件 S5）
 * 对照旧前端 LicenceWfInfo.vue（134 行）：
 * - 88-91（licenceId watch）、100-123（loadData：getWfBylicenceId + 日期格式化）
 * 接口：GET busi/licenceuse/getWfBylicenceId（getWfByLicenceIdApi）
 */

import { onMounted, ref, watch } from 'vue'
import { getWfByLicenceIdApi } from '@/api/flow/admin-seal-licence'
import { formatDateDisplay } from '../../utils/date'

/** 流程信息展示行 */
interface LicenceWfInfoRow {
  wfTitle: string
  applyManName: string
  applyDate: string
  backTime: string
  useDesc: string
}

const props = withDefaults(
  defineProps<{
    /** 证照 ID，为空不请求 */
    licenceId?: string | number
  }>(),
  {
    licenceId: ''
  }
)

const licenceWf = ref<LicenceWfInfoRow[]>([])

async function loadData() {
  if (props.licenceId === '' || props.licenceId === null || props.licenceId === undefined) {
    licenceWf.value = []
    return
  }
  try {
    const res = await getWfByLicenceIdApi({ licenceId: props.licenceId })
    const use = res.licenceUse
    if (use) {
      licenceWf.value = [
        {
          wfTitle: (res.wfBaseMsg?.wfTitle as string) || '',
          applyManName: use.applyManName || '',
          applyDate: formatDateDisplay(use.applyDate),
          backTime: formatDateDisplay(use.backTime),
          useDesc: use.useDesc || ''
        }
      ]
    } else {
      licenceWf.value = []
    }
  } catch {
    licenceWf.value = []
  }
}

watch(
  () => props.licenceId,
  () => {
    loadData()
  }
)

onMounted(() => {
  loadData()
})
</script>

<style scoped lang="scss">
.licence-wf-table {
  width: 100%;
}
</style>
