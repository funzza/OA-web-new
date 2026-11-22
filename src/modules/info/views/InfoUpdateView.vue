<script setup lang="ts">
/**
 * 信息修改视图（任务卡 T-0020，/info/update）
 * 对照旧前端：src/views/info/update/Index.vue:1-101（表单结构）、:289-463（加载/保存）、
 * :376-415（详情回填）、:416-494（载荷/保存/附件上传）
 * LI-087 落实：
 * - 提交时 wfBaseMsg.wfTitle 以 info.infoTitle 回填（旧 :424 引用未定义的 this.defWfTitle，
 *   导致 wfTitle: undefined 流程标题丢失）
 * - 补齐标题 / 信息类别 / 查看部门三项必填校验（旧 :446-455 校验被整段注释）
 * 说明：
 * - 旧代码 isFormEdit 恒为 true（:273-277，真实条件被注释），其 !isFormEdit 分支不可达，
 *   按 D17 死代码规则不迁移，本页按编辑态实现；
 * - 旧代码 import 的 WfModShow/WfInstShow/FlowLog/winprint 均未使用，不迁移；
 * - 打印走 src/core/lodop 的 printWithFallback（window.print 主通道，D6.5）
 */
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Printer } from '@element-plus/icons-vue'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { printWithFallback } from '@/core/lodop'
import { getSmDictValByKeyCodeApi } from '@/api/sys/dict'
import { getInfoDetailApi, updateInfoApi } from '@/api/info'
import {
  buildInfoUpdatePayload,
  formatBigCateTitle,
  formatSelectedOrgs,
  pickNonEmpty,
  toDictOptions,
  validateInfoUpdateForm
} from '../composables/infoPure'
import type { InfoDictOption, InfoUpdateFormModel } from '../types'
import InfoOrgMultiSelectDialog from '../components/InfoOrgMultiSelectDialog.vue'
import OaRichText from '../components/OaRichText.vue'

const route = useRoute()
const router = useRouter()

const loading = ref(false)
const saving = ref(false)
const orgDialogVisible = ref(false)
/** 信息类别字典（GET /sm/dict/getDictValByKeyCode?keyCode=infoBigCate，旧 :285-287） */
const bigCateDict = ref<InfoDictOption[]>([])

const wfInstId = computed(() => Number(route.query.wfInstId) || 0)

/**
 * 信息修改表单初始值工厂（T-0062）
 * 路由切换或详情加载失败时全量重置，杜绝残留上一条记录的 id、附件数组或已选部门
 */
function createInitialForm(): InfoUpdateFormModel {
  return {
    applyManName: '',
    applyDate: '',
    infoTitle: '',
    showSelOrgs: '',
    importance: '1',
    bigCate: '',
    bigCateName: '',
    infoDetail: '',
    fileInfos: [],
    orgs: [],
    infoId: '',
    wfInstId: '',
    entId: '',
    wfId: '',
    wfTitle: '',
    nextStaffId: '',
    finishState: ''
  }
}

const form = reactive<InfoUpdateFormModel>(createInitialForm())

/** 页面大标题：信息类别名（旧 :16 渲染 form.bigCateName.value） */
const formTitle = computed(() => {
  if (form.bigCateName) return form.bigCateName
  return formatBigCateTitle(form.bigCate, bigCateDict.value)
})

/** 详情回填（旧 :376-415 getNew） */
function fillForm(detail: Awaited<ReturnType<typeof getInfoDetailApi>>) {
  const info = detail?.info ?? {}
  const wfBaseMsg = detail?.wfBaseMsg ?? {}
  // T-0062：后端 Jackson2Object 全局 null -> ""，一律走 pickNonEmpty 判非空，
  // 严禁裸写 `?? fallback`（空串不会触发 ??，会把重要程度等字段放行为空串）
  form.wfId = pickNonEmpty(wfBaseMsg.wfId, '')
  form.wfTitle = pickNonEmpty(wfBaseMsg.wfTitle, '')
  form.importance = pickNonEmpty(wfBaseMsg.importance, '1')
  form.wfInstId = pickNonEmpty(wfBaseMsg.wfInstId, '')
  form.nextStaffId = pickNonEmpty(wfBaseMsg.nextStaffId, '')

  form.infoId = pickNonEmpty(info.infoId, '')
  form.entId = pickNonEmpty(info.entId, '')
  form.bigCate = pickNonEmpty(info.bigCate, '')
  form.infoTitle = pickNonEmpty(info.infoTitle, '')
  form.infoDetail = pickNonEmpty(info.infoDetail, '')
  form.importance = pickNonEmpty(info.importance, form.importance)
  form.finishState = pickNonEmpty(info.finishState, '')
  form.bigCateName = pickNonEmpty(info.bigCateName, '')

  form.orgs = (Array.isArray(detail?.orgs) ? detail.orgs : []).map((item) => ({
    orgId: item?.orgId,
    orgName: item?.orgName
  }))
  form.showSelOrgs = formatSelectedOrgs(form.orgs)
  form.fileInfos = Array.isArray(detail?.fileInfos) ? detail.fileInfos : []
  form.applyManName = pickNonEmpty(info.issueManName, '')
  form.applyDate = pickNonEmpty(info.issueDate, '')
}

async function loadDetail() {
  // T-0062 铁律⑤：无论是否携带 wfInstId，都先全量重置表单，
  // 无参数（路由切走）时也必须回到全量初始空态，严禁残留上一条记录的数据
  Object.assign(form, createInitialForm())
  if (!wfInstId.value) return
  loading.value = true
  try {
    const res = await getInfoDetailApi({ wfInstId: wfInstId.value })
    fillForm(res)
  } catch {
    // 失败提示由 http 拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 拉取信息类别字典（旧 :285-287 getDictValByKeyCode('infoBigCate')，用于标题兜底展示） */
async function loadBigCateDict() {
  try {
    const res = await getSmDictValByKeyCodeApi('infoBigCate')
    bigCateDict.value = toDictOptions(res)
  } catch {
    bigCateDict.value = []
  }
}

function selectOrg() {
  orgDialogVisible.value = true
}

function handleOrgsConfirm(orgs: Array<{ orgId: number | string; orgName: string }>) {
  form.orgs = orgs
  form.showSelOrgs = formatSelectedOrgs(orgs)
}

/** 保存（旧 :446-463 onSave） */
async function onSave() {
  // LI-087：完整必填校验，未通过严格拦截
  const check = validateInfoUpdateForm(form)
  if (!check.isOk) {
    ElMessage.warning(check.message)
    return
  }
  saving.value = true
  try {
    await updateInfoApi(buildInfoUpdatePayload(form, form.wfTitle))
    ElMessage.success('保存成功！')
    router.push({ path: '/info/manage' })
  } catch {
    ElMessage.error('保存失败！')
  } finally {
    saving.value = false
  }
}

function handlePrint() {
  void printWithFallback()
}

/** 返回上一页；无历史记录时退化到信息管理列表 */
function handleGoBack() {
  if (typeof window !== 'undefined' && window.history.length <= 1) {
    void router.push({ path: '/info/manage' })
    return
  }
  router.back()
}

onMounted(() => {
  void loadBigCateDict()
  void loadDetail()
})

/**
 * 同路由 route.query.wfInstId 切换（T-0062）
 * 依据 src/layouts/AppShell.vue:14 的 <router-view /> 无 :key，同实例切换办理单时
 * 必须自行监听并重新加载详情；切到无 wfInstId 时 loadDetail 全量重置表单
 * （范式同 InfoDetailView.vue:92-93）
 */
watch(
  () => route.query.wfInstId,
  () => {
    void loadDetail()
  }
)
</script>

<template>
  <div v-loading="loading" class="info-update-view">
    <div class="form-card">
      <div class="form-toolbar">
        <el-button :icon="ArrowLeft" @click="handleGoBack">返回</el-button>
        <div class="toolbar-right">
          <el-button type="primary" :loading="saving" @click="onSave">保存</el-button>
          <el-button :icon="Printer" @click="handlePrint">打印</el-button>
        </div>
      </div>

      <h3 class="news-title">{{ formTitle }}</h3>

      <el-form label-width="100px" class="update-form">
        <el-form-item label="发布人：">
          <el-input :model-value="form.applyManName" readonly class="readonly-field" />
        </el-form-item>

        <el-form-item label="时间：">
          <el-input :model-value="form.applyDate" readonly class="readonly-field" />
        </el-form-item>

        <el-form-item label="标题：" required>
          <el-input v-model="form.infoTitle" placeholder="" maxlength="200" />
        </el-form-item>

        <el-form-item label="选择部门：">
          <div class="org-select-row">
            <el-input :model-value="form.showSelOrgs" readonly placeholder="请选择部门" />
            <el-button type="primary" @click="selectOrg">点击选择部门</el-button>
          </div>
        </el-form-item>

        <el-form-item label="附件区域：">
          <OaAttachmentUpload v-model="form.fileInfos" title="附件列表" />
        </el-form-item>

        <el-form-item label="信息内容：">
          <OaRichText v-model="form.infoDetail" :height="460" />
        </el-form-item>
      </el-form>
    </div>

    <InfoOrgMultiSelectDialog
      v-model="orgDialogVisible"
      :selected-orgs="form.orgs"
      @confirm="handleOrgsConfirm"
    />
  </div>
</template>

<style scoped lang="scss">
.form-card {
  padding: 22px 26px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.form-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.readonly-field {
  :deep(.el-input__wrapper) {
    background-color: var(--input-readonly-bg);
    box-shadow: 0 0 0 1px var(--input-readonly-border) inset;
    cursor: default;
  }

  :deep(.el-input__inner) {
    color: var(--input-readonly-text);
    cursor: default;
  }
}

.news-title {
  margin: 4px 0 16px;
  text-align: center;
  font-size: var(--font-size-base);
  font-weight: 700;
  color: var(--text);
}

.update-form {
  max-width: 960px;
}

.org-select-row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}
</style>
