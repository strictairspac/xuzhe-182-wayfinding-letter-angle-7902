import type { Handoff, Item, Snapshot, State, Tombstone } from './types'

/**
 * 多标签页并发合并：
 * - 演算与签发是 append-only 事件，按 id 并集保留，任何一边都不会丢记录；
 * - 测点记录按版本号做乐观并发控制，同版本后写覆盖（LWW，updatedAt 决胜）；
 * - 删除以墓碑记录版本号：对方删除时本地已有更新版本，则保留本地更新，否则不复活。
 */
export function mergeStates(base: State, remote: State): State {
  const mergedItems = new Map<string, Item>()
  const tombstones = new Map<string, Tombstone>()
  for (const tomb of [...(base.deletions ?? []), ...(remote.deletions ?? [])]) {
    const existing = tombstones.get(tomb.id)
    if (!existing || tomb.version > existing.version) tombstones.set(tomb.id, tomb)
  }

  // 远程先入，本地后入并按 id 比较，保证同记录决胜、不串记录
  for (const item of remote.items) {
    const tomb = tombstones.get(item.id)
    if (tomb && tomb.version >= item.version) continue
    mergedItems.set(item.id, item)
  }
  for (const item of base.items) {
    const tomb = tombstones.get(item.id)
    if (tomb && tomb.version >= item.version) continue
    const existing = mergedItems.get(item.id)
    if (!existing) {
      mergedItems.set(item.id, item)
      continue
    }
    const localWins = item.version > existing.version
      || (item.version === existing.version && item.updatedAt > existing.updatedAt)
    if (localWins) mergedItems.set(item.id, item)
  }

  const runById = new Map<string, Snapshot>()
  for (const run of [...base.runs, ...remote.runs]) {
    const existing = runById.get(run.id)
    if (!existing || run.at > existing.at) runById.set(run.id, run)
  }
  const handoffById = new Map<string, Handoff>()
  for (const handoff of [...base.handoffs, ...remote.handoffs]) {
    const existing = handoffById.get(handoff.runId)
    if (!existing || handoff.at > existing.at) handoffById.set(handoff.runId, handoff)
  }

  return {
    version: 2,
    items: [...mergedItems.values()].sort((a, b) => a.id.localeCompare(b.id)),
    runs: [...runById.values()].sort((a, b) => b.at.localeCompare(a.at)),
    handoffs: [...handoffById.values()].sort((a, b) => b.at.localeCompare(a.at)),
    deletions: [...tombstones.values()].sort((a, b) => b.at.localeCompare(a.at)),
  }
}
