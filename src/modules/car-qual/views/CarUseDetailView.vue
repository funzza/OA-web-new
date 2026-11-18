<script setup lang="ts">
/**
 * 使用情况详情主视图（T-0025，/car/carusedetail，meta.skipMenuAuth）
 * 对照旧前端：src/views/car/use_condition/carUseDetail.vue:1-425
 * LI-100③：旧 :255-257 isFormEdit() { return false; } 恒为只读，编辑分支（含保存/提交）
 * 为死代码；本视图按真实只读详情展示，保留「返回使用情况汇总」操作，
 * 不再加载仅服务于死编辑分支的字典 carUserType 与可用车辆列表。
 * 详情接口：GET /busi/caruse/info（参数 wfInstId，旧 :279-281 路由查询参数名原样保留）
 * T-0066 返工项 2：监听 route.query.wfInstId 切换重拉，loadDetail 入口先全量重置表单
 */
import { reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getCarUseInfoApi } from '@/api/car-qual'
import { pickCarUseDetailForm } from '../composables/carQualPure'
import type { CarUseDetailForm } from '../types'
import { createCarUseDetailForm } from '../types'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const form = reactive<CarUseDetailForm>(createCarUseDetailForm())

/** 获取详情并回填（复刻旧 :288-323，日期统一 yyyy-MM-dd 文本） */
async function loadDetail() {
  // T-0066 返工项 2：入口（含无 wfInstId 早退分支之前）先全量重置，
  // 防止 SPA 内 wfInstId 切换或变空时残留上一单的可选字段（铁律⑤）
  Object.assign(form, createCarUseDetailForm())
  const wfInstId = route.query.wfInstId
  if (!wfInstId) return
  loading.value = true
  try {
    const detail = await getCarUseInfoApi({ wfInstId: String(wfInstId) })
    Object.assign(form, pickCarUseDetailForm(detail))
  } finally {
    loading.value = false
  }
}

/** 返回使用情况汇总（对齐旧 :417-421） */
function goBackUse() {
  router.push('/car/caruse')
}

/** wfInstId 切换（含首屏 immediate）即重拉详情，替换裸 onMounted 单次加载 */
watch(
  () => route.query.wfInstId,
  () => {
    void loadDetail()
  },
  { immediate: true }
)
</script>

<template>
  <div v-loading="loading" class="car-use-detail-view">
    <div class="detail-card">
      <div class="detail-actions">
        <el-button type="primary" @click="goBackUse">返回使用情况汇总</el-button>
      </div>

      <h3 class="detail-title">用车申请单</h3>

      <el-descriptions :column="2" border>
        <el-descriptions-item label="申请人">
          {{ form.applyManName || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="申请日期">
          {{ form.applyDate || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="申请用途">
          {{ form.useTypeName || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="车牌号">
          {{ form.carNo || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="目的地">
          {{ form.destination || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="出发时间">
          {{ form.beginTime || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="预计返回时间">
          {{ form.expectBackTime || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="实际返回时间">
          {{ form.endTime || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="外出公里数">
          {{ form.beginMiles || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="返回公里数">
          {{ form.endMiles || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="实际用车公里数">
          {{ form.miles || '-' }}
        </el-descriptions-item>
        <el-descriptions-item label="用车事由">
          {{ form.useReason || '-' }}
        </el-descriptions-item>
      </el-descriptions>
    </div>
  </div>
</template>

<style scoped lang="scss">
.detail-card {
  padding: 16px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.detail-actions {
  display: flex;
  justify-content: space-between;
  margin-bottom: 14px;
}

.detail-title {
  margin: 0 0 14px;
  font-size: var(--font-size-base);
  font-weight: 600;
  color: var(--text);
}
</style>
