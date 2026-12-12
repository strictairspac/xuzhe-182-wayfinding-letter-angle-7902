import { test } from 'node:test'
import assert from 'node:assert/strict'
import { migrateV1 } from '../src/core/storage'

test('v1 存储迁移到 v2：补底版编号、版本、更新时间与墓碑集合，保留演算和签发', () => {
  const v1 = {
    items: [
      { id: 'fir', name: '冷杉岔口', group: '林径', note: '', values: { distance: 17, yaw: 23, height: 98, stroke: 12 } },
      { id: 'custom', name: '自定义', group: '坡径', note: '', values: { distance: 10, yaw: 5, height: 50, stroke: 6 } },
    ],
    runs: [{ id: 'run-1' }],
    handoffs: [{ runId: 'run-1', at: '2026-12-12T01:00:00.000Z', note: '旧签发' }],
    role: 'reviewer',
  }
  const migrated = migrateV1(v1 as never)
  assert.equal(migrated.version, 2)
  assert.deepEqual(migrated.deletions, [])
  assert.equal(migrated.runs.length, 1)
  assert.equal(migrated.handoffs.length, 1)
  const fir = migrated.items.find(item => item.id === 'fir')!
  assert.equal(fir.plateId, 'P-FB')
  assert.equal(fir.version, 1)
  assert.ok(typeof fir.updatedAt === 'string' && fir.updatedAt.length > 0)
  const custom = migrated.items.find(item => item.id === 'custom')!
  assert.equal(custom.plateId, 'P-custom')
  // 旧签发没有 plan 字段时保持缺省，由页面兜底
  assert.equal(migrated.handoffs[0].plan, undefined)
})
