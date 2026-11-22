<script setup lang="ts">
/**
 * 修改密码页面视图
 * 对照旧前端：src/views/system/user/ChangePwd.vue:1-188
 * 落实 LI-066：
 * 提交时完整校验必填、超50字符拦截、禁止000000、禁止同旧密码、满足复杂度正则、两次输入一致
 */
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Lock, InfoFilled } from '@element-plus/icons-vue'
import { modPasswdApi } from '@/api'
import { useAuthStore } from '@/stores/auth'
import type { ChangePwdForm } from '../types'
import {
  validatePasswordChange,
  buildModPasswdPayload,
  PASSWORD_COMPLEXITY_REGEX
} from '../utils/personalPure'

const router = useRouter()
const authStore = useAuthStore()
const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive<ChangePwdForm>({
  oldPwd: '',
  newPwd: '',
  onceNewPwd: ''
})

const rules: FormRules = {
  oldPwd: [{ required: true, message: '原密码必填', trigger: 'blur' }],
  newPwd: [
    { required: true, message: '新密码必填', trigger: 'blur' },
    { max: 50, message: '密码过长(不超过50个字符)', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value === '000000') {
          callback(new Error('新密码不能为初始密码！'))
        } else if (form.oldPwd && value === form.oldPwd) {
          callback(new Error('新密码不能与旧密码相同！'))
        } else if (value && !PASSWORD_COMPLEXITY_REGEX.test(value)) {
          callback(
            new Error('新密码要求长度不少于8个字符，至少包含大小写字母、数字和特殊字符中的两项')
          )
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ],
  onceNewPwd: [
    { required: true, message: '确认密码必填', trigger: 'blur' },
    { max: 50, message: '密码过长(不超过50个字符)', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (form.newPwd && value !== form.newPwd) {
          callback(new Error('两次密码输入不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

async function handleSubmit() {
  const checkResult = validatePasswordChange(form)
  if (!checkResult.valid) {
    ElMessage.warning(checkResult.message)
    return
  }

  if (formRef.value) {
    await formRef.value.validate()
  }

  submitting.value = true
  try {
    const payload = buildModPasswdPayload(form)
    await modPasswdApi(payload)
    ElMessage.success('密码修改成功。')
    await authStore.logout(true)
    await router.push('/auth/login')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="change-pwd-container">
    <el-card class="change-pwd-card" shadow="never">
      <template #header>
        <div class="card-header">
          <div class="header-badge" aria-hidden="true">
            <el-icon><Lock /></el-icon>
          </div>
          <h2 class="title">修改密码</h2>
          <p class="subtitle">为提高账号安全性，建议您定期修改密码（系统初始密码：000000）</p>
        </div>
      </template>

      <div class="security-notice">
        <div class="notice-head">
          <el-icon class="notice-icon"><InfoFilled /></el-icon>
          <span>密码安全要求</span>
        </div>
        <ul class="notice-list">
          <li>长度不少于 8 位且不超过 50 位，至少包含大小写字母、数字、特殊字符中的两项</li>
          <li>新密码不得与当前原密码或初始密码（000000）相同，修改成功后将自动退出重新登录</li>
        </ul>
      </div>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="pwd-form"
        @keyup.enter="handleSubmit"
      >
        <el-form-item label="原密码" prop="oldPwd">
          <el-input
            v-model="form.oldPwd"
            type="password"
            show-password
            :prefix-icon="Lock"
            placeholder="请输入原密码"
            autocomplete="current-password"
          />
        </el-form-item>

        <el-form-item label="新密码" prop="newPwd">
          <el-input
            v-model="form.newPwd"
            type="password"
            show-password
            :prefix-icon="Lock"
            placeholder="请输入新密码"
            autocomplete="new-password"
          />
        </el-form-item>

        <el-form-item label="确认密码" prop="onceNewPwd">
          <el-input
            v-model="form.onceNewPwd"
            type="password"
            show-password
            :prefix-icon="Lock"
            placeholder="请再次输入新密码"
            autocomplete="new-password"
          />
        </el-form-item>

        <el-form-item class="action-item">
          <el-button type="primary" class="submit-btn" :loading="submitting" @click="handleSubmit">
            确认修改
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
.change-pwd-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: calc(100vh - 140px);
  padding: 20px 16px;
}

.change-pwd-card {
  width: 100%;
  max-width: 500px;
  border-radius: var(--radius-card);
  border: 1px solid var(--line);
  background: var(--card);
  box-shadow: var(--shadow-2);
}

.card-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;

  .header-badge {
    width: 44px;
    height: 44px;
    margin-bottom: 12px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--blue-pale);
    color: var(--blue);
    font-size: 20px;
  }

  .title {
    margin: 0 0 6px;
    font-size: 20px;
    font-weight: 600;
    color: var(--text);
  }

  .subtitle {
    margin: 0;
    font-size: var(--font-size-caption);
    line-height: 1.5;
    color: var(--muted);
  }
}

.security-notice {
  margin: 0 8px 18px;
  padding: 12px 14px;
  border-radius: var(--radius-tile);
  background: var(--blue-pale);
  border: 1px solid var(--blue-light-8);

  .notice-head {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 6px;
    color: var(--blue);
    font-size: var(--font-size-caption);
    font-weight: 600;
  }

  .notice-icon {
    font-size: 15px;
  }

  .notice-list {
    margin: 0;
    padding-left: 18px;
    color: var(--text-2);
    font-size: var(--font-size-mini);
    line-height: 1.65;
  }
}

.pwd-form {
  padding: 4px 8px 8px;

  .action-item {
    margin-top: 22px;
    margin-bottom: 4px;
  }

  .submit-btn {
    width: 100%;
    height: 40px;
    font-size: var(--font-size-base-fixed);
  }
}
</style>
