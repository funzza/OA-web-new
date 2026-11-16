import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'
import eslintPluginComments from '@eslint-community/eslint-plugin-eslint-comments'
import prettier from 'eslint-config-prettier'

export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'docs/**',
      'src/components.d.ts',
      // 工具态目录（Agent 工具运行时状态，非业务代码；T-0042 纳入忽略）
      '.zcode/**'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: ['.vue'],
        sourceType: 'module'
      }
    },
    rules: {
      // D18 机器门禁（T-0053）：严禁对 FlowFieldGrid 使用无参 v-model。
      // 必须使用 vue/no-restricted-syntax（核心 no-restricted-syntax 的 Vue 模板扩展）：
      // vue-eslint-parser 的 parseForESLint 不向 ESLint 返回 visitorKeys，ESLint 主遍历器
      // 不会进入 Program.templateBody，裸核心规则的选择器在 <template> AST 上恒不命中
      // （已实测：裸规则 0 命中、vue/ 扩展规则正常命中）。
      // 选择器以子代链 > 锚定「FlowFieldGrid 自身起始标签上的 v-model」，
      // 避免后代组合符误命中插槽内 el-select / el-input 等 v-model。
      // 全仓实测：修复前精准命中 7 个视图共 15 处，39+ 个已正确接线视图 0 误报。
      'vue/no-restricted-syntax': [
        'error',
        {
          selector:
            "VElement[name='flowfieldgrid'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='model'][argument=null]",
          message:
            '严禁对 FlowFieldGrid 使用无参 v-model：reactive form 会被静默丢弃或与 composable 脱节，请改为 :model-value="form" 配合 @change 单键写回（或 @update:model-value 原地 Object.assign 合并）'
        },
        {
          selector:
            "VElement[name='flow-field-grid'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='model'][argument=null]",
          message:
            '严禁对 FlowFieldGrid 使用无参 v-model：reactive form 会被静默丢弃或与 composable 脱节，请改为 :model-value="form" 配合 @change 单键写回（或 @update:model-value 原地 Object.assign 合并）'
        }
      ]
    }
  },
  {
    plugins: {
      'eslint-comments': eslintPluginComments
    },
    linterOptions: {
      reportUnusedDisableDirectives: 'error'
    },
    rules: {
      // T-0053：将 FlowFieldGrid 门禁规则（核心名与 vue 扩展名并列）纳入禁用清单，
      // 防止通过 eslint-disable 注释绕过。残留边界：.vue 模板内的 HTML 注释由
      // vue/comment-directive 处理，本插件读不到，属工具链既有缺口（对所有 vue/* 规则一致）。
      'eslint-comments/no-restricted-disable': [
        'error',
        'no-restricted-imports',
        'max-lines',
        'no-restricted-syntax',
        'vue/no-restricted-syntax'
      ],
      'vue/multi-word-component-names': 'off'
    }
  },
  // D18 机器门禁：单文件代码上限 400 行（跳过空行与注释，排除自动生成的 oa-api.ts）
  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/types/api/oa-api.ts'],
    rules: {
      'max-lines': [
        'error',
        {
          max: 400,
          skipBlankLines: true,
          skipComments: true
        }
      ]
    }
  },
  // D18 机器门禁：axios 仅允许在 src/core/http/** 内导入
  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/core/http/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'axios',
              message: '严禁直接引入 axios，所有 HTTP 调用必须收口至 src/core/http/'
            }
          ]
        }
      ]
    }
  },
  // D18 机器门禁：@/core/http 仅允许在 src/api/** 与 src/core/** 内导入
  {
    files: ['src/**/*.{ts,vue}'],
    ignores: ['src/api/**', 'src/core/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'axios',
              message: '严禁直接引入 axios，所有 HTTP 调用必须收口至 src/core/http/'
            }
          ],
          patterns: [
            {
              group: ['@/core/http', '@/core/http/**', '**/core/http', '**/core/http/**'],
              message:
                '严禁在页面或组件中直调 @/core/http，所有接口必须在 src/api/ 中定义函数与 TS 类型'
            }
          ]
        }
      ]
    }
  },
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts,mjs}'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly'
      }
    }
  },
  {
    files: ['src/types/api/oa-api.ts'],
    rules: {
      '@typescript-eslint/no-empty-object-type': 'off'
    }
  },
  prettier
)
