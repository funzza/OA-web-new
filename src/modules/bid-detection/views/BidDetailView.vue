<script setup lang="ts">
/**
 * 投标项目详情主视图（T-0030，/bid/detail · 只读）
 * 对照旧前端：src/views/bid/Detail.vue:1-750（isFormEdit 恒 false，保存按钮在旧模板中被注释）
 * - 初始化：并行加载字典 tenderMethod/projectCate、省份列表与详情 GET /busi/bid/getBid（旧 :534-548）
 * - 「其他」项目分类按 '|' 拆分回填（旧 :579-586，本卡统一为纯函数）
 * - 只读态展示立项主信息、费用支出明细、招标公告截图、公章明细、证照明细
 * - 命中旧 ignoreAuthPage 白名单（meta.skipMenuAuth，whitelist.ts:31）
 */
import { onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import BidProjectFormSection from '../components/BidProjectFormSection.vue'
import BidOutfeeSection from '../components/BidOutfeeSection.vue'
import BidAttachSection from '../components/BidAttachSection.vue'
import BidSealUseList from '../components/BidSealUseList.vue'
import BidLicenceUseList from '../components/BidLicenceUseList.vue'
import {
  getBidApi,
  type BidAttachItem,
  type BidDetail,
  type BidLicenceUseItem,
  type BidSealUseItem
} from '@/api/bid-detection'
import { getCustomDictValByKeyCodeApi } from '@/api/sys/dict'
import { listProvinceApi, listSubAreaApi, type AreaItem } from '@/api/system/entConfig'
import {
  createBidFormModel,
  createBidOutfeeModel,
  type BidFormModel,
  type BidOutfeeModel
} from '../types'
import {
  formatDateText,
  shouldWarnCostInWan,
  splitProjectCateValue,
  toDictOptions,
  type DictOption
} from '../composables/useBidDetectionPure'

const route = useRoute()
const router = useRouter()

const form = reactive<BidFormModel>(createBidFormModel())
const outfee = reactive<BidOutfeeModel>(createBidOutfeeModel())
const attachs = ref<BidAttachItem[]>([])
const sealUses = ref<BidSealUseItem[]>([])
const licUses = ref<BidLicenceUseItem[]>([])

const tenderMethodOptions = ref<DictOption[]>([])
const projectCateOptions = ref<DictOption[]>([])
const provinces = ref<AreaItem[]>([])
const cities = ref<AreaItem[]>([])

const isOtherProject = ref(false)
const otherProjectCate = ref('')

/** 字典与省份并行加载（旧 :534-548 init） */
async function loadDictAndArea() {
  try {
    const [tenderMethod, projectCate] = await Promise.all([
      getCustomDictValByKeyCodeApi('tenderMethod'),
      getCustomDictValByKeyCodeApi('projectCate')
    ])
    tenderMethodOptions.value = toDictOptions(tenderMethod || [])
    projectCateOptions.value = toDictOptions(projectCate || [])
    const provinceList = await listProvinceApi()
    provinces.value = Array.isArray(provinceList) ? provinceList : []
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 城市联动（旧 :629-636 getCurCities） */
async function loadCities(province: number | string) {
  if (province === '' || province === null || province === undefined) return
  try {
    const cityList = await listSubAreaApi(province)
    cities.value = Array.isArray(cityList) ? cityList : []
  } catch {
    cities.value = []
  }
}

/** 字符串化后端值（Long/Date 等统一转字符串进入表单模型） */
function toText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

/** 回填详情（旧 :549-607 getProject） */
function applyDetail(detail: BidDetail) {
  attachs.value = Array.isArray(detail.attachs) ? detail.attachs : []

  // 主键类字段保留后端原始类型（旧直接赋 res.data 原值）
  form.bidId = detail.bidId ?? ''
  form.wfInstId = detail.wfInstId ?? ''
  // 省内外标志：后端 StmBid.isProvince（StmBid.java:51-52）随详情返回，
  // 旧 Detail.vue:573-577 通用回填，新前端同步回填保持与旧页展示数据一致
  form.isProvince = detail.isProvince ?? ''
  form.province = detail.province ?? ''
  form.city = detail.city ?? ''
  form.applyMan = detail.registrant ?? ''
  form.projectCode = toText(detail.projectCode)
  form.projectName = toText(detail.projectName)
  form.tenderee = toText(detail.tenderee)
  form.tenderMethod = toText(detail.tenderMethod)
  form.projectCost = toText(detail.projectCost)
  form.otherRequest = toText(detail.otherRequest)
  form.projectOverview = toText(detail.projectOverview)
  form.biddingUrl = toText(detail.biddingUrl)
  // qualiRequest 保真：后端无该列（quali_request 仅存于 StmDepositPay.java:45-46），
  // 旧 Detail.vue:104-112 资质要求模板整块注释、恒为空串，故详情不回填，
  // 表单模型该键仅由 createBidFormModel() 初始化为 ''（提交体保真见 Edit 页）
  form.applyManName = toText(detail.registrantName)

  // 费用支出明细（旧 :565-569 outfee 回填）
  const detailOutfee = detail.outfee || {}
  outfee.ohterFee = toText(detailOutfee.ohterFee)
  outfee.costIncome = toText(detailOutfee.costIncome)
  outfee.partnerUnit = toText(detailOutfee.partnerUnit)
  outfee.partnerRela = toText(detailOutfee.partnerRela)

  // 项目所在地（旧 :553 触发城市联动；province/city 已在上面赋原值）
  if (form.province !== '' && form.province !== null && form.province !== undefined) {
    void loadCities(form.province)
  }

  // 项目分类「其他」拆分回填（旧 :579-586）
  const parts = splitProjectCateValue(detail.projectCate)
  form.projectCate = parts.code
  isOtherProject.value = parts.isOther
  otherProjectCate.value = parts.otherName
  form.projectCateName = toText(detail.projectCateName)

  // 开标时间只读格式化（旧 :603-605）
  form.bidOpenDate = formatDateText(detail.bidOpenDate)

  sealUses.value = Array.isArray(detail.sealUses) ? detail.sealUses : []
  licUses.value = Array.isArray(detail.licUses) ? detail.licUses : []

  // 工程造价万元提示（旧 :488-496 watch）
  if (shouldWarnCostInWan(detail.projectCost, detail.wfInstId)) {
    ElMessage.warning({ message: '金额单位为万元，您确定输入金额正确吗？', duration: 2000 })
  }
}

/** 加载详情（旧 :549-552） */
async function getProject() {
  try {
    const detail = await getBidApi(toText(route.query.bidId))
    applyDetail(detail || {})
  } catch {
    // 错误提示由 http 统一拦截器弹出（含缺 bidId 时后端「缺少bidId」）
  }
}

/** 全字段重置（AGENTS.md 铁律5：严禁残留上一条记录的 id/子表/附件） */
function resetFormState() {
  Object.assign(form, createBidFormModel())
  Object.assign(outfee, createBidOutfeeModel())
  attachs.value = []
  sealUses.value = []
  licUses.value = []
  cities.value = []
  isOtherProject.value = false
  otherProjectCate.value = ''
}

/** 同路由 ?bidId= 切换：先全字段重置再重载（SPA 同路由不重筑组件，防旧快照反向覆盖） */
watch(
  () => route.query.bidId,
  () => {
    resetFormState()
    void getProject()
  }
)

/** 返回项目列表（旧 :730-734 goBidManage） */
function goBidManage() {
  router.push('/bid/manage')
}

onMounted(() => {
  void loadDictAndArea()
  void getProject()
})
</script>

<template>
  <div class="bid-detail-view">
    <div class="detail-card">
      <div class="detail-toolbar">
        <el-button type="primary" @click="goBidManage">返回项目列表</el-button>
      </div>
    </div>

    <div class="detail-card">
      <p class="card-title">项目详情</p>

      <BidProjectFormSection
        :form="form"
        :tender-method-options="tenderMethodOptions"
        :project-cate-options="projectCateOptions"
        :province-options="provinces"
        :city-options="cities"
        readonly
        :is-other-project="isOtherProject"
        :other-project-cate="otherProjectCate"
      />

      <BidAttachSection v-model:attachs="attachs" readonly />

      <BidOutfeeSection :outfee="outfee" readonly />

      <BidSealUseList :seal-uses="sealUses" />

      <BidLicenceUseList :lic-uses="licUses" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.bid-detail-view {
  display: flex;
  flex-direction: column;
  gap: 16px;

  /* 澄空只读表面区分：覆盖 Element Plus readonly 输入框默认白底，与编辑态视觉区分 */
  :deep(.el-input__wrapper),
  :deep(.el-textarea__inner) {
    background-color: var(--input-readonly-bg);
    box-shadow: 0 0 0 1px var(--input-readonly-border) inset;

    &:hover {
      box-shadow: 0 0 0 1px var(--input-readonly-border) inset;
    }

    &:focus,
    &.is-focus {
      box-shadow: 0 0 0 1px var(--readonly-focus-outline) inset;
    }
  }

  :deep(.el-input__inner),
  :deep(.el-textarea__inner) {
    color: var(--input-readonly-text);
    cursor: default;
  }
}

.detail-card {
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  padding: 16px 20px;
}

.detail-toolbar {
  display: flex;
  gap: 8px;
}

.card-title {
  margin: 0 0 16px;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}
</style>
