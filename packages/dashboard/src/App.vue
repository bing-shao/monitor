<script setup lang="ts">
import { useRoute } from 'vue-router';
import { computed } from 'vue';

const route = useRoute();
const navs = [
  { path: '/overview', icon: '◉', label: '总览' },
  { path: '/errors', icon: '✕', label: '错误监控' },
  { path: '/performance', icon: '◷', label: '性能监控' },
  { path: '/network', icon: '⇄', label: '网络请求' },
  { path: '/users', icon: '◉', label: '用户行为' },
  { path: '/pages', icon: '▤', label: '页面分析' },
];
const currentTitle = computed(() => String(route.meta.title || '总览'));
</script>

<template>
  <div class="app-layout">
    <aside class="sidebar">
      <div class="logo">
        <span class="dot"></span>
        <span>Monitor 监控平台</span>
      </div>
      <nav>
        <RouterLink v-for="item in navs" :key="item.path" :to="item.path">
          <span class="nav-icon">{{ item.icon }}</span>
          <span>{{ item.label }}</span>
        </RouterLink>
      </nav>
      <div class="footer">
        前端监控 SDK v1.0.0<br />
        Vue3 + TS + Rollup
      </div>
    </aside>
    <main class="main">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.nav-icon {
  width: 18px;
  text-align: center;
  font-size: 15px;
}
</style>
