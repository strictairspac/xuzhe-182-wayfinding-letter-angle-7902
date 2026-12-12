import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkspace } from '../src/core/state'
import { MemoryTransport } from './helpers/memory-transport'
import { scenarios } from '../src/domain/controls'
import type { Item } from '../src/core/types'

const sunnyParams = scenarios[0].values
const allIds = ['fir', 'bend', 'spring', 'bank', 'gate', 'hill']
const budgetMs = 500

function waitFor(condition: () => boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + budgetMs
    const timer = setInterval(() => {
      if (condition()) {
        clearInterval(timer)
        resolve()
      } else if (Date.now() > deadline) {
        clearInterval(timer)
        reject(new Error(`状态在 ${budgetMs}ms 内未同步`))
      }
    }, 1)
  })
}

test('从录入员点保存到已打开交样页反映本次开印决定，传播时延始终 < 500ms', async () => {
  const transport = new MemoryTransport()
  const entryTab = createWorkspace(transport.open())
  const handoffTab = createWorkspace(transport.open())

  // 交样页已打开：复核员先跑样并签发，交样页持有该单
  handoffTab.run(sunnyParams, '晴天常规样', allIds, 'reviewer')
  const runId = handoffTab.state().runs[0].id
  handoffTab.sign(runId, '初始签发。', 'reviewer')

  const samples: number[] = []
  // 连续 50 次复测保存（模拟多轮作业），每次测量“保存 → 交样页开印决定更新”的时间
  for (let round = 0; round < 50; round += 1) {
    const yaw = round % 2 === 0 ? 75 : 23
    const fir = entryTab.state().items.find(item => item.id === 'fir')!
    const edited: Item = { ...fir, values: { ...fir.values, yaw } }
    const start = performance.now()
    const error = entryTab.save(edited, 'operator')
    assert.equal(error, '')
    await waitFor(() => handoffTab.state().items.find(item => item.id === 'fir')!.values.yaw === yaw)
    const elapsed = performance.now() - start
    samples.push(elapsed)
    // 交样页的实时开印决定与最新测点一致
    const firFace = handoffTab.state().items.find(item => item.id === 'fir')!
    assert.equal(firFace.values.yaw, yaw)
  }

  const max = Math.max(...samples)
  const p95 = samples.sort((a, b) => a - b)[Math.floor(samples.length * 0.95) - 1]
  assert.ok(max < budgetMs, `最大传播时延 ${max.toFixed(2)}ms 超过 ${budgetMs}ms`)
  assert.ok(p95 < budgetMs, `p95 传播时延 ${p95.toFixed(2)}ms 超过 ${budgetMs}ms`)
  // 留足浏览器 storage 事件与 Vue 刷新余量：内存总线应在个位数毫秒完成
  assert.ok(max < 50, `内存总线传播异常偏慢：${max.toFixed(2)}ms`)

  // 全过程签发没有丢
  assert.equal(handoffTab.state().handoffs.length, 1)
  assert.equal(handoffTab.state().runs.length, 1)
})

test('签发动作本身到另一标签页可见也在 500ms 内', async () => {
  const transport = new MemoryTransport()
  const reviewer = createWorkspace(transport.open())
  const operator = createWorkspace(transport.open())
  reviewer.run(sunnyParams, '晴天常规样', allIds, 'reviewer')
  const runId = reviewer.state().runs[0].id

  const start = performance.now()
  reviewer.sign(runId, '跨标签页签发。', 'reviewer')
  await waitFor(() => operator.state().handoffs.length === 1)
  const elapsed = performance.now() - start
  assert.ok(elapsed < budgetMs)
  assert.equal(operator.state().handoffs[0].runId, runId)
})
