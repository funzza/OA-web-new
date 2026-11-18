/**
 * 模板设计器命令装配纯函数（T-0041）
 *
 * 自旧 `src/views/performance/v2/templates/TemplateEditor.vue` 的提交命令
 * 装配与恢复命令重建逻辑（只读参照 76d3468 基准：:803-834 handleSubmit、
 * :841-872 handlePresetSubmit、:893-912 buildStaleReconfirmCommand、
 * :1004-1010 resolveSavedResourceId）拆出为纯函数，便于单测。
 *
 * 冻结纪律（旧 :824-833 注释）：每条新命令在**装配时**捕获
 * endpoint/method/body/key/targetPeriod/mode，此后对 dispatch、重放、
 * stale 恢复与保存根处理保持不可变——关闭并重开另一个模板/模式/周期
 * 绝不能重定向这条命令。`kind` 路由 preset 命令到预设端点；两个 id 空间
 * （templateId / presetId）绝不混用。
 */
import type {
  TemplateCreateBody,
  TemplatePeriodRef,
  TemplateUpdateBody
} from '../models/template-model'
import { buildCreateBody, buildUpdateBody } from '../models/template-model'
import {
  buildPresetCreateBody,
  buildPresetUpdateBody,
  type PresetCreateBody,
  type PresetUpdateBody
} from '../models/template-preset-model'
import type { VFormDocument } from '@/flow/dynamic-form'
import { isPresentValue, pickNonEmptyId } from '../models/valueGuards'

/** 命令种类：普通模板 / 标准母版（旧 command.kind） */
export type TemplateCommandKind = 'template' | 'preset'

/** 操作标识（旧 command.operation / getActiveOperation 返回值） */
export type TemplateCommandOperation =
  'create' | 'edit' | 'copy' | 'preset-create' | 'preset-edit' | 'preset-copy'

/** 设计器提交命令体联合类型 */
export type TemplateDesignerCommandBody = (
  TemplateCreateBody | TemplateUpdateBody | PresetCreateBody | PresetUpdateBody
) & {
  expectedVersion?: number
}

/** 一条已装配的设计器命令 */
export interface TemplateDesignerCommand {
  kind: TemplateCommandKind
  method: 'POST' | 'PUT'
  /** 相对路径（不含 V2_BASE_PATH），仅作可读身份 */
  path: string
  templateId: string | number | null
  presetId: string | number | null
  body: TemplateDesignerCommandBody
  key: string
  name: string
  /** 目标生效周期（preset 命令恒 null） */
  targetPeriod: TemplatePeriodRef | null
  operation: TemplateCommandOperation
}

/** 设计器入参（旧 props 的 composable 面，命令装配只读其 id/周期字段） */
export interface TemplateDesignerCommandInput {
  templateId?: string | number | null
  copyFromId?: string | number | null
  period?: TemplatePeriodRef | null
  copySourcePeriod?: TemplatePeriodRef | null
  presetMode?: boolean
  presetId?: string | number | null
  presetCopyFromId?: string | number | null
}

/** 复制名称后缀（旧 TemplateEditor.vue:634） */
export const COPY_SUFFIX = ' (副本)'

/** 标题映射（旧 TemplateEditor.vue:472-480） */
export function titleByOperation(operation: TemplateCommandOperation): string {
  if (operation === 'preset-copy') return '复制标准母版'
  if (operation === 'preset-edit') return '编辑标准母版'
  if (operation === 'preset-create') return '新建标准母版'
  if (operation === 'copy') return '复制考核表模板'
  if (operation === 'edit') return '编辑考核表模板'
  return '新建考核表模板'
}

/** 当前操作判定（旧 TemplateEditor.vue:1193-1207 getActiveOperation） */
export function activeOperation(input: TemplateDesignerCommandInput): TemplateCommandOperation {
  if (input.presetMode) {
    if (isPresentValue(input.presetCopyFromId)) return 'preset-copy'
    if (isPresentValue(input.presetId)) return 'preset-edit'
    if (input.presetCopyFromId != null) return 'preset-copy'
    if (input.presetId != null) return 'preset-edit'
    return 'preset-create'
  }
  if (isPresentValue(input.copyFromId)) return 'copy'
  if (isPresentValue(input.templateId)) return 'edit'
  if (input.copyFromId != null) return 'copy'
  if (input.templateId != null) return 'edit'
  return 'create'
}

/** 普通模板命令装配入参 */
export interface AssembleTemplateCommandInput {
  operation: 'create' | 'edit' | 'copy'
  name: string
  document: VFormDocument
  /** 目标生效周期（edit/create=页面周期；copy=用户自选可写周期） */
  targetPeriod: TemplatePeriodRef | null
  /** edit 时的模板根 id */
  templateId?: string | number | null
  /** edit 时的权威 rootVersion */
  rootVersion?: number | null
  key: string
}

/** 预设命令装配入参 */
export interface AssemblePresetCommandInput {
  operation: 'preset-create' | 'preset-edit' | 'preset-copy'
  name: string
  document: VFormDocument
  presetId?: string | number | null
  rootVersion?: number | null
  key: string
}

/**
 * 装配普通模板命令（旧 handleSubmit :803-834）。
 * edit=PUT /templates/{id} + buildUpdateBody；create=POST /templates +
 * buildCreateBody（无 expectedVersion）。
 */
export function assembleTemplateCommand(
  input: AssembleTemplateCommandInput
): TemplateDesignerCommand {
  const name = input.name
  if (input.operation === 'edit') {
    return {
      kind: 'template',
      method: 'PUT',
      path: '/templates/' + input.templateId,
      templateId: input.templateId ?? null,
      presetId: null,
      body: buildUpdateBody(
        name,
        input.document,
        input.targetPeriod as TemplatePeriodRef,
        input.rootVersion as number
      ),
      key: input.key,
      name,
      targetPeriod: input.targetPeriod,
      operation: 'edit'
    }
  }
  return {
    kind: 'template',
    method: 'POST',
    path: '/templates',
    templateId: null,
    presetId: null,
    body: buildCreateBody(name, input.document, input.targetPeriod as TemplatePeriodRef),
    key: input.key,
    name,
    targetPeriod: input.targetPeriod,
    operation: input.operation === 'copy' ? 'copy' : 'create'
  }
}

/**
 * 装配预设命令（旧 handlePresetSubmit :841-872）。
 * edit=PUT /template-presets/{id} + buildPresetUpdateBody；否则 POST
 * /template-presets + buildPresetCreateBody。预设命令永不携带周期。
 */
export function assemblePresetCommand(input: AssemblePresetCommandInput): TemplateDesignerCommand {
  const name = input.name
  if (input.operation === 'preset-edit') {
    return {
      kind: 'preset',
      method: 'PUT',
      path: '/template-presets/' + input.presetId,
      templateId: null,
      presetId: input.presetId ?? null,
      body: buildPresetUpdateBody(name, input.document, input.rootVersion as number),
      key: input.key,
      name,
      targetPeriod: null,
      operation: 'preset-edit'
    }
  }
  return {
    kind: 'preset',
    method: 'POST',
    path: '/template-presets',
    templateId: null,
    presetId: null,
    body: buildPresetCreateBody(name, input.document),
    key: input.key,
    name,
    targetPeriod: null,
    operation: input.operation === 'preset-copy' ? 'preset-copy' : 'preset-create'
  }
}

/** stale 恢复命令重建入参 */
export interface RebuildStaleCommandInput {
  /** 捕获的 stale 所有者命令（深拷贝） */
  owner: TemplateDesignerCommand
  /** 所有者绑定的 stale 刷新得到的新 rootVersion */
  refreshedRootVersion: number
  /** 新逻辑命令的新键 */
  key: string
}

/**
 * 仅从捕获的 stale 所有者重建重新确认的命令（旧 buildStaleReconfirmCommand
 * :893-912）：body 深拷贝 + expectedVersion=refreshedRootVersion + **新键**。
 * 活动 props 可能已描述一个重开/不同的编辑器，绝不参与本命令的成形。
 */
export function rebuildStaleReconfirmCommand(
  input: RebuildStaleCommandInput
): TemplateDesignerCommand {
  const owner = input.owner
  const ownerId = owner.kind === 'preset' ? owner.presetId : owner.templateId
  const body = JSON.parse(JSON.stringify(owner.body)) as TemplateDesignerCommandBody
  body.expectedVersion = input.refreshedRootVersion
  return {
    kind: owner.kind || 'template',
    method: owner.method,
    path: (owner.kind === 'preset' ? '/template-presets/' : '/templates/') + ownerId,
    templateId: owner.kind === 'preset' ? null : ownerId,
    presetId: owner.kind === 'preset' ? ownerId : null,
    body,
    key: input.key,
    name: owner.name,
    targetPeriod: owner.targetPeriod
      ? (JSON.parse(JSON.stringify(owner.targetPeriod)) as TemplatePeriodRef)
      : null,
    operation: owner.operation || (owner.method === 'PUT' ? 'edit' : 'create')
  }
}

/** 保存响应解析出的根 id 优先序（旧 resolveSavedResourceId :1004-1010） */
export function resolveSavedResourceId(
  envelope: unknown,
  command: TemplateDesignerCommand
): string | number | null {
  const rawData =
    envelope && typeof envelope === 'object'
      ? (
          envelope as {
            data?: { templateId?: string | number | null; presetId?: string | number | null }
          }
        ).data
      : undefined
  const data = rawData && typeof rawData === 'object' ? rawData : undefined
  const fromData = data ? pickNonEmptyId(data.templateId, data.presetId) : undefined
  if (fromData !== undefined) {
    return fromData
  }
  if (command.method === 'PUT') {
    return pickNonEmptyId(command.kind === 'preset' ? command.presetId : command.templateId) ?? null
  }
  return null
}

/**
 * 复制目标周期默认值（旧 :609-618）：页面周期是可写发现周期时选它，
 * 否则预选第一个可写发现周期；都不可写时为 ''（提交期才报滞后提示，
 * 旧 :926-929，候选旧问题 #14）。
 */
export function resolveCopyTargetPeriodValue(
  pagePeriod: { periodType?: string; periodKey?: string } | null | undefined,
  writableTargetPeriods: Array<{ periodType: string; periodKey: string }>
): string {
  if (!writableTargetPeriods.length) return ''
  const match =
    pagePeriod &&
    writableTargetPeriods.find(
      (p) => p.periodType === pagePeriod.periodType && p.periodKey === pagePeriod.periodKey
    )
  const chosen = match || writableTargetPeriods[0]
  return chosen.periodType + '|' + chosen.periodKey
}

/**
 * 复制目标周期提交期复核（旧 getSubmitPeriod :1027-1038）：
 * 从 `periodType|periodKey` 拆键并在可写发现周期中复核，复核不过返回 null。
 */
export function resolveSubmitPeriod(
  isCopy: boolean,
  pagePeriod: TemplatePeriodRef | null,
  targetPeriodValue: string,
  writableTargetPeriods: Array<{ periodType: string; periodKey: string }>
): TemplatePeriodRef | null {
  if (!isCopy) return pagePeriod
  if (!targetPeriodValue) return null
  const parts = targetPeriodValue.split('|')
  const target = writableTargetPeriods.find(
    (p) => p.periodType === parts[0] && p.periodKey === parts[1]
  )
  if (!target) return null
  return { periodType: target.periodType, periodKey: target.periodKey }
}
