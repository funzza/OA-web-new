/**
 * 员工配置"考核表模板/个人方案"分页选项加载 composable（T-0038 移植）
 *
 * 自旧 `src/views/performance/v2/employees/EmployeeConfigEditor.vue`
 * :1133-1169（loadTemplateOptions）与 :827-857（templateOptionsView 等
 * computed，个人方案侧 :843-857 同构）（只读参照 76d3468 基准）等价改写：
 * 两份同构的加载/选择管道合并为一份参数化 composable，选项状态机复用
 * models/template-scheme-options.ts（mapOptionPage/mergeOptionPage 等语义
 * 零改动）。
 *
 * 行为要点（逐条对应旧实现）：
 * - 请求 token 防串扰（旧 :1139-1150）：组件级自增 token，任何过期响应
 *   （重试竞速、弹窗重开、周期切换）均为 no-op；
 * - loading 期间拒绝并发加载（旧 :1138 `if (state.loading) return`）；
 * - DATA_INVALID（冻结字段契约破坏）为可重试数据异常，只置
 *   dataInvalid，绝不并入任何部分页（旧 :1152-1156）；
 * - 读取失败只置可重试的 loadError 行内态（后端 message 已由公共拦截器
 *   展示一次，页面不重复 toast，旧 :1158-1164）；
 * - 已保存绑定不在可选项中时，optionsView 在列表头插入一条禁用提示行
 *   （旧 :827-841），让已保存绑定保持可见事实，绝不静默消失或自动升级。
 *
 * 选择值拦截（"加载更多"伪选项 / 不可用哨兵）在展示组件
 * PaginatedOptionSelect.vue 内完成；本 composable 只负责状态与请求管道。
 *
 * 接口适配：旧页面直接 import @/api/performanceV2/{templateApi,schemeApi}
 * 的列表函数；本 composable 改为必填注入 fetchPage（返回 axios 风格封套）
 * ——api 层归本任务接口层子任务交付。
 */

import { computed, ref, type ComputedRef, type Ref } from 'vue'
import {
  createOptionState,
  hasSelectableOptionValue,
  mapOptionPage,
  mergeOptionPage,
  optionsExhausted,
  selectableOptionCount
} from '../models/template-scheme-options'
import type { MappedOption, OptionState } from '../models/template-scheme-options'

/** 选项页请求参数（契约零改动：page/pageSize 与旧请求一致） */
export interface OptionPageParams {
  periodType: string
  periodKey: string
  page: number
  pageSize: number
}

/** 注入选项 */
export interface UseOptionListOptions {
  /**
   * 选项列表读取函数（业务页注入自身 api 模块函数；返回 axios 风格封套，
   * 由 mapOptionPage 按冻结契约校验）。
   */
  fetchPage: (params: OptionPageParams) => Promise<unknown>
  /** 当前周期（页面保证有效后再触发加载；编辑器路由契约中周期必填） */
  period: () => { periodType: string; periodKey: string }
  /** 已保存绑定值来源（旧 this.form.templateId / form.personalSchemeId） */
  savedId: () => unknown
  /** 保留提示行的 v-for key（旧 '__bound_template_notice__' / '__bound_scheme_notice__'） */
  noticeKey: string
  /**
   * 保留提示行文案前缀（旧 :835 模板侧 '当前绑定版本 ID '；旧 :851 方案侧
   * '当前绑定方案版本 ID '）。后缀"（本期不可选，需核对）"为本管道固定值。
   */
  noticeLabelPrefix: string
}

/** useOptionList 返回面 */
export interface UseOptionListReturn {
  /** 选项状态（组件 props.state） */
  state: Ref<OptionState>
  /** 保留提示行合并后的选择器选项（组件 props.options） */
  optionsView: ComputedRef<MappedOption[]>
  /** 所有可达页是否已成功加载（配合 selectableCount 判定"本期暂无可用"） */
  exhausted: ComputedRef<boolean>
  /** 当前可选项计数 */
  selectableCount: ComputedRef<number>
  /** 加载一页：reset=true 重载第 1 页，否则续传下一页（旧 loadTemplateOptions(reset)） */
  load(reset: boolean): Promise<void>
  /** 重载第 1 页（旧 reloadTemplateOptions/reloadSchemeOptions） */
  reload(): Promise<void>
  /** 整体复位选项状态并使在途请求失效（T-0038 G5 增量，动态路由重初始化用） */
  reset(): void
}

/**
 * 分页选项加载管道（请求 token 防串扰 + DATA_INVALID 可重试 + 保留行）。
 */
export function useOptionList(options: UseOptionListOptions): UseOptionListReturn {
  const state = ref<OptionState>(createOptionState())
  let requestToken = 0

  /** 加载一页（旧 loadTemplateOptions/loadSchemeOptions :1133-1165） */
  async function load(reset: boolean): Promise<void> {
    if (state.value.loading) return
    const period = options.period()
    requestToken += 1
    const token = requestToken
    state.value.loading = true
    state.value.loadError = false
    state.value.dataInvalid = false
    try {
      const envelope = await options.fetchPage({
        periodType: period.periodType,
        periodKey: period.periodKey,
        page: reset ? 1 : state.value.page + 1,
        pageSize: state.value.pageSize
      })
      if (token !== requestToken) return
      const mapped = mapOptionPage(envelope as Parameters<typeof mapOptionPage>[0])
      if (!mapped.ok) {
        state.value.loading = false
        state.value.dataInvalid = true
        return
      }
      state.value = mergeOptionPage(state.value, mapped, reset)
    } catch {
      if (token !== requestToken) return
      state.value.loading = false
      state.value.loadError = true
    }
  }

  /** 重载第 1 页（旧 :1167-1169） */
  function reload(): Promise<void> {
    return load(true)
  }

  /**
   * 整体复位选项状态（T-0038 G5 增量：动态路由参数变化重初始化用）。
   * 递增请求 token 使任何在途过期响应失效后，状态回到未加载初值；
   * 对既有 load/reload 管道与既有消费方零改动。
   */
  function reset(): void {
    requestToken += 1
    state.value = createOptionState()
  }

  const exhausted = computed(() => optionsExhausted(state.value))
  const selectableCount = computed(() => selectableOptionCount(state.value))

  /**
   * 选择器选项视图（旧 templateOptionsView :827-841）。已保存绑定（版本行
   * 不再是本期可选项）在列表头保留为禁用提示行，绝不静默消失或被自动升级。
   */
  const optionsView = computed<MappedOption[]>(() => {
    const saved = options.savedId()
    const items = state.value.items.slice()
    if (
      state.value.loadedOnce &&
      saved !== null &&
      saved !== undefined &&
      saved !== '' &&
      !hasSelectableOptionValue(state.value, saved)
    ) {
      items.unshift({
        key: options.noticeKey,
        label: options.noticeLabelPrefix + saved + '（本期不可选，需核对）',
        value: saved as string | number,
        selectable: false
      })
    }
    return items
  })

  return {
    state,
    optionsView,
    exhausted,
    selectableCount,
    load,
    reload,
    reset
  }
}
