<script setup lang="ts">
/**
 * 租客信息与 8 类经营台账详情页外壳（T-0031，/management/index）
 * 对照旧前端：src/views/management/Index.vue:1-2268（2268 行超大组件拆分）
 * 拆分落地：本外壳仅负责「信息类型」页签切换（旧 handleType，:1607-1609）、
 * 返回按钮（旧 reback，:2000-2005）、只读模式 isScan 判定（任务卡 §6.2）与
 * 租户信息行加载（旧 pom，:1619-1633），8 类台账下沉至 components/ 七个 ≤400 行子组件。
 *
 * LI-110 落实：① 26 处硬编码地址收敛 src/api/management（环境变量化）；
 * ② 13 处未注册 vue-datepicker-local 替换 el-date-picker（分布在各子组件）；
 * ③ slot="type" 列渲染失效修复（各子组件标准 el-table-column）。
 *
 * 行为差异（已在 docs/checklists/management.md 第八节登记）：
 * - 旧 init 一次性并发拉取 7 个台账列表（:1610-1618），新仓按当前页签懒加载；
 * - 旧 type=6 无模板分支、type=10 为永不填充的死表格，新仓按任务卡实现退租查看/编辑。
 */
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { selectManagementTenantApi, type ManagementTenantInfo } from '@/api/management'
import { normalizeLegacyList } from '../composables/useManagementPure'
import { MANAGEMENT_TYPE, MANAGEMENT_TYPE_TABS } from '../types'
import TenantInfoSection from '../components/TenantInfoSection.vue'
import UtilityFeeSection from '../components/UtilityFeeSection.vue'
import CarportSection from '../components/CarportSection.vue'
import RentRegisterSection from '../components/RentRegisterSection.vue'
import ParkingFeeStatSection from '../components/ParkingFeeStatSection.vue'
import ParkingCardSection from '../components/ParkingCardSection.vue'
import LeaseSurrenderSection from '../components/LeaseSurrenderSection.vue'

const route = useRoute()
const router = useRouter()

/** 项目 ID（旧各方法经 this.$route.query.projectId 取用，Index.vue:1620,2151 等） */
const projectId = computed(() => String(route.query.projectId ?? ''))

/** 只读查看模式（任务卡 §6.2：isScan==='true' 隐藏新增/保存/修改/删除/导入） */
const isScan = computed(() => route.query.isScan === 'true')

/** 当前信息类型（旧 data.type，默认 0 租户信息登记） */
const activeType = ref<number>(MANAGEMENT_TYPE.TENANT)

/** 租户信息行集合（旧 pom：management_select1.php 回填 this.param = res.data[0]；
 *  新仓保留全部响应行：首行回填表单，全部行作合同历史记录表） */
const tenantRows = ref<ManagementTenantInfo[]>([])
const tenantLoading = ref(false)

async function loadTenantInfo() {
  if (!projectId.value) return
  tenantLoading.value = true
  try {
    const res = await selectManagementTenantApi(projectId.value)
    tenantRows.value = normalizeLegacyList(res).list
  } finally {
    tenantLoading.value = false
  }
}

/** 页签切换（旧 handleType；el-radio-group change 载荷为 string | number | boolean | undefined） */
function handleTypeChange(type: number | string | boolean | undefined) {
  activeType.value = Number(type)
}

/** 退租查看态请求进入编辑态（任务卡 §6.2.7：type=6 查看 / type=10 编辑） */
function handleSurrenderEditRequest() {
  activeType.value = MANAGEMENT_TYPE.SURRENDER_EDIT
}

/** 退租编辑态取消，返回查看态 */
function handleSurrenderEditCancel() {
  activeType.value = MANAGEMENT_TYPE.SURRENDER_VIEW
}

/** 返回列表（旧 reback，:2000-2005） */
function goBack() {
  void router.push({ path: '/managementinfo/index' })
}

/** 租户/退租保存后刷新租户行（保持整行回传数据同步） */
function handleTenantSaved() {
  void loadTenantInfo()
}

/**
 * 同路由 ?projectId= 切换（AGENTS.md §4 铁律⑤，T-0069 返工 P1-1）：
 * SPA 在 /management/index?projectId=P-1001 与 ?projectId=P-2002 间切换时不重筑组件，
 * 仅 onMounted 拉一次会残留上一条项目的租户行（在页签内编辑保存即构成跨项目脏写）。
 * 故切换时先清空租户行并把页签复位到租户信息登记（卸下当前台账子分区，
 * 连带卸载其弹窗态），再按新项目重查租户信息。
 * 非 immediate：首载由 onMounted(loadTenantInfo) 负责，避免重复请求。
 */
watch(projectId, (next) => {
  tenantRows.value = []
  activeType.value = MANAGEMENT_TYPE.TENANT
  if (!next) return
  void loadTenantInfo()
})

onMounted(loadTenantInfo)
</script>

<template>
  <div class="management-detail-view">
    <div class="detail-header card">
      <el-radio-group :model-value="activeType" @change="handleTypeChange">
        <el-radio-button v-for="tab in MANAGEMENT_TYPE_TABS" :key="tab.type" :value="tab.type">
          {{ tab.label }}
        </el-radio-button>
      </el-radio-group>
      <el-button class="back-button" @click="goBack">返回列表</el-button>
    </div>

    <TenantInfoSection
      v-if="activeType === MANAGEMENT_TYPE.TENANT"
      :project-id="projectId"
      :is-scan="isScan"
      :tenant-rows="tenantRows"
      :loading="tenantLoading"
      @saved="handleTenantSaved"
    />

    <UtilityFeeSection
      v-else-if="activeType === MANAGEMENT_TYPE.ELECTRICITY || activeType === MANAGEMENT_TYPE.WATER"
      :key="activeType"
      :project-id="projectId"
      :is-scan="isScan"
      :fee-kind="activeType === MANAGEMENT_TYPE.ELECTRICITY ? 'power' : 'water'"
    />

    <CarportSection
      v-else-if="activeType === MANAGEMENT_TYPE.CARPORT"
      :project-id="projectId"
      :is-scan="isScan"
    />

    <RentRegisterSection
      v-else-if="activeType === MANAGEMENT_TYPE.RENT"
      :project-id="projectId"
      :is-scan="isScan"
    />

    <ParkingFeeStatSection
      v-else-if="activeType === MANAGEMENT_TYPE.PARKING_FEE_STAT"
      :project-id="projectId"
      :is-scan="isScan"
    />

    <ParkingCardSection
      v-else-if="activeType === MANAGEMENT_TYPE.PARKING_CARD"
      :project-id="projectId"
      :is-scan="isScan"
    />

    <LeaseSurrenderSection
      v-else-if="
        activeType === MANAGEMENT_TYPE.SURRENDER_VIEW ||
        activeType === MANAGEMENT_TYPE.SURRENDER_EDIT
      "
      :project-id="projectId"
      :is-scan="isScan"
      :tenant-rows="tenantRows"
      :loading="tenantLoading"
      :edit-mode="activeType === MANAGEMENT_TYPE.SURRENDER_EDIT"
      @saved="handleTenantSaved"
      @request-edit="handleSurrenderEditRequest"
      @cancel-edit="handleSurrenderEditCancel"
    />
  </div>
</template>

<style scoped lang="scss">
.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px 20px;
  flex-wrap: wrap;
}

.back-button {
  margin-left: auto;
}
</style>
