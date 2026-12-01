/**
 * 劳务分包合同（/flow/LaborSubcontract）高精度保证金、只读脱敏/打印联动与持久化限制提示回归测试（任务卡 T-0100 返工）
 * 覆盖：
 * 1. 履约保证金 100000000 × 0.123456% 在视图展示、保存发包与 Word 导出三处均为 123456；
 * 2. 只读态 DOM 脱敏（jfkhhzh/yfkhhzh/jflxdh/yflxdh/yftrzyryb_sfzh）、beforeprint 展示明文、afterprint 恢复脱敏；
 * 3. 编辑态保存与 Word 导出发包完整保留明文原值；
 * 4. 附表与附件区非阻塞持久化限制提示渲染验证。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus, { ElMessage } from 'element-plus'
import { createMockUserInfo } from '../../../../helpers'
import * as fileApi from '@/api/file'
import * as contractApi from '@/api/flow/contract-manage'
import type { LaborSubcontractFormState } from '@/api/flow/contract-manage/labor-subcontract-types'
import * as instApi from '@/api/flow/inst'
import * as buildApi from '@/api/project/build'
import * as staffApi from '@/api/staff'
import * as orgApi from '@/api/sys/org'
import * as platformFile from '@/core/platform/file'
import { createInitialLaborSubcontractForm } from '@/modules/flow/contract-manage/utils/laborSubcontractPure'
import LaborSubcontractView from '@/modules/flow/contract-manage/views/LaborSubcontractView.vue'
import { useAuthStore } from '@/stores/auth'

const routeQuery = reactive<Record<string, string>>({})

vi.mock('vue-router', () => ({
  useRoute: () => ({ path: '/flow/LaborSubcontract', query: routeQuery }),
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
    replace: vi.fn(),
    options: { history: { state: { back: '/flow/waitdeal' } } }
  })
}))

const EMPTY_PAGE = { list: [], total: 0, pageSize: 10, pages: 0 }
const CREATOR = createMockUserInfo({
  userId: 10,
  userName: '发起人甲',
  orgId: 100,
  orgName: '合约法务部',
  userType: 3
})

const VALID_KV = Object.fromEntries(
  (
    'wfId=304|applyMan=10|applyManName=发起人甲|orgName=合约法务部|xmqc=高精度项目|' +
    'htyf=赣江劳务有限公司|gcmc=桥梁工程|gcdd=南昌|lwfbzymc=钢筋作业|lwfbzhfw=K1-K3|' +
    'lwfbsgbw=桥墩|lwfbnr=钢筋绑扎|htqdrq=2026-12-01|zzssl=3|htjk=0|htjkName=固定总价合同|' +
    'zdhtzj=100000000|lybzjzhtzjbl=0.123456|htqsrq=2026-12-05|jgyszlpd=0|jgyszlpdName=合格|' +
    'jgyspdzl=0|jgyspdzlName=合格|qxzrq=2|yqjgwyj=1000|lsjrgdj=300|htydfwwshclj=1.1|' +
    'cldsshpcj=1.2|yfgjsbbzwyj=2|myzqjsrq=25|zffs=0|zffsName=银行转账|zgzfbl=85|' +
    'yfycqcwyj=2000|qrwglwsljjjxq=10|bhtqddd=南昌|yffddbr=王法定|yfnsrsbh=91360100000000001X|' +
    'yfyhlb=建行|yfkhyh=建行南昌支行|yfkhhzh=36050154010000008888|yffrzsd=南昌市|yftxdz=南昌市|' +
    'yflxdh=13800138000'
  )
    .split('|')
    .map((p) => p.split('='))
) as Partial<LaborSubcontractFormState>

const buildForm = (patch?: Partial<LaborSubcontractFormState>): LaborSubcontractFormState => ({
  ...createInitialLaborSubcontractForm(),
  ...VALID_KV,
  ...patch
})

const findButton = (wrapper: Pick<VueWrapper, 'findAll'>, text: string) =>
  wrapper.findAll('button').find((btn) => btn.text().includes(text))

function resetRouteQuery(next?: Record<string, string>) {
  for (const key of Object.keys(routeQuery)) delete routeQuery[key]
  if (next) Object.assign(routeQuery, next)
}

const mountedWrappers: Array<{ unmount: () => void }> = []
function mountView() {
  const wrapper = mount(LaborSubcontractView, { global: { plugins: [ElementPlus] } })
  mountedWrappers.push(wrapper)
  return wrapper
}

afterEach(() => {
  while (mountedWrappers.length > 0) mountedWrappers.pop()?.unmount()
  vi.restoreAllMocks()
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
  resetRouteQuery()
  useAuthStore().userInfo = { ...CREATOR }
  vi.spyOn(ElMessage, 'success').mockImplementation(() => ({ close: vi.fn() }))
  vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValue({})
  vi.spyOn(contractApi, 'saveLaborSubcontractApi').mockResolvedValue('1577232787046400001')
  vi.spyOn(contractApi, 'exportLaborSubcontractWordApi').mockResolvedValue({
    blob: new Blob(['doc']),
    filename: '高精度项目_劳务分包合同.doc'
  })
  vi.spyOn(buildApi, 'listBuildRegistrantApi').mockResolvedValue([])
  vi.spyOn(buildApi, 'pageBuildProjectApi').mockResolvedValue({ pageInfo: EMPTY_PAGE })
  vi.spyOn(instApi, 'pageProcTaskLogApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(fileApi, 'uploadAttachmentApi').mockResolvedValue([])
  vi.spyOn(orgApi, 'getOrgTreeApi').mockResolvedValue([])
  vi.spyOn(staffApi, 'pageStaffApi').mockResolvedValue(EMPTY_PAGE)
  vi.spyOn(platformFile, 'saveBlob').mockResolvedValue(undefined)
})

describe('缺陷 #4 & #5 与持久化提示：保证金三处一致、只读脱敏/打印明文联动及限制提示', () => {
  it('履约保证金 100000000×0.123456%=123456 与 1234.56×0.1%=1.23456 在视图、保存与 Word 三处精确一致', async () => {
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const wordSpy = vi.spyOn(contractApi, 'exportLaborSubcontractWordApi')

    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const wrapper = mountView()
    await flushPromises()

    // 1. 大额高精度：100000000 × 0.123456% === '123456'（绝不舍入为 123500）
    Object.assign(wrapper.vm.form, buildForm({ zdhtzj: '100000000', lybzjzhtzjbl: '0.123456' }))
    await flushPromises()
    expect(wrapper.text()).toContain('123456')
    expect(wrapper.text()).not.toContain('123500')
    await findButton(wrapper, '保存')!.trigger('click')
    await wrapper.find('.action-btn-export-word').trigger('click')
    await flushPromises()
    expect(saveSpy.mock.calls[0]?.[0]?.laborSubcontractExtend.lybzj).toBe('123456')
    expect(wordSpy.mock.calls[0]?.[0]?.lybzj).toBe('123456')

    // 2. 小数精确商：1234.56 × 0.1% === '1.23456'（绝不人为截断/四舍五入为 1.23）
    Object.assign(wrapper.vm.form, buildForm({ zdhtzj: '1234.56', lybzjzhtzjbl: '0.1' }))
    await flushPromises()
    expect(wrapper.text()).toContain('1.23456')
    await findButton(wrapper, '保存')!.trigger('click')
    await wrapper.find('.action-btn-export-word').trigger('click')
    await flushPromises()
    expect(saveSpy.mock.calls[1]?.[0]?.laborSubcontractExtend.lybzj).toBe('1.23456')
    expect(wordSpy.mock.calls[1]?.[0]?.lybzj).toBe('1.23456')
  })

  it('只读态脱敏银行账号/联系电话/身份证号，beforeprint 明文、afterprint 恢复脱敏，编辑原值发包并渲染提示', async () => {
    const jfBank = '1992122454488888'
    const yfBank = '36050154010000008888'
    const jfPhone = '0791-88102788'
    const yfPhone = '13800138000'
    const staffIdCard = '360102199001011234'
    const secrets = [jfBank, yfBank, jfPhone, yfPhone, staffIdCard]
    const staffRow = {
      yftrzyryb_index: 1,
      yftrzyryb_gwhgz: '项目负责人',
      yftrzyryb_xm: '张工',
      yftrzyryb_sfzh: staffIdCard,
      yftrzyryb_cnwyj: '5000',
      yftrzyryb_dcsj: '2026-12-10',
      yftrzyryb_bz: ''
    }

    vi.spyOn(contractApi, 'getLaborSubcontractInfoApi').mockResolvedValueOnce({
      wfBaseMsg: { wfInstId: '9850', wfId: '304', wfTitle: '归档脱敏合同' },
      laborSubcontractExtend: {
        wfInstId: '9850',
        applyMan: 10,
        finishState: 1,
        jfkhhzh: jfBank,
        yfkhhzh: yfBank,
        jflxdh: jfPhone,
        yflxdh: yfPhone
      }
    })
    resetRouteQuery({ wfInstId: '9850' })
    const ro = mountView()
    await flushPromises()
    ro.vm.form.itemsYftrzyryb = [staffRow]
    await flushPromises()

    // 1. 只读屏幕态全部脱敏且展示附表/附件持久化限制提示
    const screenDom = ro.text()
    for (const s of secrets) expect(screenDom).not.toContain(s)
    expect(screenDom).toContain('1992********8888')
    expect(screenDom).toContain('3605************8888')
    expect(screenDom).toContain('138****8000')
    expect(screenDom).toContain('360102********1234')
    expect(screenDom).toContain('以下 5 张明细附表仅用于当前页面会话在线生成导出合同 Word')
    expect(screenDom).toContain('后端劳务分包合同接口暂未提供附件持久化存储')

    // 2. beforeprint 展示完整明文，afterprint 恢复脱敏
    window.dispatchEvent(new Event('beforeprint'))
    await flushPromises()
    for (const s of secrets) expect(ro.text()).toContain(s)

    window.dispatchEvent(new Event('afterprint'))
    await flushPromises()
    for (const s of secrets) expect(ro.text()).not.toContain(s)
    ro.unmount()

    // 3. 编辑态保存与 Word 导出发包保留完整明文原值
    const saveSpy = vi.spyOn(contractApi, 'saveLaborSubcontractApi')
    const wordSpy = vi.spyOn(contractApi, 'exportLaborSubcontractWordApi')
    resetRouteQuery({ wfId: '304', tacheCode: 'wfApply' })
    const ed = mountView()
    await flushPromises()
    Object.assign(
      ed.vm.form,
      buildForm({
        jfkhhzh: jfBank,
        yfkhhzh: yfBank,
        jflxdh: jfPhone,
        yflxdh: yfPhone,
        itemsYftrzyryb: [staffRow]
      })
    )
    await flushPromises()
    await findButton(ed, '保存')!.trigger('click')
    await ed.find('.action-btn-export-word').trigger('click')
    await flushPromises()
    expect(saveSpy.mock.calls[0]?.[0]?.laborSubcontractExtend).toMatchObject({
      jfkhhzh: jfBank,
      yfkhhzh: yfBank,
      jflxdh: jfPhone,
      yflxdh: yfPhone
    })
    expect(wordSpy.mock.calls[0]?.[0]?.yftrzyryb[0]?.yftrzyryb_sfzh).toBe(staffIdCard)
  })
})
