<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { api, type PerformanceData } from '../api';
import EChart from '../components/EChart.vue';
import type { EChartsOption } from 'echarts';

const data = ref<PerformanceData | null>(null);
const error = ref('');
const loading = ref(true);

const metricMeta: Record<string, { label: string; unit: string; good: number; bad: number }> = {
  ttfb: { label: 'TTFB', unit: 'ms', good: 800, bad: 1800 },
  fp: { label: 'FP', unit: 'ms', good: 1000, bad: 2500 },
  fcp: { label: 'FCP', unit: 'ms', good: 1800, bad: 3000 },
  lcp: { label: 'LCP', unit: 'ms', good: 2500, bad: 4000 },
  cls: { label: 'CLS', unit: '', good: 0.1, bad: 0.25 },
  inp: { label: 'INP', unit: 'ms', good: 200, bad: 500 },
  load: { label: '页面加载', unit: 'ms', good: 3000, bad: 5000 },
};

onMounted(async () => {
  try {
    data.value = await api.performance();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
});

const barOption = computed<EChartsOption>(() => {
  const stat = data.value?.stat || {};
  const names = Object.keys(stat).filter((k) => k in metricMeta);
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', backgroundColor: '#1e2740', borderColor: '#26314d', textStyle: { color: '#d7e0f0' } },
    legend: { textStyle: { color: '#8a97b5' }, top: 0 },
    grid: { left: 50, right: 20, top: 40, bottom: 30 },
    xAxis: {
      type: 'category',
      data: names.map((n) => metricMeta[n].label),
      axisLine: { lineStyle: { color: '#26314d' } },
      axisLabel: { color: '#8a97b5' },
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: '#1e2740' } },
      axisLabel: { color: '#8a97b5' },
    },
    series: [
      {
        name: '均值',
        type: 'bar',
        data: names.map((n) => stat[n].avg),
        itemStyle: { color: '#3b82f6', borderRadius: [4, 4, 0, 0] },
        barWidth: 24,
      },
      {
        name: 'P50',
        type: 'bar',
        data: names.map((n) => stat[n].p50),
        itemStyle: { color: '#22c55e', borderRadius: [4, 4, 0, 0] },
        barWidth: 24,
      },
      {
        name: '最大',
        type: 'bar',
        data: names.map((n) => stat[n].max),
        itemStyle: { color: '#f59e0b', borderRadius: [4, 4, 0, 0] },
        barWidth: 24,
      },
    ],
  };
});

function ratingOf(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const meta = metricMeta[name];
  if (!meta) return 'good';
  if (value <= meta.good) return 'good';
  if (value <= meta.bad) return 'needs-improvement';
  return 'poor';
}
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>性能监控</h2>
        <div class="sub">Web Vitals 核心指标与资源性能统计</div>
      </div>
    </div>

    <div v-if="error" class="card"><div class="text-danger">{{ error }}</div></div>

    <template v-else-if="data">
      <div class="metric-grid">
        <div v-for="(meta, name) in metricMeta" :key="name" class="metric-card"
          :style="{ color: ratingOf(name, data.stat[name]?.avg) === 'good' ? 'var(--success)' : ratingOf(name, data.stat[name]?.avg) === 'poor' ? 'var(--danger)' : 'var(--warning)' }">
          <div class="label">{{ meta.label }}（{{ meta.unit || '分数' }}）</div>
          <div class="value">{{ data.stat[name]?.avg ?? '--' }}</div>
          <div class="extra">采样 {{ data.stat[name]?.count || 0 }} · P50 {{ data.stat[name]?.p50 ?? '--' }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-title">指标对比（均值 / P50 / 最大值）</div>
        <EChart :option="barOption" height="300px" />
      </div>

      <div class="card mt-16">
        <div class="card-title">最新采样明细（前 100 条）</div>
        <table class="table">
          <thead>
            <tr>
              <th>时间</th>
              <th>用户</th>
              <th>页面</th>
              <th>LCP</th>
              <th>FCP</th>
              <th>CLS</th>
              <th>INP</th>
              <th>TTFB</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(s, i) in data.samples" :key="i">
              <td class="text-dim">{{ new Date(s.time).toLocaleString('zh-CN', { hour12: false }) }}</td>
              <td>{{ s.userId || '--' }}</td>
              <td class="text-ellipsis" style="max-width: 260px" :title="s.pageUrl">{{ s.pageUrl }}</td>
              <td>{{ s.metrics?.find((m) => m.name === 'lcp')?.value ?? '--' }}</td>
              <td>{{ s.metrics?.find((m) => m.name === 'fcp')?.value ?? '--' }}</td>
              <td>{{ s.metrics?.find((m) => m.name === 'cls')?.value ?? '--' }}</td>
              <td>{{ s.metrics?.find((m) => m.name === 'inp')?.value ?? '--' }}</td>
              <td>{{ s.metrics?.find((m) => m.name === 'ttfb')?.value ?? '--' }}</td>
            </tr>
            <tr v-if="data.samples.length === 0">
              <td colspan="8"><div class="empty">暂无性能数据</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <div v-else-if="loading" class="card"><div class="empty">加载中…</div></div>
  </div>
</template>
