/**
 * 考核表查看（FormRender）状态编排 composable（T-0037 designer 组）
 *
 * 只读渲染壳：mounted 经 GET getJson 装载表单（走默认拦截器，与 FormDesigner
 * 的 skipInterceptor 不同），失败按 2000*(retryCount+1) ms 重试至 3 次后提示；
 * 整表只读（setGlobalDisabled(true)，等价旧 v-form-render 渲染态），无保存提交。
 *
 * 对照旧前端（基准 commit 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - setting/FormRender.vue:14（默认空 formJson 兜底）
 * - FormRender.vue:21-56（loadFormJson 重试链路与提示文案）
 * - FormRender.vue:2（页面壳宽 90%/白底/内边距 50px/居中，颜色改设计令牌）
 */
import { getCurrentInstance, onUnmounted, ref, toValue, type MaybeRefOrGetter } from 'vue'
import { ElMessage } from 'element-plus'
import { getJson } from '@/api/performance-v1/form-builder'
import { normalizeVFormDocument } from '@/flow/dynamic-form'
import type { VFormDocument } from '@/flow/dynamic-form'

const MAX_RETRIES = 3

/** 渲染器所需 API（VFormJsonRenderer defineExpose 子集） */
export interface FormRenderApi {
  setFormJson(json: unknown): void
  setGlobalDisabled(flag: boolean): void
}

/** 旧 FormRender.vue:14 默认空 formJson（formConfig 原值照抄） */
export function makeRenderDefaultDocument(): VFormDocument {
  return {
    widgetList: [],
    formConfig: {
      modelName: 'formData',
      refName: 'vForm',
      rulesName: 'rules',
      labelWidth: 80,
      labelPosition: 'left',
      size: '',
      labelAlign: 'label-left-align',
      cssCode: '',
      customClass: '',
      functions: '',
      layoutType: 'PC',
      onFormCreated: '',
      onFormMounted: '',
      onFormDataChange: '',
      onFormValidate: ''
    }
  }
}

export function useFormRender(params: MaybeRefOrGetter<{ staffId?: string; entId?: string }>) {
  const rendererRef = ref<FormRenderApi | null>(null)
  /** 渲染文档：初始为旧默认空骨架，装载后替换为归一文档（props watch 触发 setFormJson） */
  const formJson = ref<VFormDocument>(makeRenderDefaultDocument())
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let requestSeq = 0

  function clearRetryTimer(): void {
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }

  /** 清理待执行重试定时器、作废在途请求并复位表单文档与只读状态 */
  function resetFormState(): void {
    clearRetryTimer()
    requestSeq += 1
    formJson.value = makeRenderDefaultDocument()
    rendererRef.value?.setGlobalDisabled(false)
  }

  /**
   * 加载表单 JSON：payload 有值（getJson 已剥信封，旧判 res.data）→
   * normalizeVFormDocument 归一装载并整表只读；为空（后端空字符串）→
   * 视为失败进入重试；归一失败同样进入重试（非法结构无法渲染，3 次后提示，
   * 行为等价旧「加载失败」路径）。
   */
  async function loadFormJson(retryCount = 0, expectedSeq?: number): Promise<void> {
    if (retryCount === 0 && expectedSeq === undefined) {
      clearRetryTimer()
    }
    const seq = expectedSeq ?? ++requestSeq
    if (seq !== requestSeq) return

    const { staffId, entId } = toValue(params)
    try {
      const res = await getJson({ staffId, entId })
      if (seq !== requestSeq) return
      // res 仅有对象（truthy）与 ''（falsy）两种形态，非空判断等价旧 res.data !== ''
      if (res !== '') {
        formJson.value = normalizeVFormDocument(res)
        rendererRef.value?.setGlobalDisabled(true)
      } else {
        throw new Error('返回数据为空')
      }
    } catch {
      if (seq !== requestSeq) return
      if (retryCount < MAX_RETRIES) {
        retryTimer = setTimeout(
          () => {
            retryTimer = null
            if (seq !== requestSeq) return
            void loadFormJson(retryCount + 1, seq)
          },
          2000 * (retryCount + 1)
        )
      } else {
        ElMessage.error('加载表单数据失败，请刷新页面重试')
      }
    }
  }

  if (getCurrentInstance()) {
    onUnmounted(() => {
      clearRetryTimer()
      requestSeq += 1
    })
  }

  return { rendererRef, formJson, loadFormJson, resetFormState }
}

export type UseFormRenderReturn = ReturnType<typeof useFormRender>
