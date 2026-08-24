<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { api, type RequestSummary } from '../api';

const data = ref<RequestSummary | null>(null);
const error = ref('');

onMounted(async () => {
  try {
    data.value = await api.requests();
  } catch (e) {
    error.value = (e as Error).message;
  }
});

function fmtTime(t?: number) {
  if (!t) return '--';
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>网络请求</h2>
        <div class="sub">XHR / fetch 请求监控：成功率、耗时与错误</div>
      </div>
    </div>

    <div v-if="error" class="card"><div class="text-danger">{{ error }}</div></div>

    <template v-else-if="data">
      <div class="metric-grid">
        <div class="metric-card" style="color: var(--primary)">
          <div class="label">请求总数</div>
          <div class="value">{{ data.total }}</div>
        </div>
        <div class="metric-card" :style="{ color: data.failedRate > 5 ? 'var(--danger)' : 'var(--success)' }">
          <div class="label">失败率</div>
          <div class="value">{{ data.failedRate }}%</div>
          <div class="extra">失败 {{ data.failed }} 次</div>
        </div>
        <div class="metric-card" style="color: var(--warning)">
          <div class="label">平均耗时</div>
          <div class="value">{{ data.avgDuration }}<span style="font-size: 14px">ms</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">请求明细（前 100 条）</div>
        <table class="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>用户</th>
              <th>方法</th>
              <th>URL</th>
              <th>状态码</th>
              <th>耗时</th>
              <th>结果</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, i) in data.list" :key="i">
              <td class="text-dim">{{ fmtTime(item.time) }}</td>
              <td>{{ item.userId || '--' }}</td>
              <td><span class="badge" :class="item.request.method === 'GET' ? 'success' : 'warning'">{{ item.request.method }}</span></td>
              <td class="text-ellipsis" style="max-width: 320px" :title="item.request.url">{{ item.request.url }}</td>
              <td>
                <span class="badge" :class="item.request.status >= 200 && item.request.status < 400 ? 'success' : 'danger'">
                  {{ item.request.status }}
                </span>
              </td>
              <td>{{ item.request.duration }}ms</td>
              <td>
                <span class="badge" :class="item.success ? 'success' : 'danger'">{{ item.success ? '成功' : '失败' }}</span>
                <span v-if="item.request.errorMessage" class="text-dim" style="margin-left: 6px">{{ item.request.errorMessage }}</span>
              </td>
            </tr>
            <tr v-if="data.list.length === 0">
              <td colspan="7"><div class="empty">暂无请求数据</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
