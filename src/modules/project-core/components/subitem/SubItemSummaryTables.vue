<script setup lang="ts">
/**
 * 分项管理 - 对上成本 / 对下成本 / 法务详情静态汇总（T-0032）
 * 旧 manageSubItem/UpStreamCost.vue、DownStreamCost.vue、LegalCase.vue 均为仅一行文字占位，
 * 新仓保留汇总占位并提供前往对应台账页的跳转入口（任务卡 §6.4）。
 */
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = withDefaults(
  defineProps<{ kind?: 'upstream' | 'downstream' | 'legal'; projectId?: string }>(),
  {
    kind: 'legal',
    projectId: ''
  }
)
const router = useRouter()
const title = computed(() => {
  if (props.kind === 'upstream') return '对上成本数据'
  if (props.kind === 'downstream') return '对下成本数据'
  return '法务详情'
})
const description = computed(() => {
  if (props.kind === 'upstream')
    return '对上成本数据汇总（业主合同/计量/收入口径），详细台账请前往合同项目台账查看。'
  if (props.kind === 'downstream')
    return '对下成本数据汇总（分包/材料/机械等成本口径），详细台账请前往合同项目台账查看。'
  return '项目法务案件与冻结情况汇总，详细案件请前往法务台账查看。'
})
const targetPath = computed(() =>
  props.kind === 'legal' ? '/project/legal' : '/project/contractTest'
)

function goLedger(): void {
  router.push({
    path: targetPath.value,
    query: props.projectId ? { projectId: props.projectId } : undefined
  })
}
</script>

<template>
  <div class="subitem-summary">
    <el-descriptions :column="1" border>
      <el-descriptions-item label="汇总类型">{{ title }}</el-descriptions-item>
      <el-descriptions-item label="说明">{{ description }}</el-descriptions-item>
    </el-descriptions>
    <div class="summary-actions">
      <el-button type="primary" @click="goLedger">前往对应台账</el-button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.subitem-summary {
  padding: 8px 0;
}
.summary-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
</style>
