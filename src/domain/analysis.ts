import type { Finding, Item, Parameters, Result, RunItemInput } from '../core/types'
import { evaluateFace } from './print'

export function reviewItem(item: Item, parameters: Parameters) {
  const face = evaluateFace(item, parameters)
  const distance = (Number(item.values.distance) + Number(parameters.lead)) * 1000
  const projection = Math.cos(Number(item.values.yaw) * Math.PI / 180)
  const radiansToArcminutes = 180 * 60 / Math.PI
  const neededHeight = 2 * distance * Math.tan(Number(parameters.heightArc) / (2 * radiansToArcminutes))
  const neededStroke = 2 * distance * Math.tan(Number(parameters.strokeArc) / (2 * radiansToArcminutes)) / projection
  const invalid = Number(item.values.stroke) > Number(item.values.height)
  return { item, face, neededHeight, neededStroke, invalid }
}

/** 演算同时产出原单可追溯的逐面输入快照（含签发时笔画视角与达标结论）。 */
export function snapshotInputs(items: Item[], parameters: Parameters): RunItemInput[] {
  return items.map(item => {
    const { face } = reviewItem(item, parameters)
    return {
      id: item.id,
      name: item.name,
      plateId: item.plateId,
      values: { ...item.values },
      heightAngle: face.heightAngle,
      strokeAngle: face.strokeAngle,
      heightPass: face.heightPass,
      strokePass: face.strokePass,
      eligible: face.eligible,
      reasons: face.reasons,
    }
  })
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const rows = items.map(item => reviewItem(item, parameters))
  const invalid = rows.filter(row => row.invalid).length
  const failed = rows.filter(row => !row.invalid && (!row.face.heightPass || !row.face.strokePass)).length
  const needs = failed + invalid
  const plotted = rows.filter(row => !row.invalid)
  const weakest = plotted.slice().sort((a, b) => a.face.strokeAngle - b.face.strokeAngle)[0]
  const findings: Finding[] = rows.map(row => {
    const passes = !row.invalid && row.face.heightPass && row.face.strokePass
    const notes = row.invalid ? ['竖笔宽大于字高，复核样张的单位与实测值。'] : [
      '字高 ' + row.face.heightAngle.toFixed(2) + ' 角分。',
      ...(row.face.heightPass ? [] : ['字高调至至少 ' + row.neededHeight.toFixed(1) + ' mm。']),
      ...(row.face.strokePass ? [] : ['保持当前朝向时，竖笔调至至少 ' + row.neededStroke.toFixed(1) + ' mm。']),
    ]
    return { id: row.item.id, title: row.item.name, value: row.invalid ? '待重测' : row.face.strokeAngle.toFixed(2) + ' 角分', detail: notes.join(' '), tone: passes ? 'good' : 'warn' }
  })
  return {
    headline: !rows.length ? '等待路口测点' : failed ? failed + ' 面牌先加粗或改向' : invalid ? '样牌尺寸需重测' : '各测点可用于本轮试样',
    summary: '先看侧视最细竖笔，再检查字高。所列建议尺寸以当前角度和视距计算。',
    metrics: [
      { label: '可制版牌面', value: rows.length - needs + ' / ' + rows.length, detail: '两项角尺寸均达到本轮要求' },
      { label: '最小笔画视角', value: weakest ? weakest.face.strokeAngle.toFixed(2) + ' 角分' : '暂无', detail: weakest?.item.name ?? '补齐样牌尺寸' },
      { label: '提前读取距离', value: parameters.lead + ' m', detail: '沿每条既有视线向后延伸' },
    ],
    findings,
    plot: { title: '各测点最窄竖笔视角', unit: '角分', variant: 'bars', marks: plotted.map(row => ({ label: row.item.name, value: row.face.strokeAngle, limit: Number(parameters.strokeArc) })) },
  }
}
