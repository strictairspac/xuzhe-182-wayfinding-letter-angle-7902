import { seedRecords } from '../domain/records'
import type { State } from './types'

export function freshState(): State {
  return { version: 2, items: structuredClone(seedRecords), runs: [], handoffs: [], deletions: [] }
}
