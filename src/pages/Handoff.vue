<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { buildPrintPlan } from '../domain/print'
import ResultPanel from '../components/ResultPanel.vue'
import PrintPlanPanel from '../components/PrintPlanPanel.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))

/** 用该次演算的验字门槛，套到最新测点数据上重算——制牌师开机前看到的当前结论。 */
const livePlan = computed(() => {
  if (!run.value) return undefined
  const ids = new Set(run.value.itemInputs.map(input => input.id))
  const items = app.state.items.filter(item => ids.has(item.id))
  return buildPrintPlan(items, { ...run.value.parameters, scenario: run.value.scenario })
})

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function submit() {
  if (!run.value) return
  error.value = workspace.sign(run.value.id, note.value, app.role)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="原单保留签发时的笔画视角与交接说明；当前结论按最新测点和原单验字门槛复核。" />
    <div v-if="run" class="work-grid handoff-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入</small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>签发于 {{ rowTime(signed.at) }}（复测后仍保留原签发）</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.role !== 'reviewer'" /></label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.role !== 'reviewer'" @click="submit">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || app.role === 'reader'" @click="exportHandoff(run, signed, livePlan)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
      </div>
      <div class="result-stack">
        <PrintPlanPanel v-if="signed?.plan" :plan="signed.plan" frozen />
        <section v-else-if="signed" class="panel"><h2>原单开印决定</h2>
          <p class="feedback">该签单迁移自旧版存储，未冻结开印决定；以下当前复核可作为开机依据。</p>
        </section>
        <PrintPlanPanel v-if="livePlan" :plan="livePlan" />
        <ResultPanel :result="run.result" />
      </div>
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>
  </main>
</template>
