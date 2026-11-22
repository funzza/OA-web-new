/**
 * FlowDiagramCanvas 流程图画布渲染回归单测（W3-01 P0-2）
 * 验证 LogicFlow 2.x 实例化配置 edgeType 与渲染边数据时必带合法 type，
 * 防止无 type 边在 LogicFlow 2.x 中被视图层静默跳过导致流程图无连线与箭头。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import type { LfGraphData } from '@/flow/diagram/types'

const lfMocks = vi.hoisted(() => {
  const render = vi.fn()
  const fitView = vi.fn()
  const setTheme = vi.fn()
  const on = vi.fn()
  const destroy = vi.fn()
  const constructorSpy = vi.fn()

  class MockLogicFlow {
    constructor(options: Record<string, unknown>) {
      constructorSpy(options)
    }

    render = render
    fitView = fitView
    setTheme = setTheme
    on = on
    destroy = destroy
  }

  return {
    MockLogicFlow,
    render,
    fitView,
    setTheme,
    on,
    destroy,
    constructorSpy
  }
})

vi.mock('@logicflow/core', () => ({
  default: lfMocks.MockLogicFlow
}))

import FlowDiagramCanvas from '@/flow/components/FlowDiagramCanvas.vue'

describe('FlowDiagramCanvas LogicFlow 2.x 连线与箭头渲染 (P0-2)', () => {
  let widthSpy: ReturnType<typeof vi.spyOn>
  let heightSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()
    widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(960)
    heightSpy = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(520)
  })

  afterEach(() => {
    widthSpy.mockRestore()
    heightSpy.mockRestore()
  })

  it('初始化 LogicFlow 配置 edgeType="polyline"，且边缺失 type 时自动兜底为 polyline', () => {
    const graphData: LfGraphData = {
      nodes: [
        { id: 'n1', type: 'circle', x: 110, y: 60, text: { value: '开始' } },
        { id: 'n2', type: 'rect', x: 300, y: 60, text: { value: '部门审批' } },
        { id: 'n3', type: 'circle', x: 490, y: 60, text: { value: '结束' } }
      ],
      edges: [
        { id: 'e1', sourceNodeId: 'n1', targetNodeId: 'n2' },
        { id: 'e2', type: 'bezier', sourceNodeId: 'n2', targetNodeId: 'n3', text: '同意' }
      ]
    }

    const wrapper = mount(FlowDiagramCanvas, {
      props: { graphData }
    })

    expect(lfMocks.constructorSpy).toHaveBeenCalledTimes(1)
    expect(lfMocks.constructorSpy.mock.calls[0][0]).toMatchObject({
      edgeType: 'polyline',
      isSilentMode: true
    })

    expect(lfMocks.setTheme).toHaveBeenCalledTimes(1)
    expect(lfMocks.setTheme.mock.calls[0][0]).toMatchObject({
      baseEdge: { stroke: 'var(--flow-edge-stroke)', strokeWidth: 2 },
      polyline: { stroke: 'var(--flow-edge-stroke)', strokeWidth: 2 }
    })

    expect(lfMocks.render).toHaveBeenCalledTimes(1)
    const renderedData = lfMocks.render.mock.calls[0][0] as {
      edges: Array<{ id: string; type: string; sourceNodeId: string; targetNodeId: string }>
    }
    expect(renderedData.edges).toHaveLength(2)
    expect(renderedData.edges[0]).toMatchObject({
      id: 'e1',
      type: 'polyline',
      sourceNodeId: 'n1',
      targetNodeId: 'n2'
    })
    expect(renderedData.edges[1]).toMatchObject({
      id: 'e2',
      type: 'bezier',
      sourceNodeId: 'n2',
      targetNodeId: 'n3'
    })
    expect(lfMocks.fitView).toHaveBeenCalledTimes(1)

    wrapper.unmount()
    expect(lfMocks.destroy).toHaveBeenCalledTimes(1)
  })
})
