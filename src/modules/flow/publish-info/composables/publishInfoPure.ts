/**
 * 通用信息发布表单纯函数集合（任务卡 T-0046 · 分片 A：NewsContent 体系 8 路由）
 * 对照旧前端 src/views/flow/form/publish_info/NewsContent.vue（1277 行，
 * 只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）。
 * 全部为无副作用纯函数，供 usePublishInfoForm 组合式函数与单元测试直接复用。
 */

import type {
  PublishInfoEntity,
  PublishInfoSaveSubmitPayload,
  PublishInfoWfBaseMsg
} from '@/api/flow/publish-info'
import type { DictValueItem } from '@/api/sys/dict'
import type { OrgTreeNode } from '@/api/sys/org'
import type { StaffItem } from '@/api/staff'
import type { FlowSectionStatusMap } from '@/flow/types'
import { WF_TITLE_SEPARATOR } from '../types'
import type {
  PublishInfoFormModel,
  PublishInfoOrgItem,
  PublishInfoPlatformOption,
  PublishInfoReceiveItem,
  PublishInfoValidationResult
} from '../types'

/** 创建通用信息发布表单初始模型 */
export function createInitialPublishInfoForm(): PublishInfoFormModel {
  return {
    wfInstId: '',
    wfId: '',
    wfTitle: '',
    importance: '1',
    nextStaffId: '',
    applyMan: '',
    applyManName: '',
    applyDate: '',
    infoId: '',
    entId: '',
    bigCate: '',
    infoTitle: '',
    newsType: '',
    newsTypeName: '',
    promPlatformName: '',
    remark: '',
    infoDetail: '',
    orgs: [],
    receives: [],
    showSelOrgs: '',
    fileInfos: []
  }
}

/** 详情回填：对照旧 getNew (:835-844) 先回填 wfBaseMsg 再回填 info 已存在键，零弱类型 */
export function assignPublishInfoBackfill(
  form: PublishInfoFormModel,
  wfBaseMsg?: PublishInfoWfBaseMsg | null,
  info?: PublishInfoEntity | null
): void {
  if (wfBaseMsg) {
    if (wfBaseMsg.wfInstId !== undefined) form.wfInstId = wfBaseMsg.wfInstId
    if (wfBaseMsg.wfId !== undefined) form.wfId = wfBaseMsg.wfId
    if (wfBaseMsg.wfTitle !== undefined) form.wfTitle = wfBaseMsg.wfTitle
    if (wfBaseMsg.importance !== undefined) form.importance = wfBaseMsg.importance
    if (wfBaseMsg.nextStaffId !== undefined) form.nextStaffId = wfBaseMsg.nextStaffId
  }
  if (info) {
    if (info.infoId !== undefined) form.infoId = info.infoId
    if (info.wfInstId !== undefined) form.wfInstId = info.wfInstId
    if (info.entId !== undefined) form.entId = info.entId
    if (info.bigCate !== undefined) form.bigCate = info.bigCate
    if (info.infoTitle !== undefined) form.infoTitle = info.infoTitle
    if (info.importance !== undefined) form.importance = info.importance
    if (info.newsType !== undefined) {
      form.newsType =
        info.newsType !== null && info.newsType !== '' ? String(info.newsType) : info.newsType
    }
    if (info.newsTypeName !== undefined) form.newsTypeName = info.newsTypeName
    if (info.promPlatformName !== undefined) form.promPlatformName = info.promPlatformName
    if (info.remark !== undefined) form.remark = info.remark
    if (info.infoDetail !== undefined) form.infoDetail = info.infoDetail
  }
}

/** 今天日期字符串（旧 util.getNowDate，util.js:544-556） */
export function formatNowDate(): string {
  const date = new Date()
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 信息标题非空校验（旧 validateForm/validator.js:88-95,474-507）
 * 旧 form.infoTitle 配 rules:"required" 与 ruleTexts:"信息标题不能为空"（NewsContent.vue:392-398）
 */
export function validatePublishInfoTitle(infoTitle?: string | null): PublishInfoValidationResult {
  if (infoTitle === null || infoTitle === undefined || infoTitle === '') {
    return { valid: false, message: '信息标题不能为空' }
  }
  return { valid: true }
}

/**
 * 递归展平机构树，仅保留 orgType != 1 的部门节点
 * 对照旧 doDefaultSelectAllOrg（NewsContent.vue:750-766）：旧 getAllOrgs（:312-323）
 * 递归时误调未定义的 getAllMenus，嵌套部门即抛错；新实现按正确递归展平并统一过滤 orgType != 1
 * （与旧弹窗确认路径 deepNodeChecked :801 的过滤口径一致）
 */
export function flattenOrgTree(nodes?: OrgTreeNode[] | null): PublishInfoOrgItem[] {
  const result: PublishInfoOrgItem[] = []
  if (!Array.isArray(nodes)) return result

  const walk = (list: OrgTreeNode[]) => {
    list.forEach((node) => {
      if (node.orgType !== 1 && node.orgType !== '1') {
        result.push({
          orgId: node.orgId,
          orgName: node.fullName || node.orgName || ''
        })
      }
      const children = Array.isArray(node.children) ? node.children : node.subOrgs
      if (Array.isArray(children) && children.length > 0) {
        walk(children)
      }
    })
  }

  walk(nodes)
  return result
}

/** 发布部门展示串，形如【部门A】【部门B】（旧 :850-856 与 :759-763） */
export function buildShowSelOrgs(orgs?: PublishInfoOrgItem[] | null): string {
  if (!orgs || orgs.length === 0) return ''
  return orgs.map((item) => `【${item.orgName || ''}】`).join('')
}

/**
 * 流程标题拼接（旧 defWfTitle :560-568：申请人_标题_流程名）
 * 过滤空片段避免新建未填标题时出现双下划线「__」；提交时 infoTitle 必填，三段完整与旧契约一致
 */
export function buildDefWfTitle(applyManName?: string, infoTitle?: string, title?: string): string {
  return [applyManName, infoTitle, title]
    .filter((seg): seg is string => typeof seg === 'string' && seg.trim() !== '')
    .join(WF_TITLE_SEPARATOR)
}

/** 通用信息发布表单分节进度与底部提示状态 */
export interface PublishInfoProgressState {
  sectionStatus: FlowSectionStatusMap
  basePendingCount: number
  saveHint: string
}

/** 计算通用信息发布各分节进度与分态底部提示（编辑态提示必填项，只读/归档态明确只读说明） */
export function computePublishInfoProgress(params: {
  form: PublishInfoFormModel
  isFormEdit: boolean
  isH: boolean
  isOprate: boolean
}): PublishInfoProgressState {
  const { form, isFormEdit, isH, isOprate } = params
  const hasTitle = Boolean(form.infoTitle && form.infoTitle.trim())
  const hasScope = (form.orgs?.length ?? 0) > 0 || (form.receives?.length ?? 0) > 0
  const hasContent = Boolean(
    form.infoDetail &&
    (form.infoDetail.replace(/<[^>]+>/g, '').trim() !== '' || form.infoDetail.includes('<img'))
  )
  const basePendingCount = isFormEdit && !hasTitle ? 1 : 0
  const sectionStatus: FlowSectionStatusMap = {
    'section-base': !isFormEdit || hasTitle ? 'done' : 'todo',
    'section-scope': hasScope ? 'done' : 'optional',
    'section-content': hasContent ? 'done' : 'optional',
    'section-attach': 'optional'
  }

  let saveHint: string
  if (isH || (!isFormEdit && !isOprate)) {
    saveHint = '当前为只读/已归档查看态，仅支持打印与流转查阅'
  } else if (!isFormEdit && isOprate) {
    saveHint = '请填写审批意见后执行办理或退回操作。'
  } else if (!hasTitle) {
    saveHint = '还差 1 项必填：标题'
  } else {
    saveHint = '必填信息已完整，可提交审批/发布。'
  }

  return { sectionStatus, basePendingCount, saveHint }
}

/** 推广平台字典 → 下拉选项（旧 mutiselOptions :603-617） */
export function mapPromPlatformToOptions(
  list?: DictValueItem[] | null
): PublishInfoPlatformOption[] {
  if (!list || list.length === 0) return []
  return list.map((item) => ({
    value: String(item.keyValue ?? ''),
    label: String(item.valueName ?? '')
  }))
}

/**
 * 后端 promPlatform 串 → 已选平台初始化结构（旧 :869-874）
 * 旧实现直接 res.data.info.promPlatform.split(',')，promPlatform 为 null 即抛错；
 * 新实现做空值保护并过滤空片段
 */
export function parsePromPlatform(
  promPlatform?: string | null
): Array<{ keyValue: string; valueName?: string }> {
  if (!promPlatform || typeof promPlatform !== 'string') return []
  return promPlatform
    .split(',')
    .filter((item) => item !== '')
    .map((keyValue) => ({ keyValue }))
}

/** 选人结果 → 接收人列表（旧 getUploadData :914-921 的 attr 组装） */
export function mapStaffSelectionToReceives(
  selection: StaffItem | StaffItem[]
): PublishInfoReceiveItem[] {
  const list = Array.isArray(selection) ? selection : [selection]
  return list.map((item) => ({
    // StaffItem 经索引签名暴露 userId（后端 StaffBaseExtend.java:27 员工用户ID），
    // 旧代码同样直接透传 item.userId，此处显式收敛为契约类型
    userId: item.userId as string | number | undefined,
    staffId: item.staffId,
    staffName: item.staffName
  }))
}

/** 组装保存/提交载荷入参 */
export interface BuildPublishInfoPayloadParams {
  form: PublishInfoFormModel
  /** 流程名（路由 title，如「公司新闻」） */
  title: string
  /** 已选推广平台选项 */
  selPlatforms: PublishInfoPlatformOption[]
}

/**
 * 组装保存/提交请求体（旧 getUploadData :879-929）
 * 注意：旧 params.orgs 一行已注释（:925），后端 orgs 持久化亦整体注释
 * （StmInfoServiceImpl.java:182-209），按接口契约零改动原则不发送 orgs
 */
export function buildPublishInfoPayload(
  params: BuildPublishInfoPayloadParams
): PublishInfoSaveSubmitPayload {
  const { form, title, selPlatforms } = params
  return {
    fileInfos: form.fileInfos || [],
    wfBaseMsg: {
      wfId: form.wfId,
      wfTitle: buildDefWfTitle(form.applyManName, form.infoTitle, title),
      importance: form.importance,
      wfInstId: form.wfInstId,
      nextStaffId: form.nextStaffId
    },
    info: {
      infoId: form.infoId,
      wfInstId: form.wfInstId,
      entId: form.entId,
      bigCate: form.bigCate,
      infoTitle: form.infoTitle,
      importance: form.importance,
      infoDetail: form.infoDetail,
      newsType: form.newsType,
      promPlatform: selPlatforms.map((item) => item.value).join(','),
      remark: form.remark
    },
    receives: (form.receives || []).map((item) => ({
      userId: item.userId,
      staffId: item.staffId
    }))
  }
}
