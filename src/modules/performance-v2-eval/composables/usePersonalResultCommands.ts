/**
 * 个人考核结果确认/异议命令聚合（T-0039）
 *
 * 确认与异议命令生命周期各居其文件（usePersonalResultConfirm.ts /
 * usePersonalResultObjection.ts，均移植自旧 PersonalResult.vue :873-1252，
 * 只读参照 76d3468 基准），本文件仅做装配与统一清空出口，对外暴露面与
 * 旧页单对象一致。
 */
import { usePersonalResultConfirm } from './usePersonalResultConfirm'
import { usePersonalResultObjection } from './usePersonalResultObjection'
import type { PersonalResultCommandContext } from './personalResultCommandShared'

export function usePersonalResultCommands(context: PersonalResultCommandContext) {
  const confirm = usePersonalResultConfirm(context)
  const objection = usePersonalResultObjection(context)

  /** 周期切换/重置时统一清空确认与异议命令面（旧 resetResultSurface，:732-746） */
  function resetCommandSurface(): void {
    confirm.resetConfirmSurface()
    objection.resetObjectionSurface()
  }

  return {
    ...confirm,
    ...objection,
    resetCommandSurface
  }
}

export type PersonalResultCommands = ReturnType<typeof usePersonalResultCommands>
