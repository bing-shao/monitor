<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { api, type UserItem, type BehaviorItem } from '../api';

const users = ref<UserItem[]>([]);
const behaviors = ref<BehaviorItem[]>([]);
const activeUser = ref('');
const loading = ref(true);
const error = ref('');

onMounted(async () => {
  try {
    users.value = await api.users();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
});

async function showBehaviors(userId: string) {
  activeUser.value = userId;
  behaviors.value = [];
  try {
    behaviors.value = await api.userBehaviors(userId);
  } catch {
    behaviors.value = [];
  }
}

const typeLabel: Record<string, { text: string; cls: string }> = {
  page_view: { text: '访问', cls: 'success' },
  behavior: { text: '行为', cls: 'dim' },
  js_error: { text: 'JS错误', cls: 'danger' },
  promise_error: { text: 'Promise', cls: 'warning' },
  resource_error: { text: '资源', cls: 'warning' },
  vue_error: { text: 'Vue错误', cls: 'danger' },
  white_screen: { text: '白屏', cls: 'danger' },
  request: { text: '请求', cls: 'dim' },
  performance: { text: '性能', cls: 'success' },
};

function fmtTime(t?: number) {
  if (!t) return '--';
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}

function desc(item: BehaviorItem): string {
  if (item.type === 'request') {
    const r = item.request;
    return `${r?.method} ${r?.url} → ${r?.status}（${r?.duration}ms）`;
  }
  if (item.type === 'behavior' && item.event) return `自定义事件: ${item.event}`;
  if (item.message) return item.message;
  if (item.type === 'page_view') return `访问页面 ${item.pageUrl}`;
  return item.type;
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>用户行为</h2>
        <div class="sub">按用户维度查看访问轨迹与行为记录</div>
      </div>
    </div>

    <div v-if="error" class="card"><div class="text-danger">{{ error }}</div></div>

    <div v-else class="grid-2" style="grid-template-columns: 340px 1fr">
      <div class="card">
        <div class="card-title">用户列表（{{ users.length }}）</div>
        <table class="table">
          <thead>
            <tr><th>用户</th><th>事件数</th><th>最近活跃</th><th>设备</th></tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id" :style="{ cursor: 'pointer', background: activeUser === u.id ? 'var(--bg-hover)' : '' }"
              @click="showBehaviors(u.id)">
              <td>{{ u.id }}</td>
              <td>{{ u.count }}</td>
              <td class="text-dim">{{ fmtTime(u.lastTime).slice(5, 16) }}</td>
              <td class="text-dim">{{ u.browser || '--' }}</td>
            </tr>
            <tr v-if="users.length === 0">
              <td colspan="4"><div class="empty">暂无用户数据</div></td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card">
        <div class="card-title">
          <span>{{ activeUser ? `用户轨迹：${activeUser}` : '点击左侧用户查看轨迹' }}</span>
          <span v-if="activeUser" class="text-dim">共 {{ behaviors.length }} 条记录</span>
        </div>
        <div v-if="activeUser" class="timeline">
          <div v-for="(b, i) in behaviors" :key="i" class="timeline-item">
            <div class="row gap-8">
              <span class="badge" :class="typeLabel[b.type]?.cls || 'dim'">{{ typeLabel[b.type]?.text || b.type }}</span>
              <span class="t-time">{{ fmtTime(b.time) }}</span>
            </div>
            <div class="t-msg">{{ desc(b) }}</div>
          </div>
          <div v-if="behaviors.length === 0" class="empty">该用户暂无记录</div>
        </div>
        <div v-else class="empty">← 从左侧选择一位用户</div>
      </div>
    </div>
  </div>
</template>
