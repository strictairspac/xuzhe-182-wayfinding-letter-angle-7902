import type { FaceVerdict, Item, Parameters, PlateVerdict, PrintPlan } from '../core/types'
import { sparePlatesAvailable } from './records'

const radiansToArcminutes = 180 * 60 / Math.PI
const arcminutes = (size: number, distanceMm: number) => 2 * Math.atan(size / (2 * distanceMm)) * radiansToArcminutes

/** 按晴天常规样口径计算单面牌当前的字高/笔画视角与达标结论。 */
export function evaluateFace(item: Item, parameters: Parameters): FaceVerdict {
  const distance = (Number(item.values.distance) + Number(parameters.lead)) * 1000
  const projection = Math.cos(Number(item.values.yaw) * Math.PI / 180)
  const height = Number(item.values.height)
  const stroke = Number(item.values.stroke)
  const heightAngle = arcminutes(height, distance)
  const strokeAngle = arcminutes(stroke * projection, distance)
  const heightThreshold = Number(parameters.heightArc)
  const strokeThreshold = Number(parameters.strokeArc)
  const heightPass = heightAngle >= heightThreshold
  const strokePass = strokeAngle >= strokeThreshold
  const invalid = stroke > height
  const reasons: string[] = []
  if (invalid) reasons.push('竖笔宽大于字高，尺寸需重测。')
  if (!heightPass) reasons.push(`字高视角 ${heightAngle.toFixed(2)} 角分，低于门槛 ${heightThreshold} 角分。`)
  if (!strokePass) reasons.push(`最细竖笔视角 ${strokeAngle.toFixed(2)} 角分，低于门槛 ${strokeThreshold} 角分。`)
  return {
    itemId: item.id,
    name: item.name,
    plateId: item.plateId,
    heightAngle: Number(heightAngle.toFixed(3)),
    strokeAngle: Number(strokeAngle.toFixed(3)),
    heightPass,
    strokePass,
    eligible: !invalid && heightPass && strokePass,
    reasons,
  }
}

type PlateGroup = { plateId: string; faces: FaceVerdict[] }

/**
 * 开印规则：
 * - 字高与笔画两项都达标才有资格开印；
 * - 共用底版须所有面牌同时达标才能同版开印；
 * - 共用底版被停用但其中仍有达标面牌时，按测点顺序占用备用底版单独开印；
 * - 备用底版用完仍有可印面牌时标记缺口，不强行开印。
 */
export function buildPrintPlan(items: Item[], parameters: Parameters, at = new Date().toISOString()): PrintPlan {
  const faces = items.map(item => evaluateFace(item, parameters))
  const groups = new Map<string, PlateGroup>()
  for (const face of faces) {
    const group = groups.get(face.plateId) ?? { plateId: face.plateId, faces: [] }
    group.faces.push(face)
    groups.set(face.plateId, group)
  }

  const plates: PlateVerdict[] = []
  let sparePlatesUsed = 0
  for (const group of groups.values()) {
    const shared = group.faces.length > 1
    const allEligible = group.faces.every(face => face.eligible)
    if (allEligible) {
      plates.push({
        plateId: group.plateId,
        faceIds: group.faces.map(face => face.itemId),
        faceNames: group.faces.map(face => face.name),
        shared, printable: true, spare: false,
        reasons: shared
          ? ['共用底版各面牌字高与笔画均达标，同版一次印完。']
          : ['字高与笔画均达标，按本面复核结果开印。'],
      })
      continue
    }
    // 底版停用：先记录共用底版停用原因
    const blocked = group.faces.filter(face => !face.eligible)
    plates.push({
      plateId: group.plateId,
      faceIds: group.faces.map(face => face.itemId),
      faceNames: group.faces.map(face => face.name),
      shared, printable: false, spare: false,
      reasons: blocked.map(face => `${face.name}未达标（${face.reasons.join('；')}），本张底版停印。`),
    })
    // 达标面牌尝试用备用底版单独开印
    for (const face of group.faces.filter(row => row.eligible)) {
      if (sparePlatesUsed < sparePlatesAvailable) {
        sparePlatesUsed += 1
        plates.push({
          plateId: `SPARE-${face.plateId}`,
          faceIds: [face.itemId],
          faceNames: [face.name],
          shared: false, printable: true, spare: true,
          reasons: [`${face.name}仍达标；共用底版停印，占用备用底版单独开印以赶交期，原底版保留待整改后同版补印。`],
        })
      } else {
        plates.push({
          plateId: `SPARE-${face.plateId}`,
          faceIds: [face.itemId],
          faceNames: [face.name],
          shared: false, printable: false, spare: true,
          reasons: [`${face.name}仍达标但备用底版已用尽，本次无法开印。`],
        })
      }
    }
  }

  const printing = faces.filter(face => plates.some(plate => plate.printable && plate.faceIds.includes(face.itemId))).map(face => face.name)
  const stopped = faces.filter(face => !face.eligible).map(face => face.name)
  const summary = [
    printing.length ? `本次开印：${printing.join('、')}。` : '本次无面牌开印。',
    stopped.length ? `停印整改：${stopped.join('、')}。` : '',
    `备用底版用量 ${sparePlatesUsed}/${sparePlatesAvailable}。`,
  ].filter(Boolean).join('')

  return {
    at,
    scenario: String(parameters.scenario ?? ''),
    thresholds: {
      heightArc: Number(parameters.heightArc),
      strokeArc: Number(parameters.strokeArc),
      lead: Number(parameters.lead),
    },
    faces,
    plates,
    sparePlatesUsed,
    sparePlatesAvailable,
    summary,
  }
}
