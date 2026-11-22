import { describe, it, expect } from 'vitest'
import {
  ALL_CATEGORY_KEY,
  countHallWorkflows,
  extractCommonWorkflows,
  filterHallGroups,
  flattenHallWorkflows,
  isCommonWorkflow,
  normalizeHallGroups,
  resolveCategoryKey,
  resolveCategoryVisual,
  resolveWorkflowKey,
  splitHighlightSegments
} from '@/modules/flow/center/utils/flowHallPure'
import type { FlowCateWfGroup, FlowModCateWfGroup } from '@/api/flow/center'

describe('flowHallPure 新建流程大厅纯函数', () => {
  it('resolveCategoryVisual 按业务关键词映射 8 色与图标，未命中按索引轮换 1~8', () => {
    expect(resolveCategoryVisual('印章证照', 0)).toEqual({
      colorIndex: 1,
      icon: 'seal',
      toneClass: 'cat-tone-1'
    })
    expect(resolveCategoryVisual('考勤请假', 0)).toEqual({
      colorIndex: 2,
      icon: 'calendar',
      toneClass: 'cat-tone-2'
    })
    expect(resolveCategoryVisual('财务报销', 0)).toEqual({
      colorIndex: 5,
      icon: 'wallet',
      toneClass: 'cat-tone-5'
    })
    expect(resolveCategoryVisual('工程投标', 0)).toEqual({
      colorIndex: 6,
      icon: 'flag',
      toneClass: 'cat-tone-6'
    })
    // 未命中关键词时按索引轮换 1~8
    expect(resolveCategoryVisual('其他业务', 0)).toEqual({
      colorIndex: 1,
      icon: 'grid',
      toneClass: 'cat-tone-1'
    })
    expect(resolveCategoryVisual('其他业务', 7)).toEqual({
      colorIndex: 8,
      icon: 'grid',
      toneClass: 'cat-tone-8'
    })
    expect(resolveCategoryVisual('其他业务', 8)).toEqual({
      colorIndex: 1,
      icon: 'grid',
      toneClass: 'cat-tone-1'
    })
  })

  it('真实 9 大业务分类覆盖全部 8 色且图标零碰撞，投标/项目/合同严格区分（修复 G-008）', () => {
    const realCategories = [
      '投标管理类',
      '项目管理类',
      '行政办公类',
      '合同管理',
      '人力资源类',
      '信息发布类',
      '检测管理',
      '销售管理',
      '财务管理'
    ]
    const visuals = realCategories.map((name, idx) => resolveCategoryVisual(name, idx))

    // 投标 / 项目 / 合同三类颜色与图标均完全不同
    const [bid, project, , contract] = visuals
    expect(new Set([bid.colorIndex, project.colorIndex, contract.colorIndex]).size).toBe(3)
    expect(new Set([bid.icon, project.icon, contract.icon]).size).toBe(3)
    expect(bid).toEqual({ colorIndex: 6, icon: 'flag', toneClass: 'cat-tone-6' })
    expect(project).toEqual({ colorIndex: 2, icon: 'briefcase', toneClass: 'cat-tone-2' })
    expect(contract).toEqual({ colorIndex: 1, icon: 'contract', toneClass: 'cat-tone-1' })

    // 全部 8 组色标 (1..8) 均有使用，且 9 大分类图标互不重复
    expect(new Set(visuals.map((v) => v.colorIndex)).size).toBe(8)
    expect(new Set(visuals.map((v) => v.icon)).size).toBe(realCategories.length)
  })

  it('resolveCategoryKey 与 resolveWorkflowKey 完整兼容普通流程与流程模板 isMod', () => {
    const normalGroup: FlowCateWfGroup = {
      wfCateId: 10,
      wfCate: { wfCateId: 10, cateName: '行政办公' },
      wfInfos: [{ wfId: 101, wfName: '公章使用申请' }]
    }
    const modGroup: FlowModCateWfGroup = {
      cateModId: 20,
      wfCate: { cateModId: 20, cateName: '财务模板' },
      wfInfos: [{ wfModId: 202, wfName: '差旅报销模板' }]
    }
    expect(resolveCategoryKey(normalGroup, 0)).toBe('10')
    expect(resolveCategoryKey(modGroup, 1)).toBe('20')
    expect(resolveCategoryKey({ wfCate: { cateName: '无ID分类' } }, 3)).toBe('3')

    expect(resolveWorkflowKey({ wfId: 101, wfName: '公章' }, 0)).toBe('101')
    expect(resolveWorkflowKey({ wfModId: 202, wfName: '模板' }, 1)).toBe('202')
    expect(resolveWorkflowKey({ wfName: '兜底' }, 4)).toBe('4')
  })

  it('isCommonWorkflow 防御 Jackson null -> "" 与 0/undefined', () => {
    expect(isCommonWorkflow({ isCommon: 1 })).toBe(true)
    expect(isCommonWorkflow({ isCommon: 0 })).toBe(false)
    expect(isCommonWorkflow({})).toBe(false)
    // 模拟后端 Jackson 将 null 序列化为空字符串 ""
    expect(isCommonWorkflow({ isCommon: '' })).toBe(false)
    expect(isCommonWorkflow({ isCommon: null })).toBe(false)
  })

  it('normalizeHallGroups / extractCommonWorkflows / filterHallGroups 联动正确', () => {
    const raw: FlowCateWfGroup[] = [
      {
        wfCateId: 1,
        wfCate: { cateName: '印章证照' },
        wfCount: 2,
        wfInfos: [
          {
            wfId: 101,
            wfName: '公章使用申请',
            wfDesc: '公司公章与合同章用印',
            initial: 'GZSYSQ',
            isCommon: 1
          },
          { wfId: 102, wfName: '证照借用申请', isCommon: 0 }
        ]
      },
      {
        wfCateId: 2,
        wfCate: { cateName: '考勤请假' },
        wfCount: 1,
        wfInfos: [{ wfId: 201, wfName: '请假申请', initial: 'QJSQ', isCommon: 1 }]
      }
    ]

    const groups = normalizeHallGroups(raw)
    expect(groups).toHaveLength(2)
    expect(countHallWorkflows(groups)).toBe(3)

    const commons = extractCommonWorkflows(groups)
    expect(commons.map((c) => c.wfName)).toEqual(['公章使用申请', '请假申请'])

    // 按流程名过滤
    const byName = filterHallGroups(groups, ALL_CATEGORY_KEY, '公章')
    expect(flattenHallWorkflows(byName).map((i) => i.wfName)).toEqual(['公章使用申请'])

    // 按分类名命中整组
    const byCate = filterHallGroups(groups, ALL_CATEGORY_KEY, '印章')
    expect(flattenHallWorkflows(byCate)).toHaveLength(2)

    // 按后端拼音首字母 initial 过滤
    const byInitial = filterHallGroups(groups, ALL_CATEGORY_KEY, 'qjsq')
    expect(flattenHallWorkflows(byInitial).map((i) => i.wfName)).toEqual(['请假申请'])

    // 按指定分类胶囊过滤
    const byCategoryKey = filterHallGroups(groups, '2', '')
    expect(byCategoryKey).toHaveLength(1)
    expect(byCategoryKey[0].cateName).toBe('考勤请假')
  })

  it('splitHighlightSegments 按关键词切分高亮片段且保留大小写', () => {
    expect(splitHighlightSegments('公章使用申请', '公章')).toEqual([
      { text: '公章', match: true },
      { text: '使用申请', match: false }
    ])
    expect(splitHighlightSegments('OA审批oa测试', 'oa')).toEqual([
      { text: 'OA', match: true },
      { text: '审批', match: false },
      { text: 'oa', match: true },
      { text: '测试', match: false }
    ])
    expect(splitHighlightSegments('公章使用申请', '')).toEqual([
      { text: '公章使用申请', match: false }
    ])
  })
})
