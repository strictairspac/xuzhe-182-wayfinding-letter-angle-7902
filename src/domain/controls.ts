import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'lead', label: '沿当前视线提前距离', type: 'number', min: 0, max: 100, unit: 'm' },
  { key: 'heightArc', label: '最小字高视角', type: 'number', min: 1, max: 60, unit: '角分' },
  { key: 'strokeArc', label: '最小笔画视角', type: 'number', min: 0.1, max: 25, unit: '角分' },
]

export const scenarios: Scenario[] = [
  { name: '晴天常规样', description: '按现场可见点复核六面样牌。', values: { lead: 0, heightArc: 12, strokeArc: 1.1 } },
  { name: '提前读牌样', description: '同方向提前八米并提高笔画门槛。', values: { lead: 8, heightArc: 12, strokeArc: 1.6 } },
  { name: '易辨字样', description: '要求较大字高和更强的笔画分辨。', values: { lead: 2, heightArc: 18, strokeArc: 2.1 } },
]
