<script setup lang="ts">
import { meta, roles, routes } from './core/workspace'
import { useWorkspace } from './store'
import type { Role } from './core/types'

const app = useWorkspace()
function updateRole(event: Event) {
  app.setRole((event.target as HTMLSelectElement).value as Role)
}
</script>

<template>
  <div class="shell">
    <header class="masthead">
      <RouterLink class="brand" to="/"><span class="brand-mark" aria-hidden="true">{{ meta.brand.slice(0, 1) }}</span>{{ meta.brand }}</RouterLink>
      <nav aria-label="业务模块"><RouterLink v-for="(path, index) in routes" :key="path" :to="path">{{ meta.modules[index] }}</RouterLink></nav>
      <label class="switch-role">演示身份<select :value="app.role" @change="updateRole">
        <option v-for="item in roles" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select></label>
    </header>
    <p v-if="app.syncNotice" class="feedback sync-banner" role="status">
      另一标签页的保存已同步到本页（演算、签发与复测均未丢失）。
      <AppButton class="small-button" @click="app.dismissNotice()">知道了</AppButton>
    </p>
    <RouterView />
  </div>
</template>
