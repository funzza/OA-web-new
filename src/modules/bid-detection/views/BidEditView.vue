<script setup lang="ts">
/**
 * 投标项目修改主视图（T-0030，/bid/edit · 可编辑）
 * 对照旧前端：src/views/bid/Edit.vue:1-749（isFormEdit 恒 true）
 * - 初始化：字典 tenderMethod/projectCate、省份列表、详情 GET /busi/bid/getBid（旧 :535-548）
 * - 校验：复刻旧 validator.js 规则引擎，实际生效的 6 个顶层字段（tenderee/projectName/
 *   projectCost/bidOpenDate/projectOverview/biddingUrl）；outfee 四条 required 为旧死校验，
 *   本仓不擅自加严（候选旧问题已上报）
 * - 提交：buildBidUpdatePayload 组装（bidOpenDate 转时间戳、outfee/wfBaseMsg 嵌套、
 *   「其他」类别回写 projectCateName）→ POST /busi/bid/updateBid
 * - LI-109③：补齐旧缺失的 projectCate '|' 拆分回填，与列表/详情三处一致
 * - 命中旧 ignoreAuthPage 白名单（meta.skipMenuAuth，whitelist.ts:62）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import OaErrorState from '@/components/error-state/OaErrorState.vue'
import BidProjectFormSection from '../components/BidProjectFormSection.vue'
import BidOutfeeSection from '../components/BidOutfeeSection.vue'
import BidAttachSection from '../components/BidAttachSection.vue'
import BidSealUseList from '../components/BidSealUseList.vue'
import BidLicenceUseList from '../components/BidLicenceUseList.vue'
import {
  getBidApi,
  updateBidApi,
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
  createBidWfBaseMsgModel,
  type BidFormModel,
  type BidOutfeeModel,
  type BidWfBaseMsgModel
} from '../types'
import {
  buildBidUpdatePayload,
  buildSaveErrorMessage,
  findFirstInvalidBidField,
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
const wfBaseMsg = reactive<BidWfBaseMsgModel>(createBidWfBaseMsgModel())
const attachs = ref<BidAttachItem[]>([])
const sealUses = ref<BidSealUseItem[]>([])
const licUses = ref<BidLicenceUseItem[]>([])

const tenderMethodOptions = ref<DictOption[]>([])
const projectCateOptions = ref<DictOption[]>([])
const provinces = ref<AreaItem[]>([])
const cities = ref<AreaItem[]>([])

const isOtherProject = ref(false)
const otherProjectCate = ref('')
const loadError = ref<string | boolean>(false)

const bidIdParam = computed(() => toText(route.query.bidId).trim())
const isMissingBidId = computed(() => bidIdParam.value === '')

/** 首个校验失败字段（旧 ok() = validateForm(form)，驱动保存按钮禁用） */
const invalidField = computed(() => findFirstInvalidBidField(form))

/** 字典与省份并行加载（旧 :535-548 init） */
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

/** 城市联动（旧 :612-624 getProvinces/getCurCities） */
async function loadCities(province: number | string) {
  if (province === '' || province === null || province === undefined) return
  try {
    const cityList = await listSubAreaApi(province)
    cities.value = Array.isArray(cityList) ? cityList : []
  } catch {
    cities.value = []
  }
}

/** 字符串化后端值 */
function toText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
}

/** 回填详情（旧 :550-595 getProject；LI-109③ 补齐 '|' 拆分回填） */
function applyDetail(detail: BidDetail) {
  attachs.value = Array.isArray(detail.attachs) ? detail.attachs : []

  // 主键类字段保留后端原始类型（旧直接赋 res.data 原值）
  form.bidId = detail.bidId ?? ''
  form.wfInstId = detail.wfInstId ?? ''
  // 省内外标志：后端 StmBid.isProvince（StmBid.java:51-52）随详情返回，
  // 旧 Edit.vue:574-578 通用回填 + :686-688 展平提交，新前端原样往返保持载荷形状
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
  // 旧 Edit.vue:103-111 资质要求模板整块注释、恒为空串，故详情不回填，
  // 仅由 createBidFormModel() 初始化为 '' 并随提交体展平携带（旧 :679-710）
  form.applyManName = toText(detail.registrantName)

  // 费用支出明细（旧 :565-569）
  const detailOutfee = detail.outfee || {}
  outfee.ohterFee = toText(detailOutfee.ohterFee)
  outfee.costIncome = toText(detailOutfee.costIncome)
  outfee.partnerUnit = toText(detailOutfee.partnerUnit)
  outfee.partnerRela = toText(detailOutfee.partnerRela)

  // 流程基础信息（旧 :560-564，随提交体透传）
  const detailWfBaseMsg = detail.wfBaseMsg || {}
  wfBaseMsg.importance = toText(detailWfBaseMsg.importance) || '1'
  wfBaseMsg.wfTitle = toText(detailWfBaseMsg.wfTitle)
  wfBaseMsg.wfId = toText(detailWfBaseMsg.wfId)

  // 项目所在地（旧 :553 触发城市联动；province/city 已在上面赋原值）
  if (form.province !== '' && form.province !== null && form.province !== undefined) {
    void loadCities(form.province)
  }

  // 项目分类「其他」拆分回填（LI-109③）
  const parts = splitProjectCateValue(detail.projectCate)
  form.projectCate = parts.code
  isOtherProject.value = parts.isOther
  otherProjectCate.value = parts.otherName
  form.projectCateName = toText(detail.projectCateName)

  // 开标时间回填为 YYYY-MM-DD（旧 :587-590 转 Date 对象供日期选择器使用）
  form.bidOpenDate = formatDateText(detail.bidOpenDate)

  sealUses.value = Array.isArray(detail.sealUses) ? detail.sealUses : []
  licUses.value = Array.isArray(detail.licUses) ? detail.licUses : []
}

/** 加载详情（P0-8 前置校验 bidId，缺失时不发 getBidApi('')） */
async function getProject() {
  if (isMissingBidId.value) return
  loadError.value = false
  try {
    const detail = await getBidApi(bidIdParam.value)
    applyDetail(detail || {})
  } catch (error) {
    loadError.value =
      error instanceof Error && error.message.trim()
        ? error.message.trim()
        : '投标项目加载失败，请稍后重试'
  }
}

/** 全字段重置（AGENTS.md 铁律5：严禁残留上一条记录的 id/子表/附件） */
function resetFormState() {
  Object.assign(form, createBidFormModel())
  Object.assign(outfee, createBidOutfeeModel())
  Object.assign(wfBaseMsg, createBidWfBaseMsgModel())
  attachs.value = []
  sealUses.value = []
  licUses.value = []
  cities.value = []
  isOtherProject.value = false
  otherProjectCate.value = ''
  loadError.value = false
}

/** 同路由 ?bidId= 切换：先全字段重置再重载（SPA 同路由不重筑组件，防旧快照反向覆盖） */
watch(
  () => route.query.bidId,
  () => {
    resetFormState()
    if (isMissingBidId.value) return
    if (provinces.value.length === 0 && tenderMethodOptions.value.length === 0) {
      void loadDictAndArea()
    }
    void getProject()
  }
)

/** 表单字段更新（字段联合 + 分组收窄，清除字符串键弱类型映射） */
function handleUpdateField(field: keyof BidFormModel, value: unknown) {
  switch (field) {
    // 主键与区域 ID 保留后端 Long 原始类型（number | string 联合）
    case 'bidId':
    case 'wfInstId':
    case 'isProvince':
    case 'province':
    case 'city':
    case 'applyMan':
      form[field] = typeof value === 'number' || typeof value === 'string' ? value : ''
      break
    // 文本类字段收敛为字符串；null/undefined 归一为空串（防 Jackson null→"" 之外的裸空值）
    default:
      form[field] = value === null || value === undefined ? '' : String(value)
      break
  }
}

/** 费用明细字段更新（BidOutfeeModel 全为字符串字段，空值归一为空串） */
function handleOutfeeUpdateField(field: keyof BidOutfeeModel, value: unknown) {
  outfee[field] = value === null || value === undefined ? '' : String(value)
}

/** 附件更新 */
function handleAttachUpdate(value: BidAttachItem[]) {
  attachs.value = value
}

/** 「其他」类别附加名称更新 */
function handleOtherCateUpdate(value: string) {
  otherProjectCate.value = value
}

/** 项目类别变更（旧 :597-609 selProjectCate：回写名称并按是否含「其他」切换附加输入） */
function handleCateChange(value: string) {
  const matched = projectCateOptions.value.find((item) => item.value === value)
  form.projectCateName = matched ? matched.label : ''
  isOtherProject.value = Boolean(matched && matched.label.includes('其他'))
}

/** 省份变更联动城市（旧 :85 @change="getCurCities"） */
function handleProvinceChange(value: string) {
  void loadCities(value)
}

/** 工程造价万元提示（复刻旧 :487-495 watch） */
watch(
  () => form.projectCost,
  (value) => {
    if (shouldWarnCostInWan(value, form.wfInstId)) {
      ElMessage.warning({ message: '金额单位为万元，您确定输入金额正确吗？', duration: 2000 })
    }
  }
)

/** 保存提交（旧 :711-728 onSubmit） */
async function handleSubmit() {
  if (invalidField.value) {
    ElMessage.warning({
      message: invalidField.value.message,
      duration: buildSaveErrorMessage(invalidField.value.message)
    })
    return
  }

  const built = buildBidUpdatePayload({
    form,
    outfee,
    wfBaseMsg,
    attachs: attachs.value,
    isOtherProject: isOtherProject.value,
    otherProjectCate: otherProjectCate.value
  })
  if (!built.ok) {
    ElMessage.error({ message: built.message })
    return
  }

  try {
    await updateBidApi(built.payload)
    ElMessage.success({ message: '修改成功！', duration: 1500 })
    router.back()
  } catch {
    // 错误提示由 http 统一拦截器弹出
  }
}

/** 返回项目列表（旧 :729-733 goBidManage） */
function goBidManage() {
  router.push('/bid/manage')
}

onMounted(() => {
  if (isMissingBidId.value) return
  void loadDictAndArea()
  void getProject()
})
</script>

<template>
  <div class="bid-edit-view">
    <div v-if="isMissingBidId" class="detail-card">
      <OaErrorState
        variant="missing-param"
        title="缺少项目参数"
        description="缺少投标项目参数，请从项目列表进入查看或修改"
        show-back
        back-text="返回项目列表"
        @back="goBidManage"
      />
    </div>

    <div v-else-if="loadError" class="detail-card">
      <OaErrorState
        variant="error"
        title="投标项目加载失败"
        :description="typeof loadError === 'string' ? loadError : undefined"
        show-back
        back-text="返回项目列表"
        @retry="getProject"
        @back="goBidManage"
      />
    </div>

    <template v-else>
      <div class="detail-card">
        <div class="detail-toolbar">
          <el-button @click="goBidManage">返回项目列表</el-button>
          <el-button
            type="primary"
            class="save-button"
            :disabled="invalidField !== null"
            @click="handleSubmit"
          >
            保存
          </el-button>
        </div>
      </div>

      <div class="detail-card">
        <p class="card-title">项目修改</p>

        <BidProjectFormSection
          :form="form"
          :tender-method-options="tenderMethodOptions"
          :project-cate-options="projectCateOptions"
          :province-options="provinces"
          :city-options="cities"
          :readonly="false"
          :is-other-project="isOtherProject"
          :other-project-cate="otherProjectCate"
          @update-field="handleUpdateField"
          @cate-change="handleCateChange"
          @province-change="handleProvinceChange"
          @update:other-project-cate="handleOtherCateUpdate"
        />

        <BidAttachSection
          :attachs="attachs"
          :readonly="false"
          @update:attachs="handleAttachUpdate"
        />

        <BidOutfeeSection
          :outfee="outfee"
          :readonly="false"
          @update-field="handleOutfeeUpdateField"
        />

        <BidSealUseList :seal-uses="sealUses" />

        <BidLicenceUseList :lic-uses="licUses" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.bid-edit-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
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

  .save-button {
    margin-left: auto;
  }
}

.card-title {
  margin: 0 0 16px;
  font-size: var(--font-size-medium);
  font-weight: 600;
  color: var(--text);
}
</style>
