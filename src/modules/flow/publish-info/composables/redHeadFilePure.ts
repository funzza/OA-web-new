/**
 * 红头文件流程纯函数与计算逻辑
 * 对照旧前端（只读基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/flow/form/publish_info/RedHeadFile.vue:553-561（defWfTitle）
 * - RedHeadFile.vue:376-382（infoTitle required 校验）
 * - RedHeadFile.vue:711-730（getWord 机关代字映射）
 * - RedHeadFile.vue:749-800,285-296（loadData / getAllOrgs 部门展平）
 * - RedHeadFile.vue:860-912（getNew 详情回填）
 * - RedHeadFile.vue:913-959（getUploadData 组装保存/提交载荷）
 * 落实：D15 六状态、D18 单文件 ≤400 行、接口契约零改动、LI-034 只读纯 HTML
 */

import type { UploadedFileItem } from '@/api/file'
import type { OfficialWordItem } from '@/api/info'
import type { OrgTreeNode } from '@/api/sys/org'
import type { FlowSectionStatusMap } from '@/flow/types'
import type {
  PublishInfoEntity,
  PublishInfoSaveSubmitPayload,
  PublishInfoSubmitEntity,
  PublishInfoWfBaseMsg
} from '@/api/flow/publish-info'
import {
  RED_HEAD_FILE_INFO_MOD_ID,
  type PublishInfoFormModel,
  type PublishInfoOrgItem,
  type PublishInfoReceiveItem,
  type PublishInfoValidationResult
} from '../types'

/** 创建红头文件表单初始模型 */
export function createInitialRedHeadForm(): PublishInfoFormModel {
  return {
    importance: '1',
    infoModId: RED_HEAD_FILE_INFO_MOD_ID,
    applyMan: '',
    applyManName: '',
    applyDate: '',
    infoTitle: '',
    infoDetail: '',
    wordId: '',
    word: '',
    fullWord: '',
    wfInstId: '',
    wfId: '',
    infoId: '',
    entId: '',
    bigCate: '',
    newsType: '',
    promPlatform: '',
    remark: '',
    nextStaffId: '',
    orgs: [],
    receives: [],
    showSelOrgs: '',
    fileInfos: []
  }
}

/**
 * 详情回填允许写入的 form 键集合
 * 对照旧 form 已定义键（RedHeadFile.vue:356-446）：旧以 `this.form[n] !== undefined`
 * 判断是否回填，此处显式列举等價键集合；不含 promPlatform / remark（旧 form 无此二键，
 * promPlatform 走 initSelPlatforms 解析、remark 不存储），亦不含显式处理的
 * applyMan/applyManName/fileInfos/orgs/showSelOrgs/receives。
 */
export const RED_HEAD_BACKFILL_KEYS = new Set<string>([
  'nextStaffId',
  'wfInstId',
  'wfId',
  'wfTitle',
  'importance',
  'infoId',
  'entId',
  'bigCate',
  'infoTitle',
  'infoDetail',
  'newsType',
  'newsTypeName',
  'promPlatformName',
  'wordId',
  'word',
  'fullWord'
])

/** 文件标题必填校验（旧 :376-382 rules:"required" / ruleTexts:"信息标题不能为空"） */
export function validateRedHeadTitle(
  infoTitle: string | null | undefined
): PublishInfoValidationResult {
  if (infoTitle === undefined || infoTitle === null || String(infoTitle).trim() === '') {
    return { valid: false, message: '信息标题不能为空' }
  }
  return { valid: true }
}

/**
 * 递归展平机构树，仅保留 orgType != 1 的部门/分部节点
 * 对照旧 getAllOrgs（:285-296，旧误调未定义 getAllMenus 致递归中断，新实现正确递归并登记）；
 * orgType == 1 为企业级节点，发布范围不选企业（对照 deepNodeChecked :835）
 */
export function flattenOrgTree(nodes: OrgTreeNode[] | undefined | null): PublishInfoOrgItem[] {
  const result: PublishInfoOrgItem[] = []
  const walk = (list: OrgTreeNode[] | undefined | null) => {
    if (!Array.isArray(list)) return
    list.forEach((node) => {
      if (String(node.orgType) !== '1') {
        result.push({
          orgId: node.orgId,
          orgName: node.fullName || node.displayName || node.orgName || node.shortName || ''
        })
      }
      walk(node.children || node.subOrgs)
    })
  }
  walk(nodes)
  return result
}

/** 已选部门展示串【部门A】【部门B】（旧 getNew :884-889 与 deepNodeChecked :837-838） */
export function buildShowSelOrgs(orgs: PublishInfoOrgItem[] | undefined | null): string {
  if (!Array.isArray(orgs) || orgs.length === 0) return ''
  return orgs.map((org) => `【${org.orgName || ''}】`).join('')
}

/**
 * 流程标题（旧 defWfTitle :553-561：申请人_标题_红头文件）
 * 过滤空段避免新建未填标题时出现双下划线「__」；提交时 infoTitle 必填，三段完整与旧契约一致
 */
export function buildDefWfTitle(
  applyManName: string | null | undefined,
  infoTitle: string | null | undefined
): string {
  return [applyManName, infoTitle, '红头文件']
    .filter((seg): seg is string => typeof seg === 'string' && seg.trim() !== '')
    .join('_')
}

/** 红头文件分节进度与底部动态提示状态 */
export interface RedHeadProgressState {
  sectionStatus: FlowSectionStatusMap
  basePendingCount: number
  saveHint: string
}

/** 计算红头文件各分节填写状态与分态底部提示（无暂存按钮，禁止误显「可保存」） */
export function computeRedHeadProgress(params: {
  form: PublishInfoFormModel
  isFormEdit: boolean
  isH: boolean
  isOprate: boolean
  isReOperation: boolean
}): RedHeadProgressState {
  const { form, isFormEdit, isH, isOprate, isReOperation } = params
  const hasTitle = Boolean(form.infoTitle && form.infoTitle.trim())
  const hasScope = (form.orgs?.length ?? 0) > 0 || (form.receives?.length ?? 0) > 0
  const hasWord = form.wordId !== '' && form.wordId !== null && form.wordId !== undefined
  const basePendingCount = isFormEdit && !hasTitle ? 1 : 0
  const sectionStatus: FlowSectionStatusMap = {
    'section-base': !isFormEdit || hasTitle ? 'done' : 'todo',
    'section-scope': hasScope ? 'done' : 'optional',
    'section-redhead': !isFormEdit || hasWord ? 'done' : 'optional',
    'section-attach': 'optional',
    'section-spec': 'optional'
  }

  let saveHint: string
  if (isH || (!isFormEdit && !isOprate)) {
    saveHint = '当前为只读/已归档查看态，仅支持打印与流转查阅'
  } else if (!isFormEdit && isOprate) {
    saveHint = isReOperation ? '可补充附件后提交继续流转。' : '请填写审批意见后执行办理或退回操作。'
  } else if (!hasTitle) {
    saveHint = '还差 1 项必填：文件标题'
  } else {
    saveHint = '必填信息已完整，可提交审批/发布。'
  }

  return { sectionStatus, basePendingCount, saveHint }
}

/** 发文字号下拉选项映射（旧 getWord :711-730：text=word, value=seqId） */
export function mapWordList(
  list: OfficialWordItem[] | undefined | null
): Array<{ text: string; value: string | number }> {
  if (!Array.isArray(list)) return []
  return list.map((item) => ({ text: item.word ?? '', value: item.seqId ?? '' }))
}

/** 推广平台回填空值保护解析（旧 getNew :903 info.promPlatform.split(',') 未做空值保护） */
export function parseInitSelPlatforms(
  promPlatform: string | number | null | undefined
): Array<{ keyValue: string }> {
  if (promPlatform === undefined || promPlatform === null || String(promPlatform) === '') return []
  return String(promPlatform)
    .split(',')
    .filter((key) => key !== '')
    .map((key) => ({ keyValue: key }))
}

/** 推广平台序列化（旧 getUploadData :937 selPlatforms.map(value).join(',')） */
export function buildPromPlatform(
  initSelPlatforms: Array<{ keyValue: string }> | undefined | null
): string {
  if (!Array.isArray(initSelPlatforms) || initSelPlatforms.length === 0) return ''
  return initSelPlatforms.map((item) => item.keyValue).join(',')
}

/** 附件列表归一化：按扩展名补 fileType（旧 getNew :892-898） */
export function normalizeFileInfos(
  files: UploadedFileItem[] | undefined | null
): UploadedFileItem[] {
  if (!Array.isArray(files)) return []
  return files.map((file) => ({
    ...file,
    fileType: file.fileName ? file.fileName.substring(file.fileName.lastIndexOf('.') + 1) : ''
  }))
}

/** 详情回填合并源类型 */
export type RedHeadBackfillSource = Partial<PublishInfoWfBaseMsg & PublishInfoEntity>

/** 详情回填合并：仅写入 RED_HEAD_BACKFILL_KEYS 中已存在的键（旧 getNew :869-878），零弱类型 */
export function mergeBackfillKeys(
  target: PublishInfoFormModel,
  source: RedHeadBackfillSource | null | undefined
): void {
  if (!source) return
  if (source.nextStaffId !== undefined) target.nextStaffId = source.nextStaffId
  if (source.wfInstId !== undefined) target.wfInstId = source.wfInstId
  if (source.wfId !== undefined) target.wfId = source.wfId
  if (source.wfTitle !== undefined) target.wfTitle = source.wfTitle
  if (source.importance !== undefined) target.importance = source.importance
  if (source.infoId !== undefined) target.infoId = source.infoId
  if (source.entId !== undefined) target.entId = source.entId
  if (source.bigCate !== undefined) target.bigCate = source.bigCate
  if (source.infoTitle !== undefined) target.infoTitle = source.infoTitle
  if (source.infoDetail !== undefined) target.infoDetail = source.infoDetail
  if (source.newsType !== undefined) target.newsType = source.newsType
  if (source.newsTypeName !== undefined) target.newsTypeName = source.newsTypeName
  if (source.promPlatformName !== undefined) target.promPlatformName = source.promPlatformName
  if (source.wordId !== undefined) target.wordId = source.wordId
  if (source.word !== undefined) target.word = source.word
  if (source.fullWord !== undefined) target.fullWord = source.fullWord
}

/** 组装红头文件保存/提交载荷（旧 getUploadData :913-959） */
export interface BuildRedHeadPayloadInput {
  form: PublishInfoFormModel
  defWfTitle: string
  promPlatform: string
  fileInfos?: UploadedFileItem[]
  receives?: PublishInfoReceiveItem[]
}

export function buildRedHeadPayload(input: BuildRedHeadPayloadInput): PublishInfoSaveSubmitPayload {
  const { form, defWfTitle, promPlatform } = input

  const wfBaseMsg: PublishInfoWfBaseMsg = {
    wfId: form.wfId,
    wfTitle: defWfTitle,
    importance: form.importance,
    wfInstId: form.wfInstId,
    nextStaffId: form.nextStaffId
  }

  const info: PublishInfoSubmitEntity = {
    infoId: form.infoId,
    wfInstId: form.wfInstId,
    entId: form.entId,
    bigCate: form.bigCate,
    infoTitle: form.infoTitle,
    importance: form.importance,
    infoDetail: form.infoDetail,
    newsType: form.newsType,
    promPlatform,
    wordId: form.wordId,
    fullWord: form.fullWord
  }

  const receives = (input.receives || []).map((item) => ({
    userId: item.userId,
    staffId: item.staffId
  }))

  // 注意：旧 params.orgs 一行已注释（RedHeadFile.vue:955），接口契约零改动不发送 orgs
  return {
    fileInfos: input.fileInfos || [],
    wfBaseMsg,
    info,
    receives
  }
}
