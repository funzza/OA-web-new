<template>
  <div class="private-car-fee-standard">
    <p class="fee-standard-title">
      【油车报销标准】<br />报销金额 = （当日油价 × 0.1 + 职级补贴合计）× 往返公里数
    </p>
    <p class="fee-standard-note">
      其中：<br />
      * 油耗按 10L/百公里（即 0.1L/公里）折算。<br />
      * 职级补贴合计 = 保养补贴 + 车损补贴，具体标准如下：
    </p>
    <table class="fee-table">
      <thead>
        <tr>
          <th>职级</th>
          <th>保养补贴（元/公里）</th>
          <th>车损补贴（元/公里）</th>
          <th>合计（元/公里）</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>副总及以上</td>
          <td>0.15</td>
          <td>0.15</td>
          <td>0.30</td>
        </tr>
        <tr>
          <td>中层管理</td>
          <td>0.10</td>
          <td>0.10</td>
          <td>0.20</td>
        </tr>
        <tr>
          <td>基层员工</td>
          <td>0.08</td>
          <td>0.08</td>
          <td>0.16</td>
        </tr>
      </tbody>
    </table>
    <p class="fee-standard-note">* 当日油价以用车当日中国石化挂牌实际使用汽油标号价格为准。</p>
    <p class="fee-standard-title mt-3">【新能源车（纯电/混动）报销标准】<br />0.5元 × 往返公里数</p>
    <hr class="fee-divider" />
    <p class="fee-standard-note">* 注：该标准为综合包干价，已包含保养补贴、车损补贴。</p>
  </div>
</template>

<script setup lang="ts">
/**
 * 私车公用费用审批 · 报销标准说明表（T-0052 分片 C）
 * 对照旧前端：src/views/flow/form/fin_reimbursement/PrivateCarUse.vue:211-261
 * 纯静态展示，无接口与状态；颜色一律使用设计令牌（D18）。
 */
defineOptions({ name: 'PrivateCarFeeStandardTable' })
</script>

<style scoped lang="scss">
.private-car-fee-standard {
  font-size: var(--font-size-small);
  color: var(--text);
  line-height: 1.8;

  .fee-standard-title {
    margin: 0 0 4px;
    font-weight: bold;
  }

  .fee-standard-note {
    margin: 0;
    color: var(--muted);
  }

  .fee-table {
    width: 100%;
    margin: 8px 0 4px;
    border-collapse: collapse;

    th,
    td {
      padding: 4px 8px;
      border: 1px solid var(--line);
      text-align: center;
    }

    th {
      background-color: var(--bg);
      font-weight: bold;
    }

    td:first-child {
      text-align: left;
    }
  }

  .fee-divider {
    margin: 8px 0;
    border: none;
    border-top: 1px solid var(--line);
  }

  .mt-3 {
    margin-top: 12px;
  }
}
</style>
