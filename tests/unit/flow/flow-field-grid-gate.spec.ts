import { describe, it, expect } from 'vitest'
import { ESLint } from 'eslint'
import FlowFieldGrid from '@/flow/components/FlowFieldGrid.vue'
import type { FlowFieldSchema } from '@/flow/types'

/**
 * T-0053 门禁单测：`vue/no-restricted-syntax` 禁止 <FlowFieldGrid v-model="...">
 *
 * 背景（任务卡 §2.1）：FlowFieldGrid 的 updateFieldValue 以整对象浅拷贝触发
 * update:modelValue，而各流程 composable 的 form 为 reactive(...)（非 ref）。
 * 模板误写 `<FlowFieldGrid v-model="form">` 时：
 * - `const { form } = useXxxForm()` → Vue 编译为 `_isRef(form) ? (form.value = $event) : null`，
 *   内置控件用户输入被静默丢弃；
 * - `let { form } = ...` → 仅重绑视图局部变量，与 composable 闭包脱节。
 *
 * 规则 ID 说明：必须用 `vue/no-restricted-syntax`（核心 no-restricted-syntax 的
 * Vue 模板扩展）。vue-eslint-parser 的 parseForESLint 不返回 visitorKeys，ESLint 主
 * 遍历器不会进入 Program.templateBody，裸核心规则的选择器在 <template> AST 上恒不命中。
 */

const RULE_ID = 'vue/no-restricted-syntax'

/** 与工程根配置对齐的 ESLint 实例（eslint.config.mjs） */
const eslint = new ESLint()

/** 探针文件路径：落在 src/ 下以命中 eslint.config.mjs 中针对 .vue 文件的规则块 */
const PROBE_FILE = 'src/modules/flow/holiday/views/__gate-probe__.vue'

/** 收集探针代码中命中门禁规则的消息 */
async function lintVue(code: string) {
  const [res] = await eslint.lintText(code, { filePath: PROBE_FILE })
  return res.messages.filter((m) => m.ruleId === RULE_ID)
}

/** 收集 .ts 探针中命中 eslint-comments/no-restricted-disable 的消息 */
async function lintTs(code: string) {
  const [res] = await eslint.lintText(code, {
    filePath: 'src/modules/flow/__gate-probe__.ts'
  })
  return res.messages.filter((m) => m.ruleId === 'eslint-comments/no-restricted-disable')
}

describe('FlowFieldGrid 无参 v-model 机器门禁 (eslint.config.mjs / T-0053)', () => {
  it('负向：PascalCase <FlowFieldGrid v-model="form"> 必须报错并给出中文修复提示', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid v-model="form" :fields="fields" :is-form-edit="isFormEdit" />',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const fields = []',
      'const isFormEdit = true',
      '</script>'
    ].join('\n')

    const hits = await lintVue(code)
    expect(hits).toHaveLength(1)
    expect(hits[0].message).toContain('严禁对 FlowFieldGrid 使用无参 v-model')
    expect(hits[0].message).toContain(':model-value="form"')
    expect(hits[0].message).toContain('@change')
  })

  it('负向：kebab-case <flow-field-grid v-model="form"> 必须同样被拦截', async () => {
    const code = [
      '<template>',
      '  <flow-field-grid v-model="form" :fields="fields" :is-form-edit="isFormEdit" />',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const fields = []',
      'const isFormEdit = true',
      '</script>'
    ].join('\n')

    const hits = await lintVue(code)
    expect(hits).toHaveLength(1)
    expect(hits[0].message).toContain('严禁对 FlowFieldGrid 使用无参 v-model')
  })

  it('负向：同一文件内多处无参 v-model 必须逐处报错（对应修复前 7 视图 15 处）', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid v-model="form" :fields="baseFields" :is-form-edit="isFormEdit" />',
      '  <flow-field-grid v-model="form" :fields="moreFields" :is-form-edit="isFormEdit" />',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const baseFields = []',
      'const moreFields = []',
      'const isFormEdit = true',
      '</script>'
    ].join('\n')

    const hits = await lintVue(code)
    expect(hits).toHaveLength(2)
    expect(hits.map((h) => h.line)).toEqual([2, 3])
  })

  it('正向：:model-value="form" + @change 单键写回必须放行（标准接线范式）', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid',
      '    :model-value="form"',
      '    :fields="fields"',
      '    :is-form-edit="isFormEdit"',
      '    @change="onFieldChange"',
      '  >',
      '    <template #field-wfTitle-readonly>',
      '      <span>{{ form.wfTitle }}</span>',
      '    </template>',
      '  </FlowFieldGrid>',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const fields = []',
      'const isFormEdit = true',
      'function onFieldChange(key: string, value: unknown) {',
      '  ;(form as unknown as Record<string, unknown>)[key] = value',
      '}',
      '</script>'
    ].join('\n')

    expect(await lintVue(code)).toHaveLength(0)
  })

  it('正向：:model-value="form" + @update:model-value 原地 Object.assign 合并必须放行', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid',
      '    :model-value="form"',
      '    :fields="fields"',
      '    @update:model-value="(next) => Object.assign(form, next)"',
      '  />',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const fields = []',
      '</script>'
    ].join('\n')

    expect(await lintVue(code)).toHaveLength(0)
  })

  it('正向：带参数的 v-model（如 v-model:opinion）不属本门禁管辖，必须放行', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid v-model:opinion="form" :fields="fields" />',
      '  <FlowFieldGrid v-model:foo="form" :fields="fields" />',
      '</template>',
      '<script setup lang="ts">',
      'const form = {}',
      'const fields = []',
      '</script>'
    ].join('\n')

    expect(await lintVue(code)).toHaveLength(0)
  })

  it('正向：其他组件（el-input / el-select 等）的 v-model 不得被误报', async () => {
    const code = [
      '<template>',
      '  <el-input v-model="form.wfTitle" />',
      '  <el-select v-model="form.holidayType" />',
      '  <OaAttachmentUpload v-model="attachs" :readonly="!isFormEdit" />',
      '</template>',
      '<script setup lang="ts">',
      'const form = { wfTitle: "", holidayType: "" }',
      'const attachs = []',
      'const isFormEdit = true',
      '</script>'
    ].join('\n')

    expect(await lintVue(code)).toHaveLength(0)
  })

  it('正向：FlowFieldGrid 内部插槽里的 v-model 不得被误报（子代链锚定自身起始标签）', async () => {
    const code = [
      '<template>',
      '  <FlowFieldGrid :model-value="form" :fields="fields" :is-form-edit="isFormEdit">',
      '    <template #field-holidayType>',
      '      <el-select v-model="form.holidayType" />',
      '    </template>',
      '    <template #field-beginTime>',
      '      <el-date-picker v-model="form.beginDate" />',
      '    </template>',
      '  </FlowFieldGrid>',
      '</template>',
      '<script setup lang="ts">',
      'const form = { holidayType: "", beginDate: "" }',
      'const fields = []',
      'const isFormEdit = true',
      '</script>'
    ].join('\n')

    expect(await lintVue(code)).toHaveLength(0)
  })

  it('防绕过：eslint-disable 关闭本门禁规则必须被 eslint-comments/no-restricted-disable 拦截', async () => {
    const code = [
      '// eslint-disable-next-line vue/no-restricted-syntax',
      'export const probe = 1'
    ].join('\n')

    const hits = await lintTs(code)
    expect(hits.length).toBeGreaterThanOrEqual(1)
    expect(hits[0].message).toContain('vue/no-restricted-syntax')
  })
})

/**
 * 组件契约自检：FlowFieldGrid 对外仍以 update:modelValue + change 双事件暴露，
 * 消费侧按契约做单键写回时，change 事件必须携带 (key, value) 且原地生效。
 */
describe('FlowFieldGrid 组件契约：内置控件 change 事件单键写回 (T-0053)', () => {
  const fields: FlowFieldSchema[] = [
    { key: 'wfTitle', label: '流程标题', span: 2 },
    {
      key: 'importance',
      label: '紧急程度',
      type: 'select',
      options: [
        { label: '普通', value: '0' },
        { label: '紧急', value: '1' }
      ]
    }
  ]

  it('内置控件输入后 change 事件按 (key, value) 派发，可单键原地写回同一 reactive 对象', async () => {
    const { reactive } = await import('vue')
    const { mount } = await import('@vue/test-utils')
    const ElementPlus = (await import('element-plus')).default

    const form = reactive<Record<string, unknown>>({ wfTitle: '', importance: '0' })

    // 复刻任务卡 §3 的推荐接线范式
    const wrapper = mount(FlowFieldGrid, {
      props: {
        fields,
        modelValue: form,
        isFormEdit: true
      },
      attrs: {
        onChange: (key: string, value: unknown) => {
          ;(form as Record<string, unknown>)[key] = value
        }
      },
      global: { plugins: [ElementPlus] }
    })

    // 注意：Element Plus 的 el-input 不会把 :id 透传到内层 <input>（id 只落在 <label for>），
    // 故按 placeholder 定位真实输入框（wfTitle 未配 placeholder，回退为「请输入流程标题」）。
    const input = wrapper.find('input[placeholder="请输入流程标题"]')
    expect(input.exists()).toBe(true)
    await input.setValue('系统管理员_请假申请')

    expect(wrapper.emitted('change')).toBeTruthy()
    expect(wrapper.emitted('change')!.at(-1)).toEqual(['wfTitle', '系统管理员_请假申请'])
    // 单键写回后同一 reactive 实例已更新（保存/提交载荷随之生效）
    expect(form.wfTitle).toBe('系统管理员_请假申请')
  })

  it('反证：若消费侧不监听 change（等价于旧 v-model 静默丢弃），form 保持旧值', async () => {
    const { reactive } = await import('vue')
    const { mount } = await import('@vue/test-utils')
    const ElementPlus = (await import('element-plus')).default

    const form = reactive<Record<string, unknown>>({ wfTitle: '', importance: '0' })

    const wrapper = mount(FlowFieldGrid, {
      props: { fields, modelValue: form, isFormEdit: true },
      global: { plugins: [ElementPlus] }
    })

    await wrapper.find('input[placeholder="请输入流程标题"]').setValue('不应被写入')
    expect(form.wfTitle).toBe('')
  })
})
