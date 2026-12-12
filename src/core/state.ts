import { fields } from '../domain/records'
import { controls } from '../domain/controls'
import { browserPersistence } from './storage'
import { evaluate, snapshotInputs } from '../domain/analysis'
import { buildPrintPlan } from '../domain/print'
import { validateFields } from './validation'
import { mergeStates } from './merge'
import { freshState } from './fresh-state'
import type { Item, Parameters, Persistence, Role, State } from './types'

export type WorkspaceApi = ReturnType<typeof createWorkspace>

let singleton: WorkspaceApi | undefined
export function getWorkspace(): WorkspaceApi {
  singleton ??= createWorkspace()
  return singleton
}

export type SyncEvent = { changed: boolean; reason: string }

export function createWorkspace(persistence: Persistence = browserPersistence()) {
  let current: State = persistence.load() ?? freshState()
  const observers = new Set<(event?: SyncEvent) => void>()
  let unsubscribe = persistence.onRemoteChange(() => {
    const remote = persistence.load()
    if (!remote) return
    const merged = mergeStates(current, remote)
    if (JSON.stringify(merged) === JSON.stringify(current)) return
    current = merged
    for (const refresh of observers) refresh({ changed: true, reason: 'remote' })
  })

  function commit(next: State): string {
    const error = persistence.save(next)
    if (error) return error
    current = next
    for (const refresh of observers) refresh({ changed: true, reason: 'local' })
    return ''
  }

  return {
    state: () => current,
    dispose() { unsubscribe() },
    subscribe(refresh: (event?: SyncEvent) => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    save(source: Item, role: Role) {
      if (role !== 'operator') return '当前身份仅可查看原始记录。'
      const item: Item = {
        ...source,
        name: source.name.trim(),
        group: source.group.trim(),
        plateId: source.plateId,
        values: { ...source.values },
      }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      if (!item.plateId.trim()) return '请填写底版编号（共用底版填写同一编号）。'
      const error = validateFields(fields, item.values)
      if (error) return error

      if (!item.id) {
        const created: Item = {
          ...item,
          id: crypto.randomUUID(),
          version: 1,
          updatedAt: new Date().toISOString(),
        }
        return commit({ ...current, items: [...current.items, created] })
      }

      // 乐观并发：编辑期间该记录被其他标签页改过版本时，拒绝覆盖并提示先刷新
      const stored = current.items.find(existing => existing.id === item.id)
      if (!stored) return '这条记录已在其他标签页被删除，已为你保留最新列表。'
      if (item.version !== stored.version) {
        return '这条记录在你编辑期间已被其他标签页更新，请重新打开后再保存（本次改动未覆盖对方数据）。'
      }
      const updated: Item = { ...item, version: item.version + 1, updatedAt: new Date().toISOString() }
      return commit({ ...current, items: current.items.map(existing => existing.id === updated.id ? updated : existing) })
    },
    remove(id: string, role: Role) {
      if (role !== 'operator') return '当前身份仅可查看原始记录。'
      const stored = current.items.find(item => item.id === id)
      if (!stored) return ''
      const next: State = {
        ...current,
        items: current.items.filter(item => item.id !== id),
        deletions: [{ id, at: new Date().toISOString(), version: stored.version }, ...current.deletions],
      }
      return commit(next)
    },
    run(parameters: Parameters, scenario: string, selected: string[], role: Role) {
      if (role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          itemInputs: snapshotInputs(items, parameters),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string, role: Role) {
      if (role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(row => row.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      // 按该次演算的门槛 + 当前测点数据冻结开印决定，写入原单
      const items = current.items.filter(item => run.itemInputs.some(input => input.id === item.id))
      const plan = buildPrintPlan(items, { ...run.parameters, scenario: run.scenario })
      const handoff = { runId, at: new Date().toISOString(), note: note.trim(), plan }
      return commit({ ...current, handoffs: [handoff, ...current.handoffs] })
    },
  }
}
