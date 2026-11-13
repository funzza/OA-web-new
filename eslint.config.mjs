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
      'eslint-comments/no-restricted-disable': ['error', 'no-restricted-imports', 'max-lines'],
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
