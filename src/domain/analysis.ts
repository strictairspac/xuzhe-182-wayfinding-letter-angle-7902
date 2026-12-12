import type { Finding, Item, Parameters, Result } from '../core/types'

const radiansToArcminutes = 180 * 60 / Math.PI
const arcminutes = (size: number, distanceMm: number) => 2 * Math.atan(size / (2 * distanceMm)) * radiansToArcminutes

function review(item: Item, parameters: Parameters) {
  const distance = (Number(item.values.distance) + Number(parameters.lead)) * 1000
  const projection = Math.cos(Number(item.values.yaw) * Math.PI / 180)
  const height = Number(item.values.height)
  const stroke = Number(item.values.stroke)
  const heightAngle = arcminutes(height, distance)
  const strokeAngle = arcminutes(stroke * projection, distance)
  const heightPass = heightAngle >= Number(parameters.heightArc)
  const strokePass = strokeAngle >= Number(parameters.strokeArc)
  const neededHeight = 2 * distance * Math.tan(Number(parameters.heightArc) / (2 * radiansToArcminutes))
  const neededStroke = 2 * distance * Math.tan(Number(parameters.strokeArc) / (2 * radiansToArcminutes)) / projection
  return { item, heightAngle, strokeAngle, heightPass, strokePass, neededHeight, neededStroke, invalid: stroke > height }
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const rows = items.map(item => review(item, parameters))
  const invalid = rows.filter(row => row.invalid).length
  const failed = rows.filter(row => !row.invalid && (!row.heightPass || !row.strokePass)).length
  const needs = failed + invalid
  const plotted = rows.filter(row => !row.invalid)
  const weakest = plotted.slice().sort((a, b) => a.strokeAngle - b.strokeAngle)[0]
  const findings: Finding[] = rows.map(row => {
    const passes = !row.invalid && row.heightPass && row.strokePass
    const notes = row.invalid ? ['竖笔宽大于字高，复核样张的单位与实测值。'] : [
      '字高 ' + row.heightAngle.toFixed(2) + ' 角分。',
      ...(row.heightPass ? [] : ['字高调至至少 ' + row.neededHeight.toFixed(1) + ' mm。']),
      ...(row.strokePass ? [] : ['保持当前朝向时，竖笔调至至少 ' + row.neededStroke.toFixed(1) + ' mm。']),
    ]
    return { id: row.item.id, title: row.item.name, value: row.invalid ? '待重测' : row.strokeAngle.toFixed(2) + ' 角分', detail: notes.join(' '), tone: passes ? 'good' : 'warn' }
  })
  return {
    headline: !rows.length ? '等待路口测点' : failed ? failed + ' 面牌先加粗或改向' : invalid ? '样牌尺寸需重测' : '各测点可用于本轮试样',
    summary: '先看侧视最细竖笔，再检查字高。所列建议尺寸以当前角度和视距计算。',
    metrics: [
      { label: '可制版牌面', value: rows.length - needs + ' / ' + rows.length, detail: '两项角尺寸均达到本轮要求' },
      { label: '最小笔画视角', value: weakest ? weakest.strokeAngle.toFixed(2) + ' 角分' : '暂无', detail: weakest?.item.name ?? '补齐样牌尺寸' },
      { label: '提前读取距离', value: parameters.lead + ' m', detail: '沿每条既有视线向后延伸' },
    ],
    findings,
    plot: { title: '各测点最窄竖笔视角', unit: '角分', variant: 'bars', marks: plotted.map(row => ({ label: row.item.name, value: row.strokeAngle, limit: Number(parameters.strokeArc) })) },
  }
}
