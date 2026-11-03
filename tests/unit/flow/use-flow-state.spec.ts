import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import { computeFlowState, useFlowState } from '@/flow/composables/useFlowState'
import type { FlowQueryStateParams, FlowUserState } from '@/flow/types'

describe('流程 6 状态机 (useFlowState / computeFlowState)', () => {
  const normalUser: FlowUserState = { userId: 100, userType: 0 }
  const adminUser1: FlowUserState = { userId: 101, userType: 1 }
  const adminUser2: FlowUserState = { userId: 102, userType: 2 }

  it('isAdmin 计算：userType 为 1 或 2 时判定为管理员', () => {
    expect(computeFlowState({ currentUser: normalUser }).isAdmin).toBe(false)
    expect(computeFlowState({ currentUser: adminUser1 }).isAdmin).toBe(true)
    expect(computeFlowState({ currentUser: adminUser2 }).isAdmin).toBe(true)
  })

  it('isH 计算：query.isH === 1 或 "1" 时判定为已归档', () => {
    expect(computeFlowState({ query: { isH: 1 } }).isH).toBe(true)
    expect(computeFlowState({ query: { isH: '1' } }).isH).toBe(true)
    expect(computeFlowState({ query: { isH: 0 } }).isH).toBe(false)
    expect(computeFlowState({ query: { isH: '0' } }).isH).toBe(false)
    expect(computeFlowState({ query: {} }).isH).toBe(false)
  })

  it('isFormEdit 计算：未归档 && 当前用户为创建人 && (procInstId 为空 || tacheCode === wfApply)', () => {
    // 新建表单（procInstId 为空，tacheCode 为 wfApply）
    const newState = computeFlowState({
      query: { procInstId: '', tacheCode: 'wfApply' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(newState.isFormEdit).toBe(true)

    // 发起节点再编辑（已有 procInstId，仍在 wfApply 节点）
    const editState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'wfApply' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(editState.isFormEdit).toBe(true)

    // 审批节点（tacheCode 离开 wfApply），不可表单编辑
    const approvalState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(approvalState.isFormEdit).toBe(false)

    // 非创建人进入，不可编辑
    const otherUserState = computeFlowState({
      query: { procInstId: '', tacheCode: 'wfApply' },
      currentUser: { userId: 999, userType: 0 },
      creatorUserId: 100
    })
    expect(otherUserState.isFormEdit).toBe(false)

    // 已归档，不可编辑
    const archivedState = computeFlowState({
      query: { isH: 1, procInstId: '', tacheCode: 'wfApply' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(archivedState.isFormEdit).toBe(false)
  })

  it('isRecall 计算：未归档 && 流程已发起 && 当前用户为创建人 && 离开编辑节点', () => {
    // 流程流转到下一节点 deptAudit，创建人查看 -> 可撤回
    const recallState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(recallState.isRecall).toBe(true)

    // 仍在 wfApply 节点，不可撤回
    const inApplyState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'wfApply' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(inApplyState.isRecall).toBe(false)

    // 非创建人查看，不可撤回
    const otherState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit' },
      currentUser: { userId: 999, userType: 0 },
      creatorUserId: 100
    })
    expect(otherState.isRecall).toBe(false)
  })

  it('isOprate 计算：未归档 && 流程已发起 && 离开编辑节点 && (当前用户为处理人 || 管理员)', () => {
    // 当前用户为指定处理人
    const opState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 100 },
      currentUser: normalUser,
      creatorUserId: 200
    })
    expect(opState.isOprate).toBe(true)

    // 管理员兜底拥有操作权限
    const adminOpState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 999 },
      currentUser: adminUser1,
      creatorUserId: 200
    })
    expect(adminOpState.isOprate).toBe(true)

    // 普通无关人员无操作权限
    const noOpState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 999 },
      currentUser: normalUser,
      creatorUserId: 200
    })
    expect(noOpState.isOprate).toBe(false)

    // 在 wfApply 环节不算 isOprate（属 isFormEdit）
    const applyOpState = computeFlowState({
      query: { procInstId: 888, tacheCode: 'wfApply', userId: 100 },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(applyOpState.isOprate).toBe(false)
  })

  it('isCancel 四分支判定覆盖', () => {
    // 分支 1：未归档 && tacheCode === wfApply && wfInstId > 0 && 当前用户为创建人
    const branch1 = computeFlowState({
      query: { tacheCode: 'wfApply', wfInstId: 55 },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(branch1.isCancel).toBe(true)

    // 分支 2：具备 isOprate 权限
    const branch2 = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 100 },
      currentUser: normalUser,
      creatorUserId: 200
    })
    expect(branch2.isCancel).toBe(true)

    // 分支 3：未归档 && procInstId 为空 && wfInstId > 0 && (处理人 || 管理员 || 创建人)
    const branch3 = computeFlowState({
      query: { procInstId: '', wfInstId: 66, userId: 100 },
      currentUser: normalUser,
      creatorUserId: 200
    })
    expect(branch3.isCancel).toBe(true)

    // 分支 4：管理员全局兜底撤销
    const branch4 = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 999 },
      currentUser: adminUser1,
      creatorUserId: 200
    })
    expect(branch4.isCancel).toBe(true)
  })

  it('创建人 ID 兼容：支持数字与字符串比较，支持 recMan / applyMan 传入', () => {
    const stringCreatorState = computeFlowState({
      query: { procInstId: '', tacheCode: 'wfApply' },
      currentUser: { userId: '100', userType: 0 },
      creatorUserId: 100
    })
    expect(stringCreatorState.isFormEdit).toBe(true)
  })

  it('状态徽标文案与意见填写框显隐计算（落实 D15）', () => {
    // 已归档
    const archived = computeFlowState({ query: { isH: 1 } })
    expect(archived.statusBadgeText).toBe('已归档')
    expect(archived.showOpinionBox).toBe(false)

    // 填写中（isFormEdit）
    const editing = computeFlowState({
      query: { procInstId: '', tacheCode: 'wfApply' },
      currentUser: normalUser,
      creatorUserId: 100
    })
    expect(editing.statusBadgeText).toBe('填写中')
    expect(editing.showOpinionBox).toBe(false)

    // 待办理（isOprate）
    const operating = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 100 },
      currentUser: normalUser,
      creatorUserId: 200,
      switchType: 1
    })
    expect(operating.statusBadgeText).toBe('待办理')
    expect(operating.showOpinionBox).toBe(true)

    // switchType 切换为流程图或日志时，意见框隐藏
    const operatingTab2 = computeFlowState({
      query: { procInstId: 888, tacheCode: 'deptAudit', userId: 100 },
      currentUser: normalUser,
      creatorUserId: 200,
      switchType: 2
    })
    expect(operatingTab2.showOpinionBox).toBe(false)
  })

  it('响应式 useFlowState 联动', () => {
    const query = ref<FlowQueryStateParams>({ procInstId: '', tacheCode: 'wfApply' })
    const currentUser = ref<FlowUserState>({ userId: 100, userType: 0 })
    const creatorId = ref<number | string>(100)

    const state = useFlowState({
      query,
      currentUser,
      creatorUserId: creatorId
    })

    expect(state.value.isFormEdit).toBe(true)
    expect(state.value.statusBadgeText).toBe('填写中')

    // 流程流转到下一节点
    query.value = { procInstId: 999, tacheCode: 'audit', userId: 200 }
    expect(state.value.isFormEdit).toBe(false)
    expect(state.value.isRecall).toBe(true)
  })
})
