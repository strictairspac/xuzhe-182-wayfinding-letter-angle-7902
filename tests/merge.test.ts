import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeStates } from '../src/core/merge'
import { freshState } from '../src/core/fresh-state'
import { seedRecords } from '../src/domain/records'
import type { Handoff, Item, Snapshot, State } from '../src/core/types'

function stateWith(items: Item[], runs: Snapshot[] = [], handoffs: Handoff[] = [], deletions: State['deletions'] = []): State {
  return { version: 2, items, runs, handoffs, deletions }
}

const base = (): State => stateWith(structuredClone(seedRecords))

test('append-only：两边各自新增的演算与签发按并集保留，互不丢失', () => {
  const runA: Snapshot = { id: 'run-a', at: '2026-12-12T01:00:00.000Z', scenario: 'A', parameters: {}, inputs: [], itemInputs: [], result: undefined as never }
  const runB: Snapshot = { id: 'run-b', at: '2026-12-12T01:01:00.000Z', scenario: 'B', parameters: {}, inputs: [], itemInputs: [], result: undefined as never }
  const local = stateWith(base().items, [runA])
  const remote = stateWith(base().items, [runB])
  const merged = mergeStates(local, remote)
  assert.deepEqual(merged.runs.map(run => run.id).sort(), ['run-a', 'run-b'])
})

test('同一记录并发编辑：版本号高者胜，版本相同按 updatedAt 决胜', () => {
  const localItems = structuredClone(seedRecords)
  const remoteItems = structuredClone(seedRecords)
  const localFir = localItems.find(item => item.id === 'fir')!
  const remoteFir = remoteItems.find(item => item.id === 'fir')!
  localItems.splice(localItems.indexOf(localFir), 1, { ...localFir, values: { ...localFir.values, yaw: 30 }, version: 2, updatedAt: '2026-12-12T02:00:00.000Z' })
  remoteItems.splice(remoteItems.indexOf(remoteFir), 1, { ...remoteFir, values: { ...remoteFir.values, yaw: 75 }, version: 3, updatedAt: '2026-12-12T02:05:00.000Z' })
  const merged = mergeStates(stateWith(localItems), stateWith(remoteItems))
  const fir = merged.items.find(item => item.id === 'fir')!
  assert.equal(fir.values.yaw, 75)
  assert.equal(fir.version, 3)
})

test('同版本并发：updatedAt 较新的一方胜，且不会产生重复记录', () => {
  const localItems = structuredClone(seedRecords)
  const remoteItems = structuredClone(seedRecords)
  const localFir = localItems.find(item => item.id === 'fir')!
  const remoteFir = remoteItems.find(item => item.id === 'fir')!
  localItems.splice(localItems.indexOf(localFir), 1, { ...localFir, note: '旧备注', version: 2, updatedAt: '2026-12-12T02:00:00.000Z' })
  remoteItems.splice(remoteItems.indexOf(remoteFir), 1, { ...remoteFir, note: '新备注', version: 2, updatedAt: '2026-12-12T02:09:00.000Z' })
  const merged = mergeStates(stateWith(localItems), stateWith(remoteItems))
  assert.equal(merged.items.filter(item => item.id === 'fir').length, 1)
  assert.equal(merged.items.find(item => item.id === 'fir')!.note, '新备注')
})

test('墓碑：对方删除后旧版本不复活；本地有更新版本则保留更新', () => {
  const localItems = structuredClone(seedRecords)
  localItems[0] = { ...localItems[0], version: 3, note: '删除后又被复测更新' }
  const remoteItems = seedRecords.slice(1).map(item => structuredClone(item))
  const remote = stateWith(remoteItems, [], [], [{ id: 'fir', at: '2026-12-12T03:00:00.000Z', version: 2 }])
  const merged = mergeStates(stateWith(localItems), remote)
  assert.equal(merged.items.some(item => item.id === 'fir'), true)

  const local2 = stateWith(structuredClone(seedRecords))
  const merged2 = mergeStates(local2, remote)
  assert.equal(merged2.items.some(item => item.id === 'fir'), false)
})

test('合并幂等：重复合并不改变结果', () => {
  const local = base()
  const remote = stateWith(structuredClone(seedRecords).slice(1), [], [], [{ id: 'fir', at: '2026-12-12T03:00:00.000Z', version: 1 }])
  const once = mergeStates(local, remote)
  const twice = mergeStates(once, remote)
  assert.deepEqual(twice, once)
})

test('freshState 结构包含 v2 全部集合', () => {
  const fresh = freshState()
  assert.equal(fresh.version, 2)
  assert.equal(Array.isArray(fresh.deletions), true)
  assert.equal(fresh.items.length, 6)
})
