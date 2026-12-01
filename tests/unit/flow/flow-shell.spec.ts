import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { compileStyle } from 'vue/compiler-sfc'
import { h } from 'vue'
import FlowShell from '@/flow/components/FlowShell.vue'
import FlowNavRail from '@/flow/components/FlowNavRail.vue'
import FlowSection from '@/flow/components/FlowSection.vue'
import OaSensitiveText from '@/components/sensitive/OaSensitiveText.vue'
import * as flowInstApi from '@/api/flow/inst'
import * as orgApi from '@/api/sys/org'
import * as staffApi from '@/api/staff'

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn()
  })
}))

describe('三页签流程表单外壳 (FlowShell.vue)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(flowInstApi, 'getRefundableActApi').mockResolvedValue([])
    vi.spyOn(flowInstApi, 'pageProcTaskLogApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
    vi.spyOn(flowInstApi, 'listBidProcApi').mockResolvedValue([])
    vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
    vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue({
      list: [],
      total: 0,
      pageNo: 1,
      pageSize: 10,
      pages: 0
    })
  })

  it('渲染页头标题、eyebrow 与状态徽标', () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '请假申请单',
        eyebrow: 'HUMAN RESOURCES',
        state: {
          isAdmin: false,
          isH: false,
          isFormEdit: true,
          isRecall: false,
          isOprate: false,
          isCancel: false,
          statusBadgeText: '填写中',
          showOpinionBox: false
        }
      }
    })

    expect(wrapper.find('.eyebrow').text()).toBe('HUMAN RESOURCES')
    expect(wrapper.find('h1').text()).toContain('请假申请单')
    expect(wrapper.find('.status-badge').text()).toBe('填写中')
  })

  it('三页签切换与 switchType 双向同步', async () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '测试流程',
        switchType: 1
      }
    })

    const buttons = wrapper.findAll('.form-tabbar button')
    expect(buttons.length).toBe(3)
    expect(buttons[0].attributes('aria-selected')).toBe('true')

    // 切换至页签 2：流程图
    await buttons[1].trigger('click')
    expect(wrapper.emitted('update:switchType')?.[0]).toEqual([2])

    // 切换至页签 3：流程日志
    await buttons[2].trigger('click')
    expect(wrapper.emitted('update:switchType')?.[1]).toEqual([3])
  })

  it('意见框显隐与 update:opinion 响应', async () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '审批流程',
        opinion: '初始意见',
        state: {
          isAdmin: false,
          isH: false,
          isFormEdit: false,
          isRecall: false,
          isOprate: true,
          isCancel: true,
          statusBadgeText: '待办理',
          showOpinionBox: true
        }
      }
    })

    const opinionSection = wrapper.find('#section-opinion')
    expect(opinionSection.exists()).toBe(true)
    expect(opinionSection.classes()).toContain('no-print')

    const textarea = wrapper.find('textarea')
    expect(textarea.exists()).toBe(true)

    await textarea.setValue('新审批意见')
    expect(wrapper.emitted('update:opinion')).toBeTruthy()
  })

  it('吸底操作栏事件透传', async () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '请假申请',
        actions: {
          showSave: true,
          showSubmit: true,
          showFinishProc: false,
          showBackDirect: false,
          showRecall: false,
          showCancel: false,
          showPrint: false
        }
      }
    })

    const saveBtn = wrapper.find('.btn-save')
    expect(saveBtn.exists()).toBe(true)
    await saveBtn.trigger('click')
    expect(wrapper.emitted('save')).toBeTruthy()

    const submitBtn = wrapper.find('.btn-submit')
    expect(submitBtn.exists()).toBe(true)
    await submitBtn.trigger('click')
    expect(wrapper.emitted('submit')).toBeTruthy()
  })

  it('三大公共弹窗自动挂载及事件交互', async () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '请假申请',
        taskId: 12345,
        bidId: 888,
        showBackDialog: false,
        showSelDealManDialog: false,
        showRelaProcDialog: false
      }
    })

    // 验证三大弹窗组件均已成功挂载在 FlowShell 中
    expect(wrapper.findComponent({ name: 'BackDirectDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'SelDealManDialog' }).exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'RelaProcDialog' }).exists()).toBe(true)

    // 回退弹窗激活时透传 taskId
    await wrapper.setProps({ showBackDialog: true })
    const backDialog = wrapper.findComponent({ name: 'BackDirectDialog' })
    expect(backDialog.props('modelValue')).toBe(true)
    expect(backDialog.props('taskId')).toBe(12345)

    // 触发回退成功事件
    backDialog.vm.$emit('success')
    expect(wrapper.emitted('backSuccess')).toBeTruthy()

    // 选人弹窗确认事件透传
    await wrapper.setProps({ showSelDealManDialog: true })
    const selManDialog = wrapper.findComponent({ name: 'SelDealManDialog' })
    expect(selManDialog.props('modelValue')).toBe(true)

    selManDialog.vm.$emit('confirm', { staffId: 1001, staffName: '李四' })
    expect(wrapper.emitted('confirmDealMan')).toBeTruthy()
    expect(wrapper.emitted('confirmDealMan')![0]).toEqual([{ staffId: 1001, staffName: '李四' }])

    // 关联流程弹窗透传 bidId 与 title
    await wrapper.setProps({ showRelaProcDialog: true, relaTitle: '投标关联流程' })
    const relaDialog = wrapper.findComponent({ name: 'RelaProcDialog' })
    expect(relaDialog.props('modelValue')).toBe(true)
    expect(relaDialog.props('bidId')).toBe(888)
    expect(relaDialog.props('title')).toBe('投标关联流程')
  })

  it('只读/非编辑态（isFormEdit === false）自动置空 sectionStatus，退化为清爽章节导航并抑制分节待填胶囊', () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '归档用车申请',
        state: {
          isAdmin: false,
          isH: true,
          isFormEdit: false,
          isRecall: false,
          isOprate: false,
          isCancel: false,
          statusBadgeText: '已归档',
          showOpinionBox: false
        },
        sections: [
          { id: 'sec-1', number: '01', title: '基本信息' },
          { id: 'sec-2', number: '02', title: '用车详情' }
        ],
        sectionStatus: {
          'sec-1': 'done',
          'sec-2': 'todo'
        }
      },
      slots: {
        default: () =>
          h(
            FlowSection,
            {
              id: 'sec-2',
              number: '02',
              title: '用车详情',
              status: 'todo',
              statusText: '待填 2 项'
            },
            {
              extra: () => h('span', { class: 'custom-extra' }, '只读附注'),
              default: () => h('div', '表单内容')
            }
          )
      }
    })

    // 移动端进度条隐藏
    expect(wrapper.find('.form-mobile-progress').exists()).toBe(false)

    // 右侧导航自动退化为章节导航，不展示填写进度百分比与必填提示
    const navRail = wrapper.findComponent(FlowNavRail)
    expect(navRail.props('sectionStatus')).toBeUndefined()
    expect(navRail.props('readonly')).toBe(true)
    expect(navRail.find('.progress-header').exists()).toBe(false)
    expect(navRail.find('.simple-title').text()).toBe('章节导航')
    expect(navRail.find('.form-index-note').exists()).toBe(false)

    // 子分节抑制「待填 2 项」状态胶囊，但不影响 #extra 插槽
    expect(wrapper.find('.section-status').exists()).toBe(false)
    expect(wrapper.find('.custom-extra').text()).toBe('只读附注')
  })

  it('编辑态（isFormEdit === true）保持实时填写进度条、分节状态胶囊与必填提示正常展示', () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '新建用车申请',
        state: {
          isAdmin: false,
          isH: false,
          isFormEdit: true,
          isRecall: false,
          isOprate: false,
          isCancel: false,
          statusBadgeText: '填写中',
          showOpinionBox: false
        },
        sections: [
          { id: 'sec-1', number: '01', title: '基本信息' },
          { id: 'sec-2', number: '02', title: '用车详情' }
        ],
        sectionStatus: {
          'sec-1': 'done',
          'sec-2': 'todo'
        }
      },
      slots: {
        default: () =>
          h(FlowSection, {
            id: 'sec-2',
            number: '02',
            title: '用车详情',
            status: 'todo',
            statusText: '待填 2 项'
          })
      }
    })

    expect(wrapper.find('.form-mobile-progress').exists()).toBe(true)
    expect(wrapper.find('.mobile-progress-val').text()).toBe('1 / 2 必填')

    const navRail = wrapper.findComponent(FlowNavRail)
    expect(navRail.props('readonly')).toBe(false)
    expect(navRail.find('.progress-header').exists()).toBe(true)
    expect(navRail.find('.progress-count').text()).toBe('1 / 2 必填')
    expect(navRail.find('.form-index-note').exists()).toBe(true)

    expect(wrapper.find('.section-status').text()).toBe('待填 2 项')
  })

  it('打印样式通过 :deep(.oa-sensitive-toggle) 穿透 scoped 样式命中子组件显隐按钮', () => {
    const wrapper = mount(FlowShell, {
      props: {
        title: '涉敏流程打印验证'
      },
      slots: {
        default: () => h(OaSensitiveText, { value: '13800138000', type: 'phone' })
      }
    })

    const existingScopeAttr = Object.keys(wrapper.attributes()).find((attr) =>
      attr.startsWith('data-v-')
    )
    const scopeId = existingScopeAttr ?? 'data-v-flow-shell-print'
    if (!existingScopeAttr) {
      wrapper.element.setAttribute(scopeId, '')
    }

    const scssPath = resolve(process.cwd(), 'src/flow/components/flow-shell.scss')
    const compiled = compileStyle({
      source: readFileSync(scssPath, 'utf8'),
      filename: scssPath,
      id: scopeId,
      scoped: true,
      preprocessLang: 'scss'
    })
    expect(compiled.errors).toEqual([])

    const printBlockMatch = compiled.code.match(/@media\s+print\s*\{([\s\S]*?\})\s*\}/)
    expect(printBlockMatch).toBeTruthy()
    const printCss = printBlockMatch![1]
    expect(printCss).toContain(`[${scopeId}] .oa-sensitive-toggle`)
    expect(printCss).toContain('display: none !important')
    expect(printCss).not.toContain(`.oa-sensitive-toggle[${scopeId}]`)

    const selectorMatch = printCss.match(/([^\n{}]*\.oa-sensitive-toggle)\s*\{/)
    expect(selectorMatch).toBeTruthy()
    const compiledSelector = selectorMatch![1].trim()

    const toggleBtn = wrapper.find('.oa-sensitive-toggle')
    expect(toggleBtn.exists()).toBe(true)
    expect(toggleBtn.element.matches(compiledSelector)).toBe(true)
    expect(toggleBtn.element.matches(`.oa-sensitive-toggle[${scopeId}]`)).toBe(false)
  })
})
