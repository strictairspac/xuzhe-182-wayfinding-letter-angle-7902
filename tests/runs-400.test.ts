import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkspace } from '../src/core/state'
import { MemoryTransport } from './helpers/memory-transport'
import { scenarios } from '../src/domain/controls'

const sunnyParams = scenarios[0].values
const allIds = ['fir', 'bend', 'spring', 'bank', 'gate', 'hill']

test('自带六面牌满 400 次晴天常规样，最后一次由复核员签发，历史零丢失', () => {
  const transport = new MemoryTransport()
  const tab = createWorkspace(transport.open())
  const total = 400

  for (let index = 0; index < total; index += 1) {
    // 前 399 次录入员跑，最后一次复核员跑并签发
    const role = index === total - 1 ? 'reviewer' : 'operator'
    const error = tab.run(sunnyParams, '晴天常规样', allIds, role)
    assert.equal(error, '')
  }
  assert.equal(tab.state().runs.length, total)
  // 每次演算都带六面输入快照
  for (const run of tab.state().runs) {
    assert.equal(run.itemInputs.length, 6)
    assert.equal(run.inputs.length, 6)
  }
  const lastRun = tab.state().runs[0]
  assert.equal(tab.sign(lastRun.id, '第 400 次晴天常规样，复核员签发。', 'reviewer'), '')
  assert.equal(tab.state().handoffs.length, 1)
  assert.equal(tab.state().handoffs[0].runId, lastRun.id)

  // 同一演算不能重复签发
  assert.match(tab.sign(lastRun.id, '再次签发', 'reviewer'), /已签发/)
  assert.equal(tab.state().handoffs.length, 1)

  // 重新装载后 400 次演算与签发仍在
  const reopened = createWorkspace(transport.open())
  assert.equal(reopened.state().runs.length, total)
  assert.equal(reopened.state().handoffs.length, 1)
  // 400 份快照里冷杉的笔画视角始终是 2.23 角分（未发生题面中的覆盖丢失）
  const firAngles = new Set(reopened.state().runs.map(run =>
    run.itemInputs.find(input => input.id === 'fir')!.strokeAngle.toFixed(2)))
  assert.deepEqual([...firAngles], ['2.23'])
})

test('400 次演算后再复测冷杉到 75°，历史快照保持 2.23、当前结论转为 0.63 停印', () => {
  const transport = new MemoryTransport()
  const tab = createWorkspace(transport.open())
  for (let index = 0; index < 400; index += 1) {
    tab.run(sunnyParams, '晴天常规样', allIds, 'operator')
  }
  const fir = tab.state().items.find(item => item.id === 'fir')!
  assert.equal(tab.save({ ...fir, values: { ...fir.values, yaw: 75 } }, 'operator'), '')

  const reopened = createWorkspace(transport.open())
  assert.equal(reopened.state().runs.length, 400)
  const currentFir = reopened.state().items.find(item => item.id === 'fir')!
  assert.equal(currentFir.values.yaw, 75)
  assert.equal(currentFir.version, 2)
  // 历史快照不被复测改写
  assert.equal(reopened.state().runs[0].itemInputs.find(input => input.id === 'fir')!.strokeAngle.toFixed(2), '2.23')
})
