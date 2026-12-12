<script setup lang="ts">
import type { PrintPlan } from '../core/types'
import { rowTime } from '../core/workspace'

defineProps<{ plan: PrintPlan; frozen?: boolean }>()
</script>

<template>
  <section class="panel print-plan" :data-testid="frozen ? 'frozen-plan' : 'live-plan'">
    <div class="actions">
      <h2>{{ frozen ? '原单开印决定（签发时冻结）' : '当前测点开印复核（最新复测）' }}</h2>
      <StatusPill tone="neutral">{{ rowTime(plan.at) }}</StatusPill>
    </div>
    <p class="plan-summary">{{ plan.summary }}</p>
    <p class="plan-threshold">
      验字门槛：字高 ≥ {{ plan.thresholds.heightArc }} 角分 · 最细竖笔 ≥ {{ plan.thresholds.strokeArc }} 角分
      <small v-if="plan.thresholds.lead">（提前 {{ plan.thresholds.lead }} m 读牌）</small>
    </p>
    <div class="table-scroll">
      <table aria-label="每面牌达标结论">
        <thead><tr><th scope="col">面牌</th><th scope="col">底版</th><th scope="col">字高视角</th><th scope="col">竖笔视角</th><th scope="col">结论</th><th scope="col">依据</th></tr></thead>
        <tbody>
          <tr v-for="face in plan.faces" :key="face.itemId">
            <th scope="row">{{ face.name }}</th>
            <td>{{ face.plateId }}</td>
            <td>{{ face.heightAngle.toFixed(2) }} 角分</td>
            <td>{{ face.strokeAngle.toFixed(2) }} 角分</td>
            <td><StatusPill :tone="face.eligible ? 'good' : 'warn'">{{ face.eligible ? '达标可印' : '停印整改' }}</StatusPill></td>
            <td class="plan-reason">{{ face.reasons.length ? face.reasons.join(' ') : '字高与笔画均达到门槛。' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <h3>底版安排</h3>
    <ul class="plate-list">
      <li v-for="plate in plan.plates" :key="plate.plateId + plate.spare" :class="{ 'plate-stopped': !plate.printable }">
        <StatusPill :tone="plate.printable ? 'good' : 'warn'">{{ plate.printable ? (plate.spare ? '备用底版开印' : '开印') : '停印' }}</StatusPill>
        <strong>{{ plate.plateId }}</strong>
        <span>{{ plate.faceNames.join('、') }}{{ plate.shared ? '（共用底版）' : '' }}</span>
        <small>{{ plate.reasons.join(' ') }}</small>
      </li>
    </ul>
    <p class="plan-spare">备用底版：已用 {{ plan.sparePlatesUsed }} / {{ plan.sparePlatesAvailable }} 张。</p>
  </section>
</template>
