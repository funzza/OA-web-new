<script setup lang="ts">
/**
 * 流程图绘制指南弹窗（从 WfDiagramDesigner 拆出，满足 D18 单文件 400 行门禁）
 * 对照旧前端 src/views/flow/base/draw/DrawHelp.vue:9-51（节点介绍与操作说明），
 * 操作说明按新交互模型（原生 SVG 设计器）修订。
 */
import { computed } from 'vue'
import OaDialog from '@/components/dialog/OaDialog.vue'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
  }>(),
  {}
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val: boolean) => emit('update:modelValue', val)
})

/** 节点徽标色（D18：一律使用设计令牌） */
const helpBadgeToken: Record<string, string> = {
  开始节点: 'var(--flow-mod-start)',
  工作节点: 'var(--flow-node-wait)',
  分支节点: 'var(--flow-mod-branch)',
  汇聚节点: 'var(--flow-mod-branch)',
  结束节点: 'var(--flow-mod-end)'
}

/** 绘制指南内容（移植旧 DrawHelp.vue:9-51） */
const helpSections = [
  {
    title: '流程节点介绍',
    items: [
      ['开始节点', '流程任务开始，有且只能配置一个，并且只能有一个出口，不能配置入口。'],
      ['工作节点', '流程任务环节，根据业务需求配置，至少配置一个，并且只能有一个出口，一个入口。'],
      ['分支节点', '流程任务分支，根据业务需求配置，非必需，并且只能有一个入口，可配置多个出口。'],
      [
        '汇聚节点',
        '流程任务聚合，根据业务需求配置，如有分支则为必须，并且只能有一个出口，可配置多个入口。'
      ],
      ['结束节点', '流程任务结束，有且只能配置一个，并且只能有一个入口，不能配置出口。']
    ]
  },
  {
    title: '操作帮助说明',
    items: [
      ['添加节点', '点击左侧节点工具箱中所需类型的节点按钮，即在画布添加对应节点。'],
      ['节点连线', '点击工具栏「连线」开关，先点击起始节点，再点击目标节点建立连线。'],
      ['删除节点', '点击节点选中后，点击工具栏「删除选中」或按键盘 Delete 键删除。'],
      ['删除连线', '点击连线选中后，点击工具栏「删除选中」或按键盘 Delete 键删除。'],
      [
        '节点任务',
        '双击工作节点，在弹窗中选择环节任务，确定后节点自动关联环节任务（保存成功才有效）。'
      ],
      ['连线条件', '双击连线，可在弹窗中编辑连线条件文本（text 与 condition 同步保存）。']
    ]
  }
]
</script>

<template>
  <OaDialog
    v-model="visible"
    title="绘制指南"
    width="720px"
    :show-cancel="false"
    @confirm="visible = false"
  >
    <div v-for="section in helpSections" :key="section.title" class="help-section">
      <h4 class="help-title">{{ section.title }}</h4>
      <ul class="help-list">
        <li v-for="item in section.items" :key="item[0]" class="help-item">
          <span
            class="help-badge"
            :class="{ 'help-badge-plain': !helpBadgeToken[item[0]] }"
            :style="{ '--badge-fill': helpBadgeToken[item[0]] }"
          >
            {{ item[0] }}
          </span>
          <span class="help-desc">{{ item[1] }}</span>
        </li>
      </ul>
    </div>
  </OaDialog>
</template>

<style scoped lang="scss">
.help-section {
  margin-bottom: 16px;
}

.help-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.help-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 6px;
  font-size: var(--font-size-small);
  line-height: 1.6;
}

.help-badge {
  flex: 0 0 auto;
  padding: 1px 8px;
  border-radius: var(--radius-button);
  background: var(--badge-fill, var(--flow-node-wait));
  color: var(--flow-node-text);
  font-weight: 600;
}

.help-badge-plain {
  background: var(--blue-pale);
  color: var(--blue);
}
</style>
