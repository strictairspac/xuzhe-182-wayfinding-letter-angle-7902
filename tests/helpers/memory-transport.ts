import type { Persistence, State } from '../core/types'

type Listener = () => void

/**
 * 内存持久总线：同一站点的多个“标签页”共享一份 JSON 状态，
 * 一个标签页写入后，其他标签页的监听器同步收到通知，对应浏览器的 storage 事件。
 */
export class MemoryTransport {
  private serialized = ''
  private listeners = new Map<number, Set<Listener>>()
  private nextId = 1

  open(): Persistence {
    const tabId = this.nextId++
    const tabListeners = new Set<Listener>()
    this.listeners.set(tabId, tabListeners)
    return {
      load: () => {
        if (!this.serialized) return undefined
        return JSON.parse(this.serialized) as State
      },
      save: (state: State) => {
        this.serialized = JSON.stringify(state)
        for (const [id, set] of this.listeners) {
          if (id === tabId) continue
          for (const listener of set) listener()
        }
        return ''
      },
      onRemoteChange: (listener: Listener) => {
        tabListeners.add(listener)
        return () => { tabListeners.delete(listener) }
      },
    }
  }
}
