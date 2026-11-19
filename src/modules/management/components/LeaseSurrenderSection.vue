<script setup lang="ts">
/**
 * 退租信息登记分区（T-0031，type=6 查看 / type=10 编辑）
 * 对照旧前端：src/views/management/Index.vue:13（「退租信息登记」页签 handleType(6)，
 * 但旧代码无 type==6 模板分支，点击后渲染空白）；type=10 为 fieldsList 永不填充、
 * upfields/onfieldsDelete 未定义的死表格（:191-278）。
 *
 * 任务卡 §6.2.7：复用租户主表查询 management_select1.php 与保存 management_update.php
 * 中的退租字段（退租日期、退租原因、押金应退、水电物业结清扣款、违约扣款、
 * 实际应退金额、退款账户、办理状态）；保存时租户主表其余字段以查询原始行原样回传。
 * 字段英文键名为任务卡定义（旧代码无此字段），已在 docs/checklists/management.md
 * 第三/八/九节登记，待主控与遗留服务核定。
 * 联动（任务卡 §3）：实际应退金额 = 押金应退 - 水电物业结清扣款 - 违约扣款（最低 0）。
 * T-0069 返工：tenantRows 回填与联动 watch 加 hydrating 守卫 + sync flush，
 * 严防切空/换项目时把空值折算为 '0' 脏状态。
 */
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { updateManagementTenantApi, type ManagementTenantInfo } from '@/api/management'
import {
  buildSurrenderUpdatePayload,
  calcSurrenderRefund,
  fillSurrenderFormFromRow
} from '../composables/useManagementPure'
import { createSurrenderInfoForm } from '../types'

const props = defineProps<{
  projectId: string
  /** 路由级只读（isScan=true 时禁止编辑） */
  isScan: boolean
  tenantRows: ManagementTenantInfo[]
  loading: boolean
  /** 编辑态（type=10）；false 为查看态（type=6） */
  editMode: boolean
}>()

const emit = defineEmits<{
  (e: 'saved'): void
  (e: 'request-edit'): void
  (e: 'cancel-edit'): void
}>()

/** 当前租户行（退租字段随租户主表整行存取） */
const tenantRow = computed(() => props.tenantRows[0] ?? null)

/** 只读判定：路由级 isScan 或查看态 */
const readOnly = computed(() => props.isScan || !props.editMode)

const form = reactive(createSurrenderInfoForm())
const saving = ref(false)

/**
 * 程序回填/重置守卫标记（T-0069 返工 P1-2，语义同 useLedgerSection.hydrating：
 * 思路见 docs/legacy-issues.md LI-059「初始化守卫标记」）
 * tenantRows 回填期间为 true，同步赋值窗口内的联动 watch 据此跳过重算，
 * 严防「切空/换项目」时把空值折算为 '0' 脏状态；业务代码严禁写入本标记。
 */
const hydrating = ref(false)

/**
 * 租户行变化时回填退租表单
 * hydrating 守卫（T-0069 返工 P1-2）：回填窗口内联动 watch 不重算，历史行上持久化的
 * 派生值不被反向覆写；无租户行（切空/新项目未载入）时各字段回落初始空串 ''，
 * 严禁折算为 '0'。
 * 回填完成（守卫窗口外）后对「实际应退金额」按公式带出：该字段模板为 disabled 的
 * 自动计算项（placeholder=自动计算），无手工输入路径，故不存在反向覆盖用户输入；
 * 无租户行时直接返回，保持空串。
 */
watch(
  () => props.tenantRows,
  (rows) => {
    hydrating.value = true
    Object.assign(form, fillSurrenderFormFromRow(rows[0]))
    hydrating.value = false
    if (rows.length === 0) return
    Object.assign(form, calcSurrenderRefund(form))
  },
  { immediate: true }
)

/**
 * 实际应退金额联动（任务卡 §3）
 * hydrating 守卫 + { flush: 'sync' }：tenantRows 回填窗口内不触发重算（防 '0' 脏状态），
 * 仅用户实际编辑押金应退/结清扣款/违约扣款后才重算。sync flush 是必须的——默认 pre
 * flush 的联动 watch 要到 Object.assign 之后的微任务才跑，届时守卫标记已被复位。
 */
watch(
  () => [form.DepositRefundable, form.UtilitySettlementDeduction, form.BreachDeduction],
  () => {
    if (hydrating.value) return
    Object.assign(form, calcSurrenderRefund(form))
  },
  { flush: 'sync' }
)

/** 保存退租信息（整行回传 management_update.php，旧 onSubmit 语义） */
async function save() {
  saving.value = true
  try {
    await updateManagementTenantApi(buildSurrenderUpdatePayload(tenantRow.value, form))
    ElMessage.success('修改成功！')
    emit('saved')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="management-section">
    <div class="section-toolbar">
      <template v-if="!isScan">
        <el-button v-if="!editMode" type="primary" @click="emit('request-edit')">编辑</el-button>
        <template v-else>
          <el-button type="success" :loading="saving" @click="save">保存</el-button>
          <el-button @click="emit('cancel-edit')">取消</el-button>
        </template>
      </template>
    </div>

    <el-form label-width="170px" class="surrender-form">
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="退租日期：">
            <el-date-picker
              v-model="form.SurrenderDate"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="请选择退租日期"
              :disabled="readOnly"
              clearable
              class="dialog-date"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="办理状态：">
            <el-input
              v-model="form.SurrenderStatus"
              placeholder="请输入办理状态"
              :disabled="readOnly"
              maxlength="64"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="退款账户：">
            <el-input
              v-model="form.RefundAccount"
              placeholder="请输入退款账户"
              :disabled="readOnly"
              maxlength="128"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="24">
          <el-form-item label="退租原因：">
            <el-input
              v-model="form.SurrenderReason"
              type="textarea"
              :rows="3"
              placeholder="请输入退租原因"
              :disabled="readOnly"
              maxlength="256"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="押金应退：">
            <el-input
              v-model="form.DepositRefundable"
              placeholder="请输入押金应退"
              :disabled="readOnly"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="水电物业结清扣款：">
            <el-input
              v-model="form.UtilitySettlementDeduction"
              placeholder="请输入结清扣款"
              :disabled="readOnly"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
        <el-col :span="8">
          <el-form-item label="违约扣款：">
            <el-input
              v-model="form.BreachDeduction"
              placeholder="请输入违约扣款"
              :disabled="readOnly"
              maxlength="32"
            />
          </el-form-item>
        </el-col>
      </el-row>
      <el-row :gutter="16">
        <el-col :span="8">
          <el-form-item label="实际应退金额：">
            <el-input
              v-model="form.ActualRefundAmount"
              placeholder="自动计算"
              disabled
              maxlength="32"
            />
          </el-form-item>
        </el-col>
      </el-row>
    </el-form>
  </div>
</template>

<style scoped lang="scss">
.section-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.surrender-form {
  padding: 16px 20px;
  background-color: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-card);
}

.dialog-date {
  width: 100%;
}
</style>
