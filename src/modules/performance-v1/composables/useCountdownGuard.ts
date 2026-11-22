/**
 * 绩效页 3 秒倒计时自动返回守卫（任务卡 T-0037「地基」分组）
 *
 * 替代旧前端 5 处复制粘贴的 countdown 实现，行为对照（基准 commit
 * 76d3468578c79a71bf2c14c58f364049fc76109a）：
 * - src/views/performance/setting/EmployeeSetting.vue:370-385（startCountdown /
 *   stopCountdown：countdown 初值 3，每秒减 1，减至 0 停表并 $router.back()）
 * - src/views/performance/setting/EmployeeSetting.vue:311-314（beforeDestroy
 *   停表）与 :316-319（beforeRouteLeave 停表放行）
 * 其余旧复制点（Report.vue / Score.vue / MutualEvaluation.vue / SelfEvaluation.vue）
 * 逻辑同构，由本 composable 统一承接。
 *
 * 与旧差异：旧 startCountdown 直接覆盖 intervalId，若重复调用会泄漏前一个
 * 定时器；本实现先停后启，只保留一个运行中的定时器（可观察行为一致：
 * 单次进入页面时旧代码同样只启动一次）。
 */

import { computed, onUnmounted, ref, type ComputedRef, type Ref } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

/** 倒计时初值（秒），对照旧 EmployeeSetting.vue data countdown: 3 */
export const PERFORMANCE_COUNTDOWN_SECONDS = 3

export interface CountdownGuardReturn {
  /** 展示文案："{message}，N 秒后自动返回" */
  countdown: ComputedRef<string>
  /** 剩余秒数（初始 3） */
  seconds: Ref<number>
  /** 倒计时是否进行中 */
  started: Ref<boolean>
  /** 启动倒计时；可选 message 覆盖展示文案 */
  startCountdown: (message?: string) => void
  /** 停止倒计时（幂等） */
  stopCountdown: () => void
}

export function useCountdownGuard(defaultMessage = '绩效功能未启用'): CountdownGuardReturn {
  const router = useRouter()
  const seconds = ref(PERFORMANCE_COUNTDOWN_SECONDS)
  const started = ref(false)
  const message = ref(defaultMessage)
  const countdown = computed(() => `${message.value}，${seconds.value} 秒后自动返回`)

  let intervalId: ReturnType<typeof setInterval> | null = null
  let disposed = false

  function startCountdown(nextMessage?: string): void {
    if (disposed) {
      return
    }
    if (nextMessage !== undefined) {
      message.value = nextMessage
    }
    // 先停后启，重置秒数并杜绝旧实现重复调用时的定时器泄漏
    stopCountdown()
    seconds.value = PERFORMANCE_COUNTDOWN_SECONDS
    started.value = true
    intervalId = setInterval(() => {
      if (disposed) {
        stopCountdown()
        return
      }
      seconds.value -= 1
      if (seconds.value <= 0) {
        stopCountdown()
        if (!disposed) {
          router.back()
        }
      }
    }, 1000)
  }

  function stopCountdown(): void {
    if (intervalId !== null) {
      clearInterval(intervalId)
      intervalId = null
    }
    started.value = false
  }

  function disposeCountdown(): void {
    disposed = true
    stopCountdown()
  }

  // 卸载与路由离开时置 disposed 并停表（对照旧 beforeDestroy / beforeRouteLeave，防异步回调晚到启动僵尸定时器）
  onUnmounted(disposeCountdown)
  onBeforeRouteLeave(() => {
    disposeCountdown()
    return true
  })

  return { countdown, seconds, started, startCountdown, stopCountdown }
}
