<script setup lang="ts">
import { ref, onMounted, computed, onBeforeUnmount } from 'vue';
import { api, type OverviewData } from '../api';
import EChart from '../components/EChart.vue';
import type { EChartsOption } from 'echarts';

const data = ref<OverviewData | null>(null);
const loading = ref(true);
const error = ref('');
let timer: number | undefined;

async function load() {
  try {
    data.value = await api.overview();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  timer = window.setInterval(load, 10000);
});

onBeforeUnmount(() => window.clearInterval(timer));

const trendOption = computed<EChartsOption>(() => ({
  backgroundColor: 'transparent',
  tooltip: { trigger: 'axis', backgroundColor: '#1e2740', borderColor: '#26314d', textStyle: { color: '#d7e0f0' } },
  grid: { left: 40, right: 20, top: 20, bottom: 30 },
  xAxis: {
    type: 'category',
    data: data.value?.trend.map((t) => `${t.hour}:00`) || [],
    axisLine: { lineStyle: { color: '#26314d' } },
    axisLabel: { color: '#8a97b5' },
  },
  yAxis: {
    type: 'value',
    axisLine: { show: false },
    splitLine: { lineStyle: { color: '#1e2740' } },
    axisLabel: { color: '#8a97b5' },
  },
  series: [
    {
      name: '错误数',
      type: 'line',
      smooth: true,
      symbol: 'circle',
      symbolSize: 6,
      data: data.value?.trend.map((t) => t.count) || [],
      itemStyle: { color: '#ef4444' },
      lineStyle: { width: 2 },
      areaStyle: {
        color: {
          type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(239,68,68,0.3)' },
            { offset: 1, color: 'rgba(239,68,68,0)' },
          ],
        },
      },
    },
  ],
}));

const browserOption = computed<EChartsOption>(() => ({
  backgroundColor: 'transparent',
  tooltip: { trigger: 'item', backgroundColor: '#1e2740', borderColor: '#26314d', textStyle: { color: '#d7e0f0' } },
  legend: { bottom: 0, textStyle: { color: '#8a97b5' } },
  series: [
    {
      name: '浏览器',
      type: 'pie',
      radius: ['45%', '70%'],
      center: ['50%', '45%'],
      label: { color: '#8a97b5', formatter: '{b}: {d}%' },
      data: Object.entries(data.value?.browserDist || {}).map(([name, value]) => ({ name, value })),
      itemStyle: { borderColor: '#171e2e', borderWidth: 2 },
    },
  ],
}));

const typeOption = computed<EChartsOption>(() => {
  const typeMap: Record<string, { label: string; color: string }> = {
    page_view: { label: '页面访问', color: '#3b82f6' },
    js_error: { label: 'JS错误', color: '#ef4444' },
    promise_error: { label: 'Promise错误', color: '#f97316' },
    resource_error: { label: '资源错误', color: '#f59e0b' },
    vue_error: { label: 'Vue错误', color: '#ec4899' },
    white_screen: { label: '白屏', color: '#a78bfa' },
    performance: { label: '性能', color: '#22c55e' },
    behavior: { label: '行为', color: '#14b8a6' },
    request: { label: '请求', color: '#06b6d4' },
  };
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'item', backgroundColor: '#1e2740', borderColor: '#26314d', textStyle: { color: '#d7e0f0' } },
    legend: { bottom: 0, textStyle: { color: '#8a97b5' } },
    series: [
      {
        name: '数据类型',
        type: 'pie',
        radius: ['35%', '65%'],
        center: ['50%', '45%'],
        label: { color: '#8a97b5', formatter: '{b}: {d}%' },
        data: Object.entries(data.value?.typeDist || {}).map(([type, value]) => ({
          name: typeMap[type]?.label || type,
          value,
          itemStyle: { color: typeMap[type]?.color },
        })),
        itemStyle: { borderColor: '#171e2e', borderWidth: 2 },
      },
    ],
  };
});
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>监控总览</h2>
        <div class="sub">近 24 小时核心数据 · 每 10s 自动刷新</div>
      </div>
      <div class="row gap-8" v-if="!loading">
        <span class="badge" v-if="data">接收数据 {{ data.total }} 条</span>
        <span class="badge danger" v-if="data && data.unresolvedErrors > 0">
          待处理错误 {{ data.unresolvedErrors }}
        </span>
      </div>
    </div>

    <div v-if="error" class="card">
      <div class="text-danger">无法连接数据服务：{{ error }}</div>
      <div class="sub mt-16">
        请先启动数据接收服务：<code>npm run dev:server</code>（http://localhost:3001）
      </div>
    </div>

    <template v-else-if="data">
      <div class="metric-grid">
        <div class="metric-card" style="color: var(--danger)">
          <div class="label">错误总数</div>
          <div class="value">{{ data.totalErrors }}</div>
          <div class="extra">未处理 {{ data.unresolvedErrors }}</div>
        </div>
        <div class="metric-card" style="color: var(--primary)">
          <div class="label">页面访问 (PV)</div>
          <div class="value">{{ data.pageViews }}</div>
          <div class="extra">占比 {{ Math.round((data.pageViews / Math.max(data.total, 1)) * 100) }}%</div>
        </div>
        <div class="metric-card" style="color: var(--success)">
          <div class="label">请求总数</div>
          <div class="value">{{ data.requestCount }}</div>
          <div class="extra">失败 {{ data.requestFailedCount }}</div>
        </div>
        <div class="metric-card" style="color: var(--purple)">
          <div class="label">LCP 均值</div>
          <div class="value">{{ data.perfAvg.lcp || '--' }}<span style="font-size: 14px">ms</span></div>
          <div class="extra">FCP {{ data.perfAvg.fcp || '--' }}ms · TTFB {{ data.perfAvg.ttfb || '--' }}ms</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">近 24 小时错误趋势</div>
        <EChart :option="trendOption" height="260px" />
      </div>

      <div class="grid-2 mt-16">
        <div class="card">
          <div class="card-title">浏览器分布</div>
          <EChart :option="browserOption" height="260px" />
        </div>
        <div class="card">
          <div class="card-title">数据类型分布</div>
          <EChart :option="typeOption" height="260px" />
        </div>
      </div>
    </template>

    <div v-else class="card">
      <div class="empty">加载中…</div>
    </div>
  </div>
</template>
