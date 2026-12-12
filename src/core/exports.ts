import type { Handoff, PrintPlan, Snapshot } from './types'
import { meta } from './workspace'

export function exportHandoff(run: Snapshot, handoff?: Handoff, livePlan?: PrintPlan) {
  const text = JSON.stringify({
    workspace: meta.title,
    run: {
      id: run.id,
      at: run.at,
      scenario: run.scenario,
      parameters: run.parameters,
      // 原单可查到签发时每面牌的输入、笔画视角与达标结论
      itemInputs: run.itemInputs,
      result: run.result,
    },
    handoff: handoff ?? null,
    // 导出时刻按原单门槛对最新测点的复核结论
    currentReview: livePlan ?? null,
  }, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
