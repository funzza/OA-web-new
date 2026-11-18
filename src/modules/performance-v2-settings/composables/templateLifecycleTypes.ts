/**
 * 模板生命周期 composable 的类型与注入面（T-0041）
 *
 * 拆出原因（G3 返工前置）：`useTemplateLifecycle.ts` 原始 460 行、有效 356 行，
 * 已接近 D18 单文件 ≤400 有效行上限；G3 修复需在 `open()`/`handleConfirm()` 内
 * 新增「命令捕获周期」留存状态与回退装配逻辑，增长前必须先行拆分。本文件只承载
 * 纯类型与注入面（无运行时逻辑），拆出后 `useTemplateLifecycle.ts` 原样再导出，
 * 视图层 `TemplatesView.vue` / `TemplateDialogStack.vue` 的 import 面不变。
 */
import type { Ref } from 'vue'
import type {
  TemplateDeleteBody,
  TemplateDetail,
  TemplateDisableBody,
  TemplateEnableBody,
  TemplatePeriodRef
} from '@/api/performance-v2-settings'
import type { TemplateLifecycleBody } from './templateLifecycleErrors'

/** 生命周期动作 */
export type TemplateLifecycleAction = 'enable' | 'disable' | 'delete'

/** 打开弹窗的记录形状（旧 record：templateId/effectiveFromPeriod） */
export interface TemplateLifecycleRecord {
  templateId?: string | number
  id?: string | number
  effectiveFromPeriod?: { periodType?: string; periodKey?: string } | null
}

/** 生命周期 api 注入面（签名同 @/api/performance-v2-settings 对应函数） */
export interface TemplateLifecycleApi {
  get: (templateId: string | number, params: TemplatePeriodRef) => Promise<TemplateDetail>
  enable: (
    templateId: string | number,
    body: TemplateEnableBody,
    idempotencyKey: string
  ) => Promise<TemplateDetail>
  disable: (
    templateId: string | number,
    body: TemplateDisableBody,
    idempotencyKey: string
  ) => Promise<TemplateDetail>
  delete: (
    templateId: string | number,
    body: TemplateDeleteBody,
    idempotencyKey: string
  ) => Promise<TemplateDetail>
}

/** 提示注入面（结构兼容 ElMessage，便于单测 spy） */
export interface TemplateLifecycleMessager {
  success(message: string): void
  warning(message: string): void
  error(message: string): void
}

/** 注入选项 */
export interface UseTemplateLifecycleOptions {
  api: TemplateLifecycleApi
  /** 页面当前周期定位（旧 this.getPeriodParams()） */
  getPeriodParams: () => TemplatePeriodRef | null
  /** 提示（缺省 ElMessage） */
  message?: TemplateLifecycleMessager
  /** 幂等键生成注入（缺省 api 层 generateIdempotencyKey） */
  generateIdempotencyKey?: () => string
  /** 成功后重载列表（旧 self.loadTemplates()） */
  onActionSuccess?: () => void
  /** 需要重载列表的错误分支回调（旧各分流分支的 self.loadTemplates()） */
  onRefreshNeeded?: () => void
  /** 成功后详情重读结果投喂（旧 rereadChangedDetail 的抽屉消费） */
  onDetailReread?: (detail: TemplateDetail) => void
}

/** 弹窗确认载荷（旧 confirmLifecycle 的弹窗面） */
export interface TemplateLifecycleConfirmPayload {
  reason: string
  confirmed: boolean
}

/** 冻结命令（旧 frozenCommand / lifecycleFrozen 形状） */
export interface TemplateLifecycleFrozenCommand {
  action: TemplateLifecycleAction
  templateId: string | number
  body: TemplateLifecycleBody
  key: string
  period: TemplatePeriodRef
}

/** useTemplateLifecycle 返回面 */
export interface UseTemplateLifecycleReturn {
  /** 弹窗可见性（v-model:visible） */
  visible: Ref<boolean>
  /** 当前动作 */
  action: Ref<TemplateLifecycleAction | null>
  /** 弹窗标题（旧 getLifecycleTitle + ENABLED 根启用改「启用新版本」） */
  title: Ref<string>
  /** 弹窗消息（旧 getLifecycleMessage 三条文案） */
  message: Ref<string>
  /** 预读中（详情未读完成前不可确认，旧 modal.loading） */
  loading: Ref<boolean>
  /** 提交中 */
  submitting: Ref<boolean>
  /** 是否需要原因（disable/delete） */
  needReason: Ref<boolean>
  /** 是否需要勾选确认（enable） */
  needConfirm: Ref<boolean>
  /** 冻结命令（弹窗内重放态） */
  frozenCommand: Ref<TemplateLifecycleFrozenCommand | null>
  /** 页面级未决命令（跨弹窗关闭/周期切换存活） */
  pageFrozen: Ref<TemplateLifecycleFrozenCommand | null>
  /** 权威详情（预读结果；消息文案消费） */
  detail: Ref<TemplateDetail | null>
  /** 打开弹窗：预读权威详情并按域门 fail closed（旧 openLifecycle） */
  open(action: TemplateLifecycleAction, record: TemplateLifecycleRecord): Promise<void>
  /** 弹窗确认（旧 confirmLifecycle） */
  handleConfirm(payload: TemplateLifecycleConfirmPayload): Promise<void>
  /** 关闭弹窗（不发请求；页面级冻结不解除） */
  close(): void
  /** 打开页面级冻结重放弹窗（旧 openFrozenLifecycleModal） */
  openFrozenModal(): void
}
