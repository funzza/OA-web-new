/**
 * wangEditor 公共工具栏白名单（D6.1）
 *
 * 对齐旧 Quilleditor.vue:4-152 自定义工具栏能力（加粗/斜体/下划线/删除线/
 * 引用/代码块/标题/列表/上下标/缩进/对齐/字号/字体/颜色/背景/清除格式/
 * 链接/图片），不引入旧工具栏没有的视频、表格、表情、全屏等入口。
 * T-0035 自 OaRichText.vue 抽出为公共常量，供 info 模块与动态表单
 * rich-editor widget 共用。
 */

export const WANG_EDITOR_TOOLBAR_KEYS = [
  'headerSelect',
  'blockquote',
  '|',
  'bold',
  'underline',
  'italic',
  'through',
  'sup',
  'sub',
  '|',
  'color',
  'bgColor',
  '|',
  'fontSize',
  'fontFamily',
  '|',
  'bulletedList',
  'numberedList',
  '|',
  'justifyLeft',
  'justifyCenter',
  'justifyRight',
  'justifyJustify',
  '|',
  'indent',
  'delIndent',
  '|',
  'codeBlock',
  'insertLink',
  'uploadImage',
  '|',
  'clearStyle'
]
