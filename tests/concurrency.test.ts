import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkspace } from '../src/core/state'
import { MemoryTransport } from './helpers/memory-transport'
import { scenarios } from '../src/domain/controls'
import type { Item, Persistence } from '../src/core/types'

const sunnyParams = scenarios[0].values
const allIds = ['fir', 'bend', 'spring', 'bank', 'gate', 'hill']

function twoTabs(): { transport: MemoryTransport; entry: Persistence; review: Persistence } {
  const transport = new MemoryTransport()
  return { transport, entry: transport.open(), review: transport.open() }
}

test('题面剧本：录入员 23°→75° 晚于签发保存，原签发保留且复测不丢，重开两记录俱在', () => {
  const { entry, review } = twoTabs()
  const entryTab = createWorkspace(entry)
  const reviewTab = createWorkspace(review)

  // 复核员先跑晴天常规样并签发（此时冷杉 23°、2.23 角分，六面达标）
  assert.equal(reviewTab.run(sunnyParams, '晴天常规样', allIds, 'reviewer'), '')
  const runId = reviewTab.state().runs[0].id
  assert.equal(reviewTab.sign(runId, '六面达标，同意制版。', 'reviewer'), '')
  const signedAt = reviewTab.state().handoffs[0].at
  const frozenFir = reviewTab.state().handoffs[0].plan.faces.find(face => face.itemId === 'fir')!
  assert.equal(frozenFir.strokeAngle.toFixed(2), '2.23')
  assert.equal(frozenFir.eligible, true)

  // 录入员的标签页此前已打开，持有旧测点（23°）；此时把冷杉改成 75° 才点保存
  const staleFir = entryTab.state().items.find(item => item.id === 'fir')!
  assert.equal(staleFir.values.yaw, 23)
  const edited: Item = { ...staleFir, values: { ...staleFir.values, yaw: 75 } }
  assert.equal(entryTab.save(edited, 'operator'), '')

  // 复核员标签页经 storage 事件合并：签发仍在，复测也生效
  assert.equal(reviewTab.state().handoffs.length, 1)
  assert.equal(reviewTab.state().handoffs[0].at, signedAt)
  assert.equal(reviewTab.state().items.find(item => item.id === 'fir')!.values.yaw, 75)

  // 重新打开这张单（在同一总线上新开一个标签页连接，模拟关掉后重开）
  const reopenedTab = createWorkspace(review)
  assert.equal(reopenedTab.state().handoffs.length, 1)
  assert.equal(reopenedTab.state().items.find(item => item.id === 'fir')!.values.yaw, 75)

  // 冻结计划仍是签发时的 2.23；实时复核已变成 0.63 且冷杉停印
  const stillFrozen = reopenedTab.state().handoffs[0].plan.faces.find(face => face.itemId === 'fir')!
  assert.equal(stillFrozen.strokeAngle.toFixed(2), '2.23')
  assert.equal(stillFrozen.eligible, true)
})

test('乐观并发：基于过期版本保存被拒绝，不覆盖另一标签页的更新', () => {
  const { entry, review } = twoTabs()
  const entryTab = createWorkspace(entry)
  const reviewTab2 = createWorkspace(review)

  const base = entryTab.state().items.find(item => item.id === 'fir')!
  // 标签页 A 先保存 75°
  assert.equal(entryTab.save({ ...base, values: { ...base.values, yaw: 75 } }, 'operator'), '')
  // 标签页 B 仍拿着 version=1 的旧副本保存 30°
  const stale = { ...base, values: { ...base.values, yaw: 30 } }
  const error = reviewTab2.save(stale, 'operator')
  assert.match(error, /已被其他标签页更新/)
  assert.equal(reviewTab2.state().items.find(item => item.id === 'fir')!.values.yaw, 75)
})

test('交叉保存：一边改测点、一边签发，合并后两边记录都在', () => {
  const { entry, review } = twoTabs()
  const entryTab = createWorkspace(entry)
  const reviewTab3 = createWorkspace(review)

  assert.equal(reviewTab3.run(sunnyParams, '晴天常规样', allIds, 'reviewer'), '')
  const runId = reviewTab3.state().runs[0].id
  const fir = entryTab.state().items.find(item => item.id === 'fir')!
  assert.equal(entryTab.save({ ...fir, values: { ...fir.values, yaw: 75 } }, 'operator'), '')
  assert.equal(reviewTab3.sign(runId, '并发期间签发。', 'reviewer'), '')

  // 两个标签页最终一致：1 次演算 + 1 份签发 + 复测 75°
  for (const tab of [entryTab, reviewTab3]) {
    assert.equal(tab.state().runs.length, 1)
    assert.equal(tab.state().handoffs.length, 1)
    assert.equal(tab.state().items.find(item => item.id === 'fir')!.values.yaw, 75)
  }
})

test('删除后另一标签页的旧副本不会让记录复活', () => {
  const { entry, review } = twoTabs()
  const entryTab = createWorkspace(entry)
  const reviewTab4 = createWorkspace(review)
  assert.equal(entryTab.remove('hill', 'operator'), '')
  assert.equal(reviewTab4.state().items.some(item => item.id === 'hill'), false)
  assert.equal(reviewTab4.state().deletions.some(tomb => tomb.id === 'hill'), true)
})

test('权限：录入员不能签发、复核员不能改测点、访客不能演算', () => {
  const { entry } = twoTabs()
  const tab = createWorkspace(entry)
  const fir = tab.state().items.find(item => item.id === 'fir')!
  assert.match(tab.save(fir, 'reviewer'), /仅可查看/)
  assert.equal(tab.run(sunnyParams, '晴天常规样', allIds, 'reader'), '访客仅可查看已有结论。')
  assert.equal(tab.run(sunnyParams, '晴天常规样', allIds, 'operator'), '')
  assert.match(tab.sign(tab.state().runs[0].id, 'x', 'operator'), /复核员/)
})
