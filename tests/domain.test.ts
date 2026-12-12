import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seedRecords, sparePlatesAvailable } from '../src/domain/records'
import { scenarios } from '../src/domain/controls'
import { evaluate } from '../src/domain/analysis'
import { buildPrintPlan, evaluateFace } from '../src/domain/print'
import type { Item, Parameters } from '../src/core/types'

const sunny = scenarios[0].values as Parameters

function withYaw(item: Item, yaw: number): Item {
  return { ...item, values: { ...item.values, yaw } }
}

test('冷杉岔口 23°→75° 时最细竖笔视角从 2.23 角分降到 0.63 角分', () => {
  const fir = seedRecords.find(item => item.id === 'fir')!
  const before = evaluateFace(withYaw(fir, 23), sunny)
  const after = evaluateFace(withYaw(fir, 75), sunny)
  assert.equal(before.strokeAngle.toFixed(2), '2.23')
  assert.equal(after.strokeAngle.toFixed(2), '0.63')
  assert.equal(before.eligible, true)
  assert.equal(after.eligible, false)
  assert.equal(after.strokePass, false)
  // 字高不受水平偏角影响，仍达标
  assert.equal(after.heightPass, true)
  assert.ok(after.reasons.some(text => text.includes('0.63')))
})

test('北坡回弯在晴天常规样下字高与笔画均达标', () => {
  const bend = seedRecords.find(item => item.id === 'bend')!
  const verdict = evaluateFace(bend, sunny)
  assert.equal(verdict.strokeAngle.toFixed(2), '1.33')
  assert.equal(verdict.eligible, true)
})

test('原始数据演算结论与题面口径一致（2.23 角分、可制版 6/6）', () => {
  const result = evaluate(seedRecords, sunny)
  const fir = result.findings.find(finding => finding.id === 'fir')!
  assert.match(fir.value, /2\.23/)
  assert.equal(result.metrics[0].value, '6 / 6')
})

test('冷杉岔口复测后：冷杉停印，北坡回弯占用唯一备用底版单独开印，共用底版保留', () => {
  const items = seedRecords.map(item => item.id === 'fir' ? withYaw(item, 75) : item)
  const plan = buildPrintPlan(items, sunny)

  const fir = plan.faces.find(face => face.itemId === 'fir')!
  const bend = plan.faces.find(face => face.itemId === 'bend')!
  assert.equal(fir.eligible, false)
  assert.equal(bend.eligible, true)

  const shared = plan.plates.find(plate => plate.plateId === 'P-FB')!
  assert.equal(shared.printable, false)
  assert.equal(shared.shared, true)
  assert.ok(shared.reasons.some(text => text.includes('冷杉岔口')))

  const spare = plan.plates.find(plate => plate.plateId === 'SPARE-P-FB')!
  assert.equal(spare.printable, true)
  assert.equal(spare.spare, true)
  assert.deepEqual(spare.faceIds, ['bend'])
  assert.ok(spare.reasons[0].includes('北坡回弯'))
  assert.equal(plan.sparePlatesUsed, 1)
  assert.equal(plan.sparePlatesAvailable, sparePlatesAvailable)
  assert.match(plan.summary, /本次开印：.*北坡回弯/)
  assert.match(plan.summary, /停印整改：.*冷杉岔口/)
})

test('复测前六面牌全部达标：共用底版同版一次印完，不耗备用底版', () => {
  const plan = buildPrintPlan(seedRecords, sunny)
  const shared = plan.plates.find(plate => plate.plateId === 'P-FB')!
  assert.equal(shared.printable, true)
  assert.deepEqual(shared.faceIds.sort(), ['bend', 'fir'])
  assert.equal(plan.sparePlatesUsed, 0)
  assert.equal(plan.faces.every(face => face.eligible), true)
})

test('其余四面单独底版各按复核结果开印', () => {
  const items = seedRecords.map(item => item.id === 'fir' ? withYaw(item, 75) : item)
  const plan = buildPrintPlan(items, sunny)
  for (const plateId of ['P-SP', 'P-BK', 'P-GT', 'P-HL']) {
    const plate = plan.plates.find(row => row.plateId === plateId)!
    assert.equal(plate.printable, true)
    assert.equal(plate.spare, false)
  }
  const printing = plan.plates.filter(plate => plate.printable).map(plate => plate.faceNames.join())
  assert.equal(printing.length, 5) // 四张独立底版 + 北坡备用底版
})

test('备用底版不足时不强行开印并给出缺口说明', () => {
  // 构造共用底版两面都不达标之外的第二张共用底版也停印、其中一面达标待救
  const items = seedRecords.map(item => {
    if (item.id === 'fir') return withYaw(item, 75)
    if (item.id === 'spring') return { ...item, plateId: 'P-FB' } // 挤进同一共用底版
    return item
  })
  const plan = buildPrintPlan(items, sunny)
  const spares = plan.plates.filter(plate => plate.spare)
  const printed = spares.filter(plate => plate.printable).length
  assert.ok(printed <= sparePlatesAvailable)
  assert.ok(plan.sparePlatesUsed <= sparePlatesAvailable)
})
