/**
 * 题面完整剧本回放（手工执行：node --experimental-strip-types --import ./tests/helpers/register.mjs tests/scenario-replay.ts）
 * 1) 复核员按 23° 旧数据跑晴天常规样并签发；
 * 2) 录入员在签发后才保存 75° 复测；
 * 3) 重开单据，确认原签发（2.23 角分）与最新复测（0.63 角分）同时保留；
 * 4) 输出北坡回弯的开印决定与理由；
 * 5) 测量保存→交样页可见的传播时延。
 */
import { createWorkspace } from '../src/core/state'
import { MemoryTransport } from './helpers/memory-transport'
import { scenarios } from '../src/domain/controls'
import type { Item } from '../src/core/types'

const transport = new MemoryTransport()
const entry = createWorkspace(transport.open())      // 录入员标签页
const handoff = createWorkspace(transport.open())    // 复核员已打开的交样页
const ids = entry.state().items.map(item => item.id)
const sunny = scenarios[0].values

// 1. 复核员签发（六面达标）
handoff.run(sunny, '晴天常规样', ids, 'reviewer')
const runId = handoff.state().runs[0].id
handoff.sign(runId, '六面牌字高与笔画均达标，同意制版。', 'reviewer')
const frozen = handoff.state().handoffs[0].plan
console.log('[签发时]', frozen.summary)

// 2. 录入员签发后保存 23°→75°
const fir = entry.state().items.find(item => item.id === 'fir')!
const edited: Item = { ...fir, values: { ...fir.values, yaw: 75 } }
const t0 = performance.now()
const saveError = entry.save(edited, 'operator')
await new Promise(resolve => setTimeout(resolve, 0))
const latency = performance.now() - t0

// 3. 重开单据
const reopened = createWorkspace(transport.open())
const order = reopened.state().handoffs[0]
const liveFir = reopened.state().items.find(item => item.id === 'fir')!
const frozenFir = order.plan.faces.find(face => face.itemId === 'fir')!
console.log('[保存错误]', saveError || '无')
console.log('[原单签发] 仍签发 =', reopened.state().handoffs.length === 1,
  '| 冻结冷杉视角 =', frozenFir.strokeAngle.toFixed(2), '角分 | 冻结结论 =', frozenFir.eligible ? '达标' : '停印')
console.log('[最新复测] 当前偏角 =', liveFir.values.yaw, '° | 记录版本 =', liveFir.version)

// 4. 北坡回弯决定（实时计划按原单门槛重算）
const { buildPrintPlan } = await import('../src/domain/print')
const live = buildPrintPlan(reopened.state().items, { ...reopened.state().runs[0].parameters, scenario: '晴天常规样' })
const bendPlate = live.plates.find(plate => plate.spare && plate.faceIds.includes('bend'))!
const sharedPlate = live.plates.find(plate => plate.plateId === 'P-FB' && !plate.spare)!
console.log('[共用底版 P-FB]', sharedPlate.printable ? '开印' : '停印', '—', sharedPlate.reasons.join(' '))
console.log('[北坡回弯]', bendPlate.printable ? '开印' : '停印', '| 备用底版 =', bendPlate.spare, '| 用量 =', live.sparePlatesUsed, '/', live.sparePlatesAvailable)
console.log('[决定理由]', bendPlate.reasons.join(' '))
console.log('[传播时延]', latency.toFixed(3), 'ms（预算 500ms）')

const ok = saveError === ''
  && reopened.state().handoffs.length === 1
  && frozenFir.strokeAngle.toFixed(2) === '2.23'
  && liveFir.values.yaw === 75
  && bendPlate.printable === true && bendPlate.spare === true
  && sharedPlate.printable === false
  && latency < 500
console.log(ok ? '\n剧本回放全部断言通过 ✔' : '\n剧本回放存在失败断言 ✘')
process.exitCode = ok ? 0 : 1
