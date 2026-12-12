import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'distance', label: '直线视距', type: 'number', min: 0.2, max: 500, unit: 'm' },
  { key: 'yaw', label: '水平偏角', type: 'number', min: 0, max: 88, unit: '°' },
  { key: 'height', label: '字高', type: 'number', min: 1, max: 2000, unit: 'mm' },
  { key: 'stroke', label: '最细竖笔宽', type: 'number', min: 0.1, max: 500, unit: 'mm' },
]

/**
 * 底版安排：冷杉岔口与北坡回弯共用一张底版 P-FB（同版一次印完），
 * 其余四面各有独立底版；车间另留一张备用底版。
 */
export const sparePlatesAvailable = 1

type Sample = [id: string, name: string, group: string, plateId: string, distance: number, yaw: number, height: number, stroke: number, note: string]

const samples: Sample[] = [
  ['fir', '冷杉岔口', '林径', 'P-FB', 17, 23, 98, 12, '进入岔口前可望见整块牌。'],
  ['bend', '北坡回弯', '林径', 'P-FB', 19, 48, 92, 11, '侧向接近，细竖笔以弯道侧为准。'],
  ['spring', '石泉横路', '林径', 'P-SP', 14, 17, 70, 9, '箭头朝左，字样靠右。'],
  ['bank', '渡石入口', '水径', 'P-BK', 15, 55, 86, 10, '手栏边可首次看到箭头。'],
  ['gate', '苇塘木门', '水径', 'P-GT', 13, 39, 77, 9, '避开木门开启时的遮挡。'],
  ['hill', '小岭坡脚', '坡径', 'P-HL', 20, 13, 115, 12, '上坡一侧观察，字高留裕量。'],
]

export const seedRecords: Item[] = samples.map(([id, name, group, plateId, distance, yaw, height, stroke, note]) => ({
  id, name, group, plateId, note,
  values: { distance, yaw, height, stroke },
  version: 1,
  updatedAt: '2026-12-12T00:40:00.000Z',
}))
