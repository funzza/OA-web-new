import { describe, it, expect } from 'vitest'
import { asDirtyBackendPayload } from '../../../helpers'
import { validateTacheForm } from '@/modules/flow/engine-manage/composables/useTacheManage'
import {
  toProcModForm,
  validateProcModForm
} from '@/modules/flow/engine-manage/composables/useProcModManage'
import { validateProcAppForm } from '@/modules/flow/engine-manage/composables/useFlowApply'
import {
  validateFlowGroupForm,
  validateVirtualOrgForm
} from '@/modules/flow/engine-manage/composables/useRuleGroup'
import {
  checkFlowDiagramData,
  createDiagramLineId,
  createDiagramNode,
  createDiagramNodeKey,
  formatNodeLoc,
  getNodeDefaultText,
  getNodeFigure,
  getStepTypeLabel,
  normalizeStepType,
  parseGraphLinksModel,
  parseNodeLoc,
  serializeGraphLinksModel,
  WfStepType
} from '@/modules/flow/engine-manage/composables/wfDiagramPure'
import {
  buildTacheRulePayload,
  checkEngineBatchOption,
  ENGINE_BATCH_META,
  getRuleGroupStateLabel,
  getTacheGridStateLabel,
  getTacheRuleAttach,
  isNewTacheRule,
  normalizeEngineNumber,
  resolveRoutingModeLabel,
  validateTacheRuleForm
} from '@/modules/flow/engine-manage/composables/engineManagePure'
import type { ModFlowLink, ModFlowNode } from '@/api/flow/engineManage'

/** 构造节点工具（stepType 传字符串，与运行契约一致） */
function node(key: string, stepType: string, extra: Partial<ModFlowNode> = {}): ModFlowNode {
  return { key, stepType, text: `节点${key}`, ...extra }
}

/** 构造连线工具 */
function link(from: string, to: string, lineId = `L-${from}-${to}`): ModFlowLink {
  return { lineId, from, to }
}

/** 合法最小流程图：开始 → 工作 → 结束 */
function validDiagram(): { nodes: ModFlowNode[]; links: ModFlowLink[] } {
  return {
    nodes: [
      node('K1', WfStepType.START),
      node('K2', WfStepType.TASK, { tacheId: '10001' }),
      node('K3', WfStepType.END)
    ],
    links: [link('K1', 'K2'), link('K2', 'K3')]
  }
}

describe('wfDiagramPure：GraphLinksModel 解析与序列化', () => {
  it('parseGraphLinksModel 解析 JSON 字符串并归一化 key/stepType/lineId/from/to 为字符串', () => {
    const detail = {
      modId: 10001,
      nodeDataArray: JSON.stringify([
        { key: 1, stepType: 0, text: '开始', loc: '140 180' },
        { key: 2, stepType: 2, text: '市场部', tacheId: 10001, loc: '330 180' },
        { key: 3, stepType: 1, text: '结束', loc: '520 180' }
      ]),
      linkDataArray: JSON.stringify([
        { lineId: 10, from: 1, to: 2 },
        { lineId: 11, from: 2, to: 3 }
      ])
    }

    const { nodes, links } = parseGraphLinksModel(detail)

    expect(nodes).toHaveLength(3)
    expect(nodes[0]).toMatchObject({ key: '1', stepType: '0', text: '开始', loc: '140 180' })
    expect(nodes[1]).toMatchObject({ key: '2', stepType: '2', tacheId: 10001 })
    expect(links[0]).toMatchObject({ lineId: '10', from: '1', to: '2' })
  })

  it('parseGraphLinksModel 对空值与非法 JSON 容错返回空模型', () => {
    expect(parseGraphLinksModel(null)).toEqual({ nodes: [], links: [] })
    expect(parseGraphLinksModel(undefined)).toEqual({ nodes: [], links: [] })
    expect(parseGraphLinksModel({ nodeDataArray: 'not-json' })).toEqual({ nodes: [], links: [] })
    expect(parseGraphLinksModel({ nodeDataArray: '[]', linkDataArray: '' })).toEqual({
      nodes: [],
      links: []
    })
  })

  it('serializeGraphLinksModel 输出五字段载荷且全部值为 JSON 字符串', () => {
    const { nodes, links } = validDiagram()
    const payload = serializeGraphLinksModel(nodes, links, 10001)

    expect(Object.keys(payload).sort()).toEqual([
      'class',
      'linkDataArray',
      'modId',
      'modelData',
      'nodeDataArray'
    ])
    expect(JSON.parse(payload.class)).toBe('go.GraphLinksModel')
    expect(JSON.parse(payload.modelData)).toEqual({ position: '-5 -5' })
    expect(payload.modId).toBe('10001')

    const savedNodes = JSON.parse(payload.nodeDataArray)
    const savedLinks = JSON.parse(payload.linkDataArray)
    expect(savedNodes[0]).toMatchObject({ key: 'K1', stepType: '0' })
    expect(savedNodes[1]).toMatchObject({ key: 'K2', stepType: '2', tacheId: '10001' })
    expect(savedLinks[0]).toMatchObject({ lineId: 'L-K1-K2', from: 'K1', to: 'K2' })
  })

  it('serializeGraphLinksModel 保留节点额外字段（remark 等）并字符串化编号', () => {
    const nodes: ModFlowNode[] = [
      asDirtyBackendPayload<ModFlowNode>({
        key: 7,
        stepType: 2,
        text: '受理',
        tacheId: 88,
        remark: '备注',
        loc: '10 20'
      })
    ]
    const payload = serializeGraphLinksModel(nodes, [], '9')
    const saved = JSON.parse(payload.nodeDataArray)
    expect(saved[0]).toMatchObject({
      key: '7',
      stepType: '2',
      tacheId: 88,
      remark: '备注',
      loc: '10 20'
    })
    expect(payload.modId).toBe('9')
  })

  it('解析再序列化往返保持 stepType 字符串形态（兼容后端 Integer.valueOf）', () => {
    const detail = {
      nodeDataArray: JSON.stringify([
        { key: 'K1', stepType: 0, text: '开始' },
        { key: 'K2', stepType: 2, text: '工作', tacheId: '5' },
        { key: 'K3', stepType: 1, text: '结束' }
      ]),
      linkDataArray: JSON.stringify([{ lineId: 'A', from: 'K1', to: 'K2' }])
    }
    const { nodes, links } = parseGraphLinksModel(detail)
    const payload = serializeGraphLinksModel(nodes, links, '10001')
    const round = parseGraphLinksModel({
      nodeDataArray: payload.nodeDataArray,
      linkDataArray: payload.linkDataArray
    })
    expect(round.nodes.map((n) => n.stepType)).toEqual(['0', '2', '1'])
    expect(round.links[0]).toMatchObject({ lineId: 'A', from: 'K1', to: 'K2' })
  })
})

describe('wfDiagramPure：checkFlowDiagramData 拓扑校验（对齐旧 flow-desinger.js checkData）', () => {
  it('空图返回请绘制流程图', () => {
    expect(checkFlowDiagramData([], [])).toBe('请绘制流程图')
  })

  it('工作节点未绑 tacheId 被拦截', () => {
    const { nodes, links } = validDiagram()
    nodes[1].tacheId = undefined
    expect(checkFlowDiagramData(nodes, links)).toBe('有工作节点未配置环节，请双击该节点配置环节。')
  })

  it('缺开始/工作/结束节点分别给出对应提示', () => {
    const noStart = {
      nodes: [node('K2', WfStepType.TASK, { tacheId: '1' }), node('K3', WfStepType.END)],
      links: [link('K2', 'K3')]
    }
    expect(checkFlowDiagramData(noStart.nodes, noStart.links)).toBe(
      '流程没有开始节点，请配置开始节点。'
    )

    const noWork = {
      nodes: [node('K1', WfStepType.START), node('K3', WfStepType.END)],
      links: [link('K1', 'K3')]
    }
    expect(checkFlowDiagramData(noWork.nodes, noWork.links)).toBe(
      '流程没有工作节点，请配置工作节点。'
    )

    const noEnd = {
      nodes: [node('K1', WfStepType.START), node('K2', WfStepType.TASK, { tacheId: '1' })],
      links: [link('K1', 'K2')]
    }
    expect(checkFlowDiagramData(noEnd.nodes, noEnd.links)).toBe(
      '流程没有结束节点，请配置结束节点。'
    )
  })

  it('无连线与连线未闭合被拦截', () => {
    const { nodes } = validDiagram()
    expect(checkFlowDiagramData(nodes, [])).toBe('请绘制流程连线')
    expect(checkFlowDiagramData(nodes, [{ lineId: 'X', from: 'K1', to: '' }])).toBe(
      '流程节点间连线未闭合，请检查。'
    )
  })

  it('多个开始节点被拦截', () => {
    const { nodes, links } = validDiagram()
    nodes.push(node('K4', WfStepType.START))
    links.push(link('K4', 'K3'))
    expect(checkFlowDiagramData(nodes, links)).toBe('流程只能配置一个开始节点，请检查。')
  })

  it('开始节点入口连线/无出口/多出口被拦截', () => {
    const withIn = validDiagram()
    withIn.links.push(link('K2', 'K1', 'L-back'))
    expect(checkFlowDiagramData(withIn.nodes, withIn.links)).toBe(
      '开始节点不能有入口连线，请检查。'
    )

    // 无出口：结束节点由工作节点供养，开始节点孤立
    const noOut = {
      nodes: [
        node('K1', WfStepType.START),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K3', WfStepType.END)
      ],
      links: [link('K2', 'K3')]
    }
    expect(checkFlowDiagramData(noOut.nodes, noOut.links)).toBe('开始节点没有出口连线，请检查。')

    const twoOut = validDiagram()
    twoOut.nodes.push(node('K4', WfStepType.TASK, { tacheId: '2' }))
    twoOut.links.push(link('K1', 'K4'))
    expect(checkFlowDiagramData(twoOut.nodes, twoOut.links)).toBe(
      '开始节点只能有一个出口，多个出口请添加分支节点。'
    )
  })

  it('结束节点多个/有出口/无入口/多入口被拦截', () => {
    const twoEnd = validDiagram()
    twoEnd.nodes.push(node('K4', WfStepType.END))
    expect(checkFlowDiagramData(twoEnd.nodes, twoEnd.links)).toBe(
      '流程只能配置一个结束节点，请检查。'
    )

    const withOut = validDiagram()
    withOut.links.push(link('K3', 'K2', 'L-end-out'))
    expect(checkFlowDiagramData(withOut.nodes, withOut.links)).toBe(
      '结束节点不能有出口连线，请检查。'
    )

    const noIn = {
      nodes: [
        node('K1', WfStepType.START),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K3', WfStepType.END)
      ],
      links: [link('K1', 'K2')]
    }
    expect(checkFlowDiagramData(noIn.nodes, noIn.links)).toBe('结束节点没有入口连线，请检查。')

    const twoIn = validDiagram()
    twoIn.nodes.push(node('K4', WfStepType.TASK, { tacheId: '2' }))
    twoIn.links.push(link('K4', 'K3'))
    expect(checkFlowDiagramData(twoIn.nodes, twoIn.links)).toBe(
      '结束节点只能有一个入口连线，多个入口请添加汇聚节点。'
    )
  })

  it('工作节点出入度违规被拦截且提示带节点名', () => {
    const noIn = validDiagram()
    noIn.links = [link('K1', 'K3')]
    expect(checkFlowDiagramData(noIn.nodes, noIn.links)).toBe('【节点K2】没有入口连线，请检查。')

    // 无出口：分支供能两个工作节点，其中一个无出口（结束节点由另一个供养）
    const noOut = {
      nodes: [
        node('K1', WfStepType.START),
        node('B1', WfStepType.BRANCH),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K4', WfStepType.TASK, { tacheId: '2' }),
        node('K3', WfStepType.END)
      ],
      links: [link('K1', 'B1'), link('B1', 'K2'), link('B1', 'K4'), link('K4', 'K3')]
    }
    expect(checkFlowDiagramData(noOut.nodes, noOut.links)).toBe('【节点K2】没有出口连线，请检查。')

    const twoIn = validDiagram()
    twoIn.nodes.push(node('K4', WfStepType.TASK, { tacheId: '2' }))
    twoIn.links = [link('K1', 'K2'), link('K4', 'K2'), link('K2', 'K3')]
    expect(checkFlowDiagramData(twoIn.nodes, twoIn.links)).toBe(
      '【节点K2】只能有一个入口连线，多个入口请添加汇聚节点。'
    )

    const twoOut = validDiagram()
    twoOut.nodes.push(node('K4', WfStepType.TASK, { tacheId: '2' }))
    twoOut.links = [link('K1', 'K2'), link('K2', 'K3'), link('K2', 'K4')]
    expect(checkFlowDiagramData(twoOut.nodes, twoOut.links)).toBe(
      '【节点K2】只能有一个出口连线，多个请添加分支节点。'
    )
  })

  it('分支/聚合节点出入度违规被拦截（含防御性规则）', () => {
    const branchOk = {
      nodes: [
        node('K1', WfStepType.START),
        node('B1', WfStepType.BRANCH),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K3', WfStepType.TASK, { tacheId: '2' }),
        node('M1', WfStepType.MERGE),
        node('K4', WfStepType.END)
      ],
      links: [
        link('K1', 'B1'),
        link('B1', 'K2'),
        link('B1', 'K3'),
        link('K2', 'M1'),
        link('K3', 'M1'),
        link('M1', 'K4')
      ]
    }
    expect(checkFlowDiagramData(branchOk.nodes, branchOk.links)).toBe('')

    // 分支节点无入口连线
    const branchNoIn = {
      nodes: [
        node('K1', WfStepType.START),
        node('B1', WfStepType.BRANCH),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K3', WfStepType.END)
      ],
      links: [link('K1', 'K2'), link('K2', 'K3')]
    }
    expect(checkFlowDiagramData(branchNoIn.nodes, branchNoIn.links)).toBe(
      '分支节点没有入口连线，请检查。'
    )

    // 聚合节点多出口（双聚合供能，其余节点均合法）
    const mergeTwoOut = {
      nodes: [
        node('K1', WfStepType.START),
        node('M1', WfStepType.MERGE),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K4', WfStepType.TASK, { tacheId: '2' }),
        node('M2', WfStepType.MERGE),
        node('K3', WfStepType.END)
      ],
      links: [
        link('K1', 'M1'),
        link('M1', 'K2'),
        link('M1', 'K4'),
        link('K2', 'M2'),
        link('K4', 'M2'),
        link('M2', 'K3')
      ]
    }
    expect(checkFlowDiagramData(mergeTwoOut.nodes, mergeTwoOut.links)).toBe(
      '汇聚节点只能有一个出口，多个请添加分支节点。'
    )

    // 汇聚节点多入口合法（分支供能两个工作节点汇入同一聚合）
    const mergeTwoIn = {
      nodes: [
        node('K1', WfStepType.START),
        node('B1', WfStepType.BRANCH),
        node('K2', WfStepType.TASK, { tacheId: '1' }),
        node('K4', WfStepType.TASK, { tacheId: '2' }),
        node('M1', WfStepType.MERGE),
        node('K3', WfStepType.END)
      ],
      links: [
        link('K1', 'B1'),
        link('B1', 'K2'),
        link('B1', 'K4'),
        link('K2', 'M1'),
        link('K4', 'M1'),
        link('M1', 'K3')
      ]
    }
    expect(checkFlowDiagramData(mergeTwoIn.nodes, mergeTwoIn.links)).toBe('')
  })

  it('合法流程图（含分支与聚合）校验通过', () => {
    const { nodes, links } = validDiagram()
    expect(checkFlowDiagramData(nodes, links)).toBe('')
  })

  it('兼容数字形态 stepType 入参', () => {
    const nodes = asDirtyBackendPayload<ModFlowNode[]>([
      { key: 'K1', stepType: 0, text: '开始' },
      { key: 'K2', stepType: 2, text: '工作', tacheId: '1' },
      { key: 'K3', stepType: 1, text: '结束' }
    ])
    const links = [link('K1', 'K2'), link('K2', 'K3')]
    expect(checkFlowDiagramData(nodes, links)).toBe('')
  })
})

describe('wfDiagramPure：节点工厂与坐标助手', () => {
  it('createDiagramNode 生成带默认文本与图形的节点', () => {
    const start = createDiagramNode(WfStepType.START, '100 100')
    expect(start).toMatchObject({ stepType: '0', text: '开始', figure: 'Circle', loc: '100 100' })
    expect(start.remark).toBe('流程开始节点')
    expect(createDiagramNode(WfStepType.TASK, '0 0').figure).toBeUndefined()
    expect(createDiagramNode(WfStepType.BRANCH, '0 0')).toMatchObject({
      text: '分支',
      figure: 'Diamond'
    })
    expect(createDiagramNode(WfStepType.MERGE, '0 0').text).toBe('汇聚')
    expect(createDiagramNode(WfStepType.END, '0 0')).toMatchObject({
      text: '结束',
      figure: 'Circle'
    })
  })

  it('GUID 生成器保持 GEN- 前缀与长度', () => {
    expect(createDiagramNodeKey()).toMatch(/^GEN-[0-9a-f-]{36}$/)
    expect(createDiagramLineId()).toMatch(/^GEN-[0-9a-f-]{36}$/)
  })

  it('parseNodeLoc / formatNodeLoc 容错与往返', () => {
    expect(parseNodeLoc('120 80')).toEqual({ x: 120, y: 80 })
    expect(parseNodeLoc(undefined)).toEqual({ x: 0, y: 0 })
    expect(parseNodeLoc('abc xyz')).toEqual({ x: 0, y: 0 })
    expect(formatNodeLoc(10.4, 20.6)).toBe('10 21')
    expect(formatNodeLoc(parseNodeLoc('30 40').x, parseNodeLoc('30 40').y)).toBe('30 40')
  })

  it('getNodeFigure / getNodeDefaultText / getStepTypeLabel / normalizeStepType', () => {
    expect(getNodeFigure('0')).toBe('Circle')
    expect(getNodeFigure('4')).toBe('Diamond')
    expect(getNodeFigure('2')).toBe('')
    expect(getNodeDefaultText('2')).toBe('工作节点')
    expect(getStepTypeLabel('4')).toBe('分支')
    expect(getStepTypeLabel('5')).toBe('聚合')
    expect(getStepTypeLabel('9')).toBe('未知')
    expect(normalizeStepType(2)).toBe('2')
    expect(normalizeStepType(null)).toBe('')
  })
})

describe('engineManagePure：共享助手', () => {
  it('checkEngineBatchOption 空选择/重复启停拦截', () => {
    expect(checkEngineBatchOption({ lists: [], type: 1, idName: 'tacheId' })).toEqual({
      isOk: false,
      error: '请选择需要操作的信息！',
      ids: []
    })

    const lists = [
      { tacheId: 1, state: 1 },
      { tacheId: 2, state: 1 }
    ]
    const enableCheck = checkEngineBatchOption({ lists, type: 2, idName: 'tacheId' })
    expect(enableCheck.isOk).toBe(false)
    expect(enableCheck.error).toBe('不能启用已经启用的信息！')
    expect(enableCheck.ids).toEqual([1, 2])

    const okCheck = checkEngineBatchOption({
      lists: [{ tacheId: 5, state: 0 }],
      type: 2,
      idName: 'tacheId'
    })
    expect(okCheck).toEqual({ isOk: true, error: '', ids: [5] })

    const disableCheck = checkEngineBatchOption({
      lists: [{ modId: '9', state: 0 }],
      type: 3,
      idName: 'modId'
    })
    expect(disableCheck.error).toBe('不能停用已经停用的信息！')
  })

  it('ENGINE_BATCH_META 文案对齐旧 Index.vue', () => {
    expect(ENGINE_BATCH_META[1]).toEqual({
      confirmMsg: '您确认删除选中的信息吗？',
      successMsg: '删除成功！',
      actionText: '删除'
    })
    expect(ENGINE_BATCH_META[2].successMsg).toBe('启用成功！')
    expect(ENGINE_BATCH_META[3].successMsg).toBe('停用成功！')
  })

  it('状态文案与路由方式派生标签', () => {
    expect(getTacheGridStateLabel(1)).toBe('已启用')
    expect(getTacheGridStateLabel(0)).toBe('未启用')
    expect(getTacheGridStateLabel(undefined)).toBe('-')
    expect(getRuleGroupStateLabel(1)).toBe('有效')
    expect(getRuleGroupStateLabel(0)).toBe('无效')
    expect(resolveRoutingModeLabel({ orgId: 0 })).toBe('默认')
    expect(resolveRoutingModeLabel({ orgId: 8, flowGroupId: 3 })).toBe('规则组')
    expect(resolveRoutingModeLabel({ orgId: 8, orgIsVirtual: 1 })).toBe('规则组')
    expect(resolveRoutingModeLabel({ orgId: 8 })).toBe('机构')
  })

  it('getTacheRuleAttach 映射处理方式到附加配置', () => {
    expect(getTacheRuleAttach(1)).toBe('station')
    expect(getTacheRuleAttach(3)).toBe('org')
    expect(getTacheRuleAttach(4)).toBe('org')
    expect(getTacheRuleAttach(6)).toBe('staff')
    expect(getTacheRuleAttach(5)).toBe('none')
    expect(getTacheRuleAttach(8)).toBe('none')
  })
})

describe('engineManagePure：调度规则校验与入参构建（LI-080 纯函数化）', () => {
  const baseForm = {
    tacheId: '1001',
    ruleType: 5,
    state: 1
  }

  it('validateTacheRuleForm 覆盖全部必选分支', () => {
    expect(validateTacheRuleForm(baseForm)).toBe('')
    expect(validateTacheRuleForm({ ...baseForm, tacheId: '' })).toBe('环节不能为空')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 3 })).toBe('请选择处理机构！')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 4 })).toBe('请选择处理机构！')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 1 })).toBe('请选择处理岗位！')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 6 })).toBe('请选择具体处理人！')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 3, orgId: '7' })).toBe('')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 1, stationId: '3' })).toBe('')
    expect(validateTacheRuleForm({ ...baseForm, ruleType: 6, staffId: '9' })).toBe('')
  })

  it('buildTacheRulePayload 补齐 wfId/appId 并按处理方式清理指派字段', () => {
    const stationForm = {
      ...baseForm,
      ruleType: 1,
      stationId: '3',
      staffId: '9',
      staffName: '张三',
      orgId: '7',
      orgName: '市场部'
    }
    const stationPayload = buildTacheRulePayload(stationForm, {
      wfId: '88',
      appId: '99',
      provincePlace: ['1', '2']
    })
    expect(stationPayload.wfId).toBe('88')
    expect(stationPayload.appId).toBe('99')
    expect(stationPayload.staffId).toBe('')
    expect(stationPayload.orgId).toBe('')
    expect(stationPayload.stationId).toBe('3')
    expect(stationPayload.provincePlace).toBe('1,2')

    const staffForm = { ...baseForm, ruleType: 6, staffId: '9', stationId: '3', orgId: '7' }
    const staffPayload = buildTacheRulePayload(staffForm, {})
    expect(staffPayload.stationId).toBe('')
    expect(staffPayload.orgId).toBe('')
    expect(staffPayload.staffId).toBe('9')

    const orgForm = { ...baseForm, ruleType: 4, orgId: '7', staffId: '9', stationId: '3' }
    const orgPayload = buildTacheRulePayload(orgForm, {})
    expect(orgPayload.staffId).toBe('')
    expect(orgPayload.stationId).toBe('')
    expect(orgPayload.orgId).toBe('7')

    const keepForm = { ...baseForm, wfId: '1', appId: '2' }
    const keepPayload = buildTacheRulePayload(keepForm, { wfId: '88', appId: '99' })
    expect(keepPayload.wfId).toBe('1')
    expect(keepPayload.appId).toBe('2')
    expect(buildTacheRulePayload(keepForm, {}).provincePlace).toBe('')
  })

  it('isNewTacheRule 按 ruleId 判定新增或修改', () => {
    expect(isNewTacheRule(baseForm)).toBe(true)
    expect(isNewTacheRule({ ...baseForm, ruleId: '5' })).toBe(false)
  })
})

describe('模块表单校验纯函数（各 composable 导出）', () => {
  it('validateTacheForm：仅环节名称必填（旧 TacheEdit.vue:56-62）', () => {
    const base = {
      tacheName: '起草',
      tacheCode: '',
      tacheDesc: '',
      tacheType: 2,
      listenerList: '',
      listenerDesc: '',
      state: 1
    }
    expect(validateTacheForm(base)).toBe('')
    expect(validateTacheForm({ ...base, tacheName: '' })).toBe('环节名称不能为空')
    expect(validateTacheForm({ ...base, tacheName: '   ' })).toBe('环节名称不能为空')
  })

  it('validateProcModForm：模板名称必填、排序必填非负整数（旧 ProcModEdit.vue:43-70）', () => {
    const base = {
      modName: '请假模板',
      modDesc: '',
      modType: 1,
      modListener: '',
      sort: 10,
      state: 1
    }
    expect(validateProcModForm(base)).toBe('')
    expect(validateProcModForm({ ...base, modName: '' })).toBe('模板名称不能为空')
    expect(validateProcModForm({ ...base, modName: 'x'.repeat(31) })).toBe(
      '模板名称长度不能超过30个字符'
    )
    expect(validateProcModForm({ ...base, sort: '' })).toBe('无效的数字')
    expect(validateProcModForm({ ...base, sort: 'abc' })).toBe('无效的数字')
    expect(validateProcModForm({ ...base, sort: -1 })).toBe('大于等于0的数字')
    expect(validateProcModForm({ ...base, sort: 1.5 })).toBe('大于等于0的数字')
    expect(validateProcModForm({ ...base, sort: '12345678901' })).toBe('排序值超出范围')
  })

  it('validateProcAppForm：模板必选、机构模式必选机构、规则组模式需先配置（旧 ProcAppEdit.vue:302-342）', () => {
    const base = {
      wfId: 3,
      procModId: 100,
      procModName: '请假模板',
      appDesc: '',
      state: 1
    }
    expect(validateProcAppForm(base)).toBe('')
    expect(validateProcAppForm({ wfId: 3, procModName: '请假模板', appDesc: '', state: 1 })).toBe(
      '请选择流程模板！'
    )
    expect(validateProcAppForm({ ...base, routingMode: 'org' })).toBe('请选择处理机构')
    expect(validateProcAppForm({ ...base, routingMode: 'org', orgId: 8 })).toBe('')
    expect(validateProcAppForm({ ...base, routingMode: 'ruleGroup' })).toBe('请先配置规则组')
    expect(validateProcAppForm({ ...base, routingMode: 'ruleGroup', ruleGroupReady: true })).toBe(
      ''
    )
    expect(validateProcAppForm({ ...base, routingMode: 'ruleGroup', ruleGroupLoading: true })).toBe(
      '规则组数据加载中，请稍候再试'
    )
  })

  it('validateFlowGroupForm：名称/流程类型/虚拟部门必选、说明限长（旧 constants.js:36-43）', () => {
    const base = {
      groupName: '财务审批组',
      groupDesc: '',
      wfId: 3,
      targetOrgId: 7,
      state: 1
    }
    expect(validateFlowGroupForm(base)).toBe('')
    expect(validateFlowGroupForm({ ...base, groupName: '' })).toBe('请输入规则组名称')
    expect(validateFlowGroupForm({ ...base, groupName: 'x'.repeat(51) })).toBe('名称不超过50字')
    expect(validateFlowGroupForm({ ...base, groupDesc: 'x'.repeat(256) })).toBe('说明不超过255字')
    expect(validateFlowGroupForm({ ...base, wfId: undefined })).toBe('请选择流程类型')
    expect(validateFlowGroupForm({ ...base, targetOrgId: undefined })).toBe('请选择虚拟部门')
  })

  it('validateVirtualOrgForm：部门名称与编码必选限长（旧 constants.js:46-54）', () => {
    const base = {
      fullName: '财务虚拟部',
      orgCode: 'V01',
      orgType: 3,
      isVirtual: 1,
      state: 1
    }
    expect(validateVirtualOrgForm(base)).toBe('')
    expect(validateVirtualOrgForm({ ...base, fullName: '' })).toBe('请输入部门名称')
    expect(validateVirtualOrgForm({ ...base, fullName: 'x'.repeat(51) })).toBe('名称不超过50字')
    expect(validateVirtualOrgForm({ ...base, orgCode: '' })).toBe('请输入部门编码')
    expect(validateVirtualOrgForm({ ...base, orgCode: 'x'.repeat(21) })).toBe('编码不超过20字')
  })

  it('normalizeEngineNumber 与 toProcModForm：空串不会误转为 0，工作节点 tacheId=0 同样拦截', () => {
    expect(normalizeEngineNumber('', 1)).toBe(1)
    expect(normalizeEngineNumber('   ', 5)).toBe(5)
    expect(normalizeEngineNumber(0, 1)).toBe(0)
    const modForm = toProcModForm({ modName: '模板', state: '', modType: '', sort: '' })
    expect(modForm.state).toBe(1)
    expect(modForm.modType).toBe(1)
    expect(modForm.sort).toBe(10)

    const zeroTacheDiagram = validDiagram()
    zeroTacheDiagram.nodes[1].tacheId = '0'
    expect(checkFlowDiagramData(zeroTacheDiagram.nodes, zeroTacheDiagram.links)).toBe(
      '有工作节点未配置环节，请双击该节点配置环节。'
    )
  })
})
