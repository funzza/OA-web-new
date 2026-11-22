/**
 * 流程图模型转换纯函数单元测试
 * 覆盖：
 * - instFlowToGraphData 实例流程图转换（数量、形状、7 种状态样式、compensate=1、BFS 分层、环路、悬空、空数据）
 * - actStateStyle 7 种状态样式及 LI-028 真实渲染注释语义
 * - modFlowToGraphData 模板流程图转换（JSON 解析、坐标映射、形状/色彩、非法 JSON 容错）
 * - graphDataToModSavePayload 反向保存载荷（五字段 JSON 字符串、非工作节点 figure/fill、工作节点 tacheId 往返无损）
 */

import { describe, it, expect } from 'vitest'
import {
  actStateStyle,
  actTypeToLfType,
  FLOW_TOKENS,
  graphDataToModSavePayload,
  instFlowToGraphData,
  modFlowToGraphData,
  nodeProperties
} from '@/flow/diagram/convert'
import { ActState, ActType, type InstFlowData } from '@/flow/diagram/types'

describe('流程模型转换纯函数 (flow-diagram-convert)', () => {
  const sampleInstFlow: InstFlowData = {
    procInstId: 100,
    wfInstId: 200,
    flowInfo: {
      id: 100,
      type: 2,
      actInfos: [
        {
          actId: 1001,
          actType: ActType.START,
          actName: '流程启动',
          actState: ActState.PASSED,
          compensate: 0
        },
        {
          actId: 1002,
          actType: ActType.TASK,
          actName: '填写申请单',
          actState: ActState.PASSED,
          compensate: 0
        },
        {
          actId: 1003,
          actType: ActType.BRANCH,
          actName: '与分支',
          actState: ActState.PASSED,
          compensate: 0
        },
        {
          actId: 1004,
          actType: ActType.TASK,
          actName: '部门经理审批',
          actState: ActState.CURRENT,
          compensate: 0
        },
        {
          actId: 1005,
          actType: ActType.TASK,
          actName: '分管领导审批',
          actState: ActState.WAIT,
          compensate: 0
        },
        {
          actId: 1006,
          actType: ActType.MERGE,
          actName: '与汇聚',
          actState: ActState.WAIT,
          compensate: 0
        },
        {
          actId: 1007,
          actType: ActType.END,
          actName: '流程结束',
          actState: ActState.WAIT,
          compensate: 0
        }
      ],
      moveInfos: [
        { moveId: 2001, fromActId: 1001, toActId: 1002 },
        { moveId: 2002, fromActId: 1002, toActId: 1003 },
        { moveId: 2003, fromActId: 1003, toActId: 1004 },
        { moveId: 2004, fromActId: 1003, toActId: 1005 },
        { moveId: 2005, fromActId: 1004, toActId: 1006 },
        { moveId: 2006, fromActId: 1005, toActId: 1006 },
        { moveId: 2007, fromActId: 1006, toActId: 1007 }
      ]
    }
  }

  describe('instFlowToGraphData 实例流程图转换', () => {
    const graph = instFlowToGraphData(sampleInstFlow)

    it('节点与连线数量与输入数据一致', () => {
      expect(graph.nodes).toHaveLength(7)
      expect(graph.edges).toHaveLength(7)
    })

    it('actType → LogicFlow 形状映射（开始/结束 circle、分支/汇聚 diamond、任务 rect）', () => {
      const byId = new Map(graph.nodes.map((n) => [n.id, n]))
      expect(byId.get('1001')?.type).toBe('circle')
      expect(byId.get('1007')?.type).toBe('circle')
      expect(byId.get('1003')?.type).toBe('diamond')
      expect(byId.get('1006')?.type).toBe('diamond')
      expect(byId.get('1002')?.type).toBe('rect')
      expect(byId.get('1004')?.type).toBe('rect')
    })

    it('节点文本映射 actName，id 映射字符串化 actId', () => {
      const n2 = graph.nodes.find((n) => n.id === '1002')
      expect(n2?.text.value).toBe('填写申请单')
    })

    it('actState 颜色语义对齐 LI-028 并注入 properties', () => {
      const byId = new Map(graph.nodes.map((n) => [n.id, n]))
      // 已过 (1)
      expect(byId.get('1002')?.properties?.fill).toBe(FLOW_TOKENS.PASSED)
      expect(byId.get('1002')?.properties?.stateLabel).toBe('已过')
      // 正处理 (2)
      expect(byId.get('1004')?.properties?.fill).toBe(FLOW_TOKENS.CURRENT)
      expect(byId.get('1004')?.properties?.stateLabel).toBe('正处理')
      // 未过 (6)
      expect(byId.get('1005')?.properties?.fill).toBe(FLOW_TOKENS.WAIT)
      expect(byId.get('1005')?.properties?.stateLabel).toBe('未过')
    })

    it('compensate === 1 节点叠加红色虚线边框', () => {
      const compensateFlow: InstFlowData = {
        flowInfo: {
          actInfos: [
            {
              actId: 888,
              actType: ActType.TASK,
              actName: '补偿节点',
              actState: ActState.PASSED,
              compensate: 1
            }
          ],
          moveInfos: []
        }
      }
      const g = instFlowToGraphData(compensateFlow)
      expect(g.nodes[0].properties?.strokeDasharray).toBe('5,4')
      expect(g.nodes[0].properties?.stroke).toBe(FLOW_TOKENS.FREEED_STROKE)
    })

    it('BFS 分层布局：开始节点在最左层，结束节点在最深层，x 坐标随深度递增', () => {
      const byId = new Map(graph.nodes.map((n) => [n.id, n]))
      const startX = byId.get('1001')!.x
      const endX = byId.get('1007')!.x
      expect(startX).toBe(110)
      expect(endX).toBeGreaterThan(startX)
      expect(byId.get('1003')!.x).toBeLessThan(byId.get('1006')!.x)
    })

    it('连线 id、type、sourceNodeId 与 targetNodeId 映射正确', () => {
      const edge = graph.edges.find((e) => e.id === '2001')
      expect(edge).toBeDefined()
      expect(edge?.type).toBe('polyline')
      expect(edge?.sourceNodeId).toBe('1001')
      expect(edge?.targetNodeId).toBe('1002')
      expect(graph.edges.every((e) => e.type === 'polyline')).toBe(true)
    })

    it('悬空连线（起点或终点不存在）被安全过滤', () => {
      const brokenFlow: InstFlowData = {
        flowInfo: {
          actInfos: [{ actId: 1, actType: ActType.START, actName: '开始', actState: 1 }],
          moveInfos: [
            { moveId: 10, fromActId: 1, toActId: 99999 },
            { moveId: 11, fromActId: 88888, toActId: 1 }
          ]
        }
      }
      const g = instFlowToGraphData(brokenFlow)
      expect(g.nodes).toHaveLength(1)
      expect(g.edges).toHaveLength(0)
    })

    it('环路（回退/打回跳转）：BFS 防重入机制正常终止且不陷入死循环', () => {
      const loopFlow: InstFlowData = {
        flowInfo: {
          actInfos: [
            { actId: 1, actType: ActType.START, actName: '开始', actState: 1 },
            { actId: 2, actType: ActType.TASK, actName: '审核', actState: 2 },
            { actId: 3, actType: ActType.TASK, actName: '退回重填', actState: 1 }
          ],
          moveInfos: [
            { moveId: 1, fromActId: 1, toActId: 2 },
            { moveId: 2, fromActId: 2, toActId: 3 },
            { moveId: 3, fromActId: 3, toActId: 2 } // 回退环路
          ]
        }
      }
      const g = instFlowToGraphData(loopFlow)
      expect(g.nodes).toHaveLength(3)
      expect(g.edges).toHaveLength(3)
    })

    it('空数据与非法数据安全兜底返回空图', () => {
      expect(instFlowToGraphData(null)).toEqual({ nodes: [], edges: [] })
      expect(instFlowToGraphData(undefined)).toEqual({ nodes: [], edges: [] })
      expect(instFlowToGraphData({ flowInfo: { actInfos: [], moveInfos: [] } })).toEqual({
        nodes: [],
        edges: []
      })
    })
  })

  describe('actStateStyle 状态样式与 LI-028 裁定', () => {
    it('覆盖 7 种状态分支及释放态白底红虚线', () => {
      expect(actStateStyle(ActState.PASSED).fill).toBe(FLOW_TOKENS.PASSED)
      expect(actStateStyle(ActState.CURRENT).fill).toBe(FLOW_TOKENS.CURRENT)
      expect(actStateStyle(ActState.SKIPPED).fill).toBe(FLOW_TOKENS.SKIPPED)
      expect(actStateStyle(ActState.CANCELED).fill).toBe(FLOW_TOKENS.CANCELED)
      expect(actStateStyle(ActState.WAIT).fill).toBe(FLOW_TOKENS.WAIT)
      expect(actStateStyle(ActState.FREEWAIT).fill).toBe(FLOW_TOKENS.FREEWAIT)

      // 释放态 (5)：白底 + 红色虚线边框（flowdraw.css:19, 98-101）
      const freed = actStateStyle(ActState.FREEED)
      expect(freed.fill).toBe(FLOW_TOKENS.FREEED_BG)
      expect(freed.stroke).toBe(FLOW_TOKENS.FREEED_STROKE)
      expect(freed.strokeDasharray).toBe('5,4')
      expect(freed.stateLabel).toBe('释放')

      // 未知状态
      expect(actStateStyle(999).stateLabel).toBe('未知')
    })
  })

  describe('modFlowToGraphData 模板流程图转换', () => {
    const sampleModData = {
      modId: 501,
      modName: '请假流程模板',
      nodeDataArray: JSON.stringify([
        {
          key: 'N1',
          stepType: ActType.START,
          text: '开始',
          figure: 'Circle',
          fill: 'var(--flow-mod-start)',
          loc: '50 80'
        },
        { key: 'N2', stepType: ActType.TASK, text: '填写请假单', tacheId: '9001', loc: '240 80' },
        {
          key: 'N3',
          stepType: ActType.BRANCH,
          text: '分支',
          figure: 'Diamond',
          fill: 'var(--flow-mod-branch)',
          loc: '430 80'
        },
        {
          key: 'N4',
          stepType: ActType.END,
          text: '结束',
          figure: 'Circle',
          fill: 'var(--flow-mod-end)',
          loc: '620 80'
        }
      ]),
      linkDataArray: JSON.stringify([
        { lineId: 'E1', from: 'N1', to: 'N2' },
        { lineId: 'E2', from: 'N2', to: 'N3' },
        { lineId: 'E3', from: 'N3', to: 'N4' }
      ])
    }

    it('解析 JSON 字符串并正确映射类型、坐标与 tacheId', () => {
      const g = modFlowToGraphData(sampleModData)
      expect(g.nodes).toHaveLength(4)
      expect(g.edges).toHaveLength(3)

      const startNode = g.nodes.find((n) => n.id === 'N1')!
      expect(startNode.type).toBe('circle')
      expect(startNode.x).toBe(50)
      expect(startNode.y).toBe(80)

      const taskNode = g.nodes.find((n) => n.id === 'N2')!
      expect(taskNode.type).toBe('rect')
      expect(taskNode.properties?.tacheId).toBe('9001')

      const branchNode = g.nodes.find((n) => n.id === 'N3')!
      expect(branchNode.type).toBe('diamond')
      expect(g.edges.every((e) => e.type === 'polyline')).toBe(true)
    })

    it('非法 JSON 字符串安全返回空图', () => {
      expect(modFlowToGraphData({ nodeDataArray: 'invalid-json' })).toEqual({
        nodes: [],
        edges: []
      })
      expect(modFlowToGraphData(null)).toEqual({ nodes: [], edges: [] })
    })
  })

  describe('graphDataToModSavePayload 反向保存载荷', () => {
    it('生成符合 GoJS GraphLinksModel 规范的五字段 JSON 字符串保存格式', () => {
      const mod = modFlowToGraphData({
        nodeDataArray: JSON.stringify([
          {
            key: 'A',
            stepType: ActType.START,
            text: '开始',
            loc: '10 20',
            fill: 'var(--flow-mod-start)'
          },
          { key: 'B', stepType: ActType.TASK, text: '审批', tacheId: '88', loc: '200 20' },
          {
            key: 'C',
            stepType: ActType.BRANCH,
            text: '分支',
            loc: '390 20',
            fill: 'var(--flow-mod-branch)'
          },
          {
            key: 'D',
            stepType: ActType.END,
            text: '结束',
            loc: '580 20',
            fill: 'var(--flow-mod-end)'
          }
        ]),
        linkDataArray: JSON.stringify([{ lineId: 'L1', from: 'A', to: 'B' }])
      })

      const payload = graphDataToModSavePayload(mod, '501')
      expect(payload.modId).toBe('501')

      // 验证 class 与 modelData 为 JSON 字符串
      expect(JSON.parse(payload.class)).toBe('go.GraphLinksModel')
      expect(JSON.parse(payload.modelData)).toEqual({ position: '-5 -5' })

      const nodes = JSON.parse(payload.nodeDataArray)
      const links = JSON.parse(payload.linkDataArray)
      expect(nodes).toHaveLength(4)
      expect(links).toHaveLength(1)

      // 开始/结束带 Circle 与 fill，分支带 Diamond 与 fill
      expect(nodes[0]).toMatchObject({
        figure: 'Circle',
        fill: 'var(--flow-mod-start)',
        loc: '10 20'
      })
      expect(nodes[2]).toMatchObject({
        figure: 'Diamond',
        fill: 'var(--flow-mod-branch)',
        loc: '390 20'
      })
      expect(nodes[3]).toMatchObject({
        figure: 'Circle',
        fill: 'var(--flow-mod-end)',
        loc: '580 20'
      })

      // 工作节点不带 figure 与 fill，保留 tacheId
      expect(nodes[1].figure).toBeUndefined()
      expect(nodes[1].tacheId).toBe('88')
    })

    it('模板 → LogicFlow → 保存载荷 往返关键字段无损', () => {
      const original = {
        nodeDataArray: JSON.stringify([
          {
            key: 'A',
            stepType: ActType.START,
            text: '开始',
            loc: '0 0',
            fill: 'var(--flow-mod-start)'
          },
          { key: 'B', stepType: ActType.TASK, text: '任务节点', tacheId: '99', loc: '180 0' }
        ]),
        linkDataArray: JSON.stringify([{ lineId: 'L1', from: 'A', to: 'B' }])
      }

      const g = modFlowToGraphData(original)
      const payload = graphDataToModSavePayload(g, '501')
      const roundNodes = JSON.parse(payload.nodeDataArray)
      const roundLinks = JSON.parse(payload.linkDataArray)

      expect(roundNodes[1]).toMatchObject({
        key: 'B',
        stepType: ActType.TASK,
        text: '任务节点',
        tacheId: '99',
        loc: '180 0'
      })
      expect(roundLinks[0]).toMatchObject({ lineId: 'L1', from: 'A', to: 'B' })
    })
  })

  describe('actTypeToLfType 与 nodeProperties 辅助函数', () => {
    it('actTypeToLfType 覆盖开始/结束/分支/汇聚与其他活动', () => {
      expect(actTypeToLfType(ActType.START)).toBe('circle')
      expect(actTypeToLfType(ActType.END)).toBe('circle')
      expect(actTypeToLfType(ActType.BRANCH)).toBe('diamond')
      expect(actTypeToLfType(ActType.MERGE)).toBe('diamond')
      expect(actTypeToLfType(ActType.TASK)).toBe('rect')
      expect(actTypeToLfType(ActType.AUTO)).toBe('rect')
    })

    it('nodeProperties 正确设置尺寸与样式', () => {
      const rectProp = nodeProperties('rect', { fill: 'var(--flow-node-passed)' })
      expect(rectProp.width).toBe(150)
      expect(rectProp.height).toBe(40)
      expect((rectProp.style as { fill: string }).fill).toBe('var(--flow-node-passed)')

      const circleProp = nodeProperties('circle', {})
      expect(circleProp.r).toBe(26)

      const diamondProp = nodeProperties('diamond', {})
      expect(diamondProp.rx).toBe(30)
      expect(diamondProp.ry).toBe(30)
    })
  })
})
