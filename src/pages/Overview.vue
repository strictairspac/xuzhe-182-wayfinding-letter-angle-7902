<script setup lang="ts">
import { computed } from 'vue'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { buildPrintPlan } from '../domain/print'
import { scenarios } from '../domain/controls'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'

const app = useWorkspace()
const current = computed(() => app.state.runs[0]?.result ?? evaluate(app.state.items, scenarios[0].values))
const livePlan = computed(() => buildPrintPlan(app.state.items, scenarios[0].values))
const printableFaces = computed(() => livePlan.value.faces.filter(face => face.eligible))
const stoppedFaces = computed(() => livePlan.value.faces.filter(face => !face.eligible))
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <div class="overview-grid">
      <section class="panel" data-testid="overview-print">
        <h2>本轮可开印面牌（晴天常规样门槛）</h2>
        <p>{{ livePlan.summary }}</p>
        <p>
          <StatusPill tone="good">可印 {{ printableFaces.length }} 面：{{ printableFaces.map(face => face.name).join('、') || '无' }}</StatusPill>
        </p>
        <p v-if="stoppedFaces.length">
          <StatusPill tone="warn">停印 {{ stoppedFaces.length }} 面：{{ stoppedFaces.map(face => face.name).join('、') }}</StatusPill>
        </p>
        <RouterLink class="app-link" to="/handoff">前往{{ meta.modules[3] }}查看底版安排与原单</RouterLink>
      </section>
      <section class="panel"><h2>工作区进度</h2><p>{{ app.state.items.length }} 条{{ meta.unit }} · {{ app.state.runs.length }} 份演算 · {{ app.state.handoffs.length }} 份已签发交接凭证</p>
        <RouterLink class="app-link" to="/handoff">查看{{ meta.modules[3] }}</RouterLink>
      </section>
    </div>
  </main>
</template>
