<script setup lang="ts">
/**
 * 寻呼发布视图（任务卡 T-0020，/info/commpublish）
 * 对照旧前端：src/views/info/comm/publish/index.vue:1-96（表单结构）、
 * :106-124（表单与人员查询参数）、:166-168（发送可用性）、
 * :251-267（发送）、:268-273（重置确认）、:286-310（全选）
 * LI-088 落实：
 * - 移除拼写错误的 stffIds 与演示死数据 items（旧 :112,129-142），统一使用 staffIds
 * - 全选/取消全选由 CommReceiverSelector 的显式方法维护（不对无 setter 的 computed 赋值）
 * - 发送使用 try/finally，确保接口报错后 sending 状态正常释放（旧代码异常时按钮卡死）
 * 说明：寻呼类型字典仍按旧契约走 /custom/dict；人员列表由 CommReceiverSelector
 * 在面板展开时按需拉取（旧 :200-211 进页面即全量拉取 20 万条人员，查询参数契约不变）
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import OaAttachmentUpload from '@/components/attachment/OaAttachmentUpload.vue'
import { getCustomDictValByKeyCodeApi } from '@/api/sys/dict'
import { sendMsgApi } from '@/api/info'
import { buildSendMsgPayload, canSendMsg } from '../composables/infoCommPure'
import { toDictOptions } from '../composables/infoPure'
import { createInitialMsgPublishForm, type InfoDictOption } from '../types'
import CommReceiverSelector from '../components/CommReceiverSelector.vue'
import OaRichText from '../components/OaRichText.vue'

const router = useRouter()

/** 寻呼类型字典（旧 :208-210 getDictValByKeyCode('msgType')，走 /custom/dict） */
const msgTypeList = ref<InfoDictOption[]>([])

const sending = ref(false)

/** 寻呼发布表单（初始值与重置均走工厂函数，保证数组为全新引用，T-0062） */
const msgParam = reactive(createInitialMsgPublishForm())

/** 发送按钮可用性（旧 :166-168 的 ok computed） */
const ok = computed(() => canSendMsg(msgParam))

/** 拉取寻呼类型字典（旧 :208-210，失败时保持空列表） */
async function loadMsgTypeDict() {
  try {
    const res = await getCustomDictValByKeyCodeApi('msgType')
    msgTypeList.value = toDictOptions(res)
  } catch {
    msgTypeList.value = []
  }
}

onMounted(() => {
  void loadMsgTypeDict()
})

/** 发送（旧 :251-267） */
async function doSendMsg() {
  if (!ok.value || sending.value) return
  sending.value = true
  try {
    await sendMsgApi(buildSendMsgPayload(msgParam))
    ElMessage.success('发送成功！')
    router.push({ path: '/info/commmanage' })
  } catch {
    ElMessage.error('发送失败！')
  } finally {
    // LI-088：无论成功失败都释放发送态，避免按钮卡死
    sending.value = false
  }
}

/** 重置（旧 :268-273：二次确认后经工厂函数全量重置表单） */
async function doResetMsg() {
  try {
    await ElMessageBox.confirm('当前操作会导致您填写的数据全部丢失，确认重置？', '提示', {
      type: 'warning'
    })
  } catch {
    return
  }
  // T-0062：工厂函数返回全新数组，杜绝与默认常量共享同一可变引用
  Object.assign(msgParam, createInitialMsgPublishForm())
}
</script>

<template>
  <div class="comm-publish-view">
    <div class="form-card">
      <el-form label-width="110px" class="publish-form">
        <el-form-item label="寻呼主题：" required>
          <el-input v-model="msgParam.msgTitle" placeholder="请输入主题..." maxlength="50" />
        </el-form-item>

        <el-form-item label="寻呼类型：" required>
          <el-select
            v-model="msgParam.type"
            placeholder="请选择寻呼类型"
            no-data-text="暂无寻呼类型字典数据"
            class="type-select"
          >
            <el-option v-if="msgTypeList.length > 0" label="请选择寻呼类型" value="" />
            <el-option
              v-for="(item, index) in msgTypeList"
              :key="index"
              :label="item.valueName"
              :value="item.keyValue"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="接收用户：">
          <CommReceiverSelector v-model="msgParam.receives" />
        </el-form-item>

        <el-form-item label="寻呼附件：">
          <OaAttachmentUpload v-model="msgParam.attachs" title="寻呼附件" />
        </el-form-item>

        <el-form-item label="寻呼内容：">
          <OaRichText v-model="msgParam.msgDetail" :height="460" />
        </el-form-item>

        <el-form-item label=" ">
          <el-button
            type="primary"
            :loading="sending"
            :disabled="!ok || sending"
            @click="doSendMsg"
          >
            发送
          </el-button>
          <el-button @click="doResetMsg">重置</el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<style scoped lang="scss">
.form-card {
  padding: 22px 26px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
  box-shadow: var(--shadow-base);
}

.publish-form {
  max-width: 960px;

  :deep(.el-form-item__content) {
    position: relative;
  }
}

.type-select {
  width: 100%;
}
</style>
