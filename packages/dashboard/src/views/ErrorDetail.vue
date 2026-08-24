<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, type ErrorItem } from '../api';

const route = useRoute();
const router = useRouter();
const detail = ref<ErrorItem | null>(null);
const loading = ref(true);
const error = ref('');

const typeLabel: Record<string, { text: string; cls: string }> = {
  js_error: { text: 'JS错误', cls: 'danger' },
  promise_error: { text: 'Promise错误', cls: 'warning' },
  resource_error: { text: '资源错误', cls: 'warning' },
  vue_error: { text: 'Vue错误', cls: 'danger' },
  white_screen: { text: '白屏', cls: 'danger' },
};

onMounted(async () => {
  try {
    detail.value = await api.errorDetail(String(route.params.id));
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
});

function resolve() {
  if (!detail.value) return;
  api.resolveError(detail.value._id).then(() => {
    detail.value!.resolved = true;
  });
}

function fmtTime(t?: number) {
  if (!t) return '--';
  return new Date(t).toLocaleString('zh-CN', { hour12: false });
}
</script>

<template>
  <div>
    <div class="page-header">
      <div class="row gap-12">
        <button class="btn" @click="router.back()">← 返回</button>
        <h2>错误详情</h2>
      </div>
      <button v-if="detail && !detail.resolved" class="btn btn-primary" @click="resolve">标记为已处理</button>
    </div>

    <div v-if="loading" class="card"><div class="empty">加载中…</div></div>
    <div v-else-if="error" class="card"><div class="text-danger">{{ error }}</div></div>
    <div v-else-if="detail" class="grid-2">
      <!-- 基本信息 -->
      <div class="card">
        <div class="card-title">
          <span>错误信息</span>
          <span class="badge" :class="typeLabel[detail.type]?.cls || 'dim'">{{ typeLabel[detail.type]?.text || detail.type }}</span>
        </div>
        <table class="table">
          <tbody>
            <tr><td style="width: 90px">消息</td><td style="color: var(--danger)">{{ detail.message }}</td></tr>
            <tr><td>页面</td><td class="text-ellipsis" :title="detail.pageUrl">{{ detail.pageUrl }}</td></tr>
            <tr><td>用户</td><td>{{ detail.userId || '--' }}</td></tr>
            <tr><td>时间</td><td>{{ fmtTime(detail.time) }}</td></tr>
            <tr v-if="detail.filename"><td>文件</td><td class="text-ellipsis" :title="detail.filename">{{ detail.filename }}</td></tr>
            <tr v-if="detail.lineNo !== undefined"><td>位置</td><td>第 {{ detail.lineNo }} 行，第 {{ detail.colNo }} 列</td></tr>
            <tr v-if="detail.tagName"><td>资源</td><td>&lt;{{ detail.tagName }}&gt; {{ detail.sourceUrl }}</td></tr>
            <tr v-if="detail.componentName"><td>组件</td><td>{{ detail.componentName }}</td></tr>
            <tr v-if="detail.info"><td>生命周期</td><td>{{ detail.info }}</td></tr>
            <tr><td>状态</td><td>
              <span class="badge" :class="detail.resolved ? 'success' : 'danger'">{{ detail.resolved ? '已处理' : '未处理' }}</span>
            </td></tr>
          </tbody>
        </table>
      </div>

      <!-- 设备信息 -->
      <div class="card">
        <div class="card-title">设备信息</div>
        <table class="table">
          <tbody>
            <tr><td style="width: 90px">浏览器</td><td>{{ detail.device?.browser }} {{ detail.device?.browserVersion }}</td></tr>
            <tr><td>系统</td><td>{{ detail.device?.os }} {{ detail.device?.osVersion }}</td></tr>
            <tr><td>设备</td><td>{{ detail.device?.deviceType }}</td></tr>
            <tr><td>分辨率</td><td>{{ detail.device?.screen }}</td></tr>
            <tr><td>视口</td><td>{{ detail.device?.viewport }}</td></tr>
            <tr><td>语言</td><td>{{ detail.device?.language }}</td></tr>
            <tr><td>网络</td><td>{{ detail.device?.networkType || '--' }}</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 堆栈 -->
    <div v-if="detail && detail.stack" class="card mt-16">
      <div class="card-title">错误堆栈</div>
      <pre class="stack">{{ detail.stack }}</pre>
    </div>

    <!-- 行为栈 -->
    <div v-if="detail && detail.breadcrumbs?.length" class="card mt-16">
      <div class="card-title">用户行为栈（错误发生前的操作轨迹）</div>
      <div class="timeline">
        <div v-for="(b, i) in detail.breadcrumbs" :key="i" class="timeline-item">
          <div class="t-time">{{ fmtTime(b.time) }}</div>
          <div class="t-msg">{{ b.message }}</div>
          <div class="t-time text-dim">{{ b.pageUrl }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
