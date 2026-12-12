export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; plateId: string; values: Record<string, InputValue>; note: string; version: number; updatedAt: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'

/** 单条测点在某次演算时的输入快照（原单可追溯签发时的笔画视角依据）。 */
export type RunItemInput = {
  id: string
  name: string
  plateId: string
  values: Record<string, InputValue>
  heightAngle: number
  strokeAngle: number
  heightPass: boolean
  strokePass: boolean
  eligible: boolean
  reasons: string[]
}
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  itemInputs: RunItemInput[]
  result: Result
}

/** 单面牌在某次判定时的达标结论。 */
export type FaceVerdict = {
  itemId: string
  name: string
  plateId: string
  heightAngle: number
  strokeAngle: number
  heightPass: boolean
  strokePass: boolean
  eligible: boolean
  reasons: string[]
}

/** 底版（含共用底版）的开印判定。 */
export type PlateVerdict = {
  plateId: string
  faceIds: string[]
  faceNames: string[]
  shared: boolean
  printable: boolean
  spare: boolean
  reasons: string[]
}

/** 一张单的完整开印决定：每面牌结论 + 底版安排 + 备用底版用量。 */
export type PrintPlan = {
  at: string
  scenario: string
  thresholds: { heightArc: number; strokeArc: number; lead: number }
  faces: FaceVerdict[]
  plates: PlateVerdict[]
  sparePlatesUsed: number
  sparePlatesAvailable: number
  summary: string
}

export type Handoff = {
  runId: string
  at: string
  note: string
  /** 签发时刻冻结的开印决定，之后测点复测不再改动原单；v1 迁移的旧签发可能缺省。 */
  plan?: PrintPlan
}

export type Tombstone = { id: string; at: string; version: number }

export type State = {
  version: 2
  items: Item[]
  runs: Snapshot[]
  handoffs: Handoff[]
  deletions: Tombstone[]
}

/** 持久层抽象：浏览器用 localStorage，测试用内存总线模拟多标签页。 */
export type Persistence = {
  load(): State | undefined
  save(state: State): string
  /** 注册其他标签页写入后的回调；返回取消订阅函数。 */
  onRemoteChange(listener: () => void): () => void
}
