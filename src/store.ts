import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { getWorkspace } from './core/state'
import { readRole, writeRole } from './core/storage'
import type { Role } from './core/types'

// 惰性单例：浏览器首次使用时才挂载 localStorage 与 storage 事件
const workspace = getWorkspace()

export const useWorkspace = defineStore('workspace', () => {
  const state = shallowRef(workspace.state())
  // 角色仅影响本标签页的操作权限，单独存储，避免跨标签页互相弹回身份
  const role = ref<Role>(readRole())
  // 其他标签页写入后给出提示；数据在 storage 事件回调内已同步（500ms 内生效）
  const syncNotice = ref(false)
  workspace.subscribe(event => {
    state.value = workspace.state()
    if (event?.reason === 'remote') syncNotice.value = true
  })
  function setRole(next: Role) {
    role.value = next
    writeRole(next)
  }
  function dismissNotice() { syncNotice.value = false }
  return { state, role, syncNotice, setRole, dismissNotice }
})

export { workspace }
