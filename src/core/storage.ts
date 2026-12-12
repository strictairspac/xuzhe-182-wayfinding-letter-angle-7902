import { meta } from './workspace'
import type { Item, Persistence, Role, State } from './types'
import { seedRecords } from '../domain/records'

const stateKey = meta.slug + ':workspace:v2'
const legacyKey = meta.slug + ':workspace:v1'
const roleKey = meta.slug + ':role:v1'

const roles: Role[] = ['operator', 'reviewer', 'reader']

function isState(data: unknown): data is State {
  if (!data || typeof data !== 'object') return false
  const value = data as Record<string, unknown>
  return value.version === 2 && Array.isArray(value.items)
    && Array.isArray(value.runs) && Array.isArray(value.handoffs) && Array.isArray(value.deletions)
}

export function migrateV1(raw: Record<string, unknown>): State {
  const plateById = new Map(seedRecords.map(item => [item.id, item.plateId]))
  const items = (raw.items as Item[]).map(item => ({
    ...item,
    plateId: item.plateId ?? plateById.get(item.id) ?? `P-${item.id}`,
    version: item.version ?? 1,
    updatedAt: item.updatedAt ?? new Date().toISOString(),
  }))
  return {
    version: 2,
    items,
    runs: raw.runs as State['runs'],
    handoffs: raw.handoffs as State['handoffs'],
    deletions: [],
  }
}

export function readRole(): Role {
  try {
    if (typeof localStorage === 'undefined') return 'operator'
    const value = localStorage.getItem(roleKey)
    return value && roles.includes(value as Role) ? (value as Role) : 'operator'
  } catch {
    return 'operator'
  }
}

export function writeRole(role: Role) {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(roleKey, role)
  } catch { /* 角色仅用于离线演示，写入失败不阻塞 */ }
}

export function browserPersistence(): Persistence {
  return {
    load() {
      try {
        const raw = JSON.parse(localStorage.getItem(stateKey) ?? 'null')
        if (isState(raw)) return raw
        const legacy = JSON.parse(localStorage.getItem(legacyKey) ?? 'null')
        if (legacy && Array.isArray(legacy.items) && Array.isArray(legacy.runs) && Array.isArray(legacy.handoffs)) {
          const migrated = migrateV1(legacy)
          localStorage.setItem(stateKey, JSON.stringify(migrated))
          return migrated
        }
      } catch {
        return undefined
      }
      return undefined
    },
    save(state) {
      try {
        localStorage.setItem(stateKey, JSON.stringify(state))
        return ''
      } catch {
        return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
      }
    },
    onRemoteChange(listener) {
      if (typeof window === 'undefined') return () => {}
      const handler = (event: StorageEvent) => {
        if (event.key === stateKey) listener()
      }
      window.addEventListener('storage', handler)
      return () => window.removeEventListener('storage', handler)
    },
  }
}
