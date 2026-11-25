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
        },
        // D26 平台解耦模板门禁（T-0087）：追加至既有 vue/no-restricted-syntax 数组，严禁覆盖 FlowFieldGrid 规则
        {
          selector:
            "VElement[name='a'] > VStartTag > VAttribute[directive=false][key.name='download']",
          message:
            '严禁在模板中使用原生 <a download>（移动端 WebView 静默失效），请改调 @/core/platform 的 saveBlob / openProtectedFilePreview'
        },
        {
          selector:
            "VElement[name='a'] > VStartTag > VAttribute[directive=true] > VDirectiveKey[name.name='bind'][argument.name='download']",
          message:
            '严禁在模板中使用动态 <a :download>，请改调 @/core/platform 的 saveBlob / openProtectedFilePreview'
        },
        {
          selector:
            "VExpressionContainer MemberExpression[object.name='window'][property.name=/^(open|close|print|localStorage|sessionStorage|indexedDB|location|history)$/]",
          message: '严禁在模板表达式中直调 window 宿主 API，请统一收口至 @/core/platform'
        },
        {
          selector:
            'VExpressionContainer Identifier[name=/^(localStorage|sessionStorage|indexedDB)$/]:not(MemberExpression[computed=false] > Identifier.property)',
          message: '严禁在模板表达式中直调浏览器存储全局对象，请使用 swStorage / sessionTempStorage'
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
      // T-0053 / T-0087：将 FlowFieldGrid 与平台解耦门禁规则纳入禁用清单，
      // 防止通过 eslint-disable 注释绕过。残留边界：.vue 模板内的 HTML 注释由
      // vue/comment-directive 处理，本插件读不到，属工具链既有缺口（对所有 vue/* 规则一致）。
      'eslint-comments/no-restricted-disable': [
        'error',
        'no-restricted-imports',
        'max-lines',
        'no-restricted-syntax',
        'vue/no-restricted-syntax',
        'no-restricted-globals',
        'no-restricted-properties'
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
  // D26 平台解耦门禁（T-0087）：禁止非 src/core/** 业务与接口代码直调浏览器宿主全局 API
  {
    files: ['src/**/*.{ts,tsx,js,jsx,vue}'],
    ignores: ['src/core/**', 'src/types/api/oa-api.ts'],
    languageOptions: {
      globals: {
        window: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        sessionStorage: 'readonly',
        indexedDB: 'readonly',
        location: 'readonly',
        history: 'readonly',
        open: 'readonly',
        close: 'readonly',
        print: 'readonly',
        URL: 'readonly'
      }
    },
    rules: {
      'no-restricted-globals': [
        'error',
        {
          name: 'localStorage',
          message: '严禁裸调 localStorage，请使用 @/core/platform 的 swStorage'
        },
        {
          name: 'sessionStorage',
          message: '严禁裸调 sessionStorage，请使用 @/core/platform 的 sessionTempStorage'
        },
        { name: 'indexedDB', message: '严禁在业务层直调 indexedDB，须收口至 src/core/platform/' },
        { name: 'location', message: '严禁裸调 location，请使用 vue-router 或 @/core/platform' },
        { name: 'history', message: '严禁裸调 history，请使用 vue-router 或 navigateBack()' },
        {
          name: 'open',
          message:
            '严禁裸调全局 open()，请使用 openProtectedFilePreview / openAppRoute / openExternalUrl'
        },
        { name: 'close', message: '严禁裸调全局 close()' },
        {
          name: 'print',
          message: '严禁裸调全局 print()，请使用 @/core/platform 的 printWithFallback'
        }
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'window',
          property: 'localStorage',
          message: '严禁直调 window.localStorage，请使用 swStorage'
        },
        {
          object: 'window',
          property: 'sessionStorage',
          message: '严禁直调 window.sessionStorage，请使用 sessionTempStorage'
        },
        { object: 'window', property: 'indexedDB', message: '严禁直调 window.indexedDB' },
        {
          object: 'window',
          property: 'open',
          message:
            '严禁直调 window.open，请使用 openProtectedFilePreview / openAppRoute / openExternalUrl'
        },
        { object: 'window', property: 'close', message: '严禁直调 window.close' },
        {
          object: 'window',
          property: 'print',
          message: '严禁直调 window.print，请使用 printWithFallback'
        },
        {
          object: 'window',
          property: 'location',
          message: '严禁直调 window.location，请使用 @/core/platform'
        },
        {
          object: 'window',
          property: 'history',
          message: '严禁直调 window.history，请使用 navigateBack()'
        },
        {
          object: 'globalThis',
          property: 'open',
          message: '严禁通过 globalThis.open 绕过平台门禁'
        },
        {
          object: 'globalThis',
          property: 'localStorage',
          message: '严禁通过 globalThis.localStorage 绕过平台门禁'
        },
        {
          object: 'globalThis',
          property: 'sessionStorage',
          message: '严禁通过 globalThis.sessionStorage 绕过平台门禁'
        },
        {
          object: 'globalThis',
          property: 'location',
          message: '严禁通过 globalThis.location 绕过平台门禁'
        },
        { object: 'document', property: 'cookie', message: '严禁读写 document.cookie' },
        {
          object: 'document',
          property: 'title',
          message: '严禁直写 document.title，请调用 setPageTitle(title)'
        },
        {
          object: 'URL',
          property: 'createObjectURL',
          message: '严禁裸调 URL.createObjectURL，请使用 saveBlob 或 useProtectedFileObjectUrl'
        },
        {
          object: 'URL',
          property: 'revokeObjectURL',
          message: '严禁手管 URL.revokeObjectURL，统一由 src/core/platform 托管'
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
