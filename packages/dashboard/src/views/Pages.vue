<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { api, type PageItem } from '../api';
import EChart from '../components/EChart.vue';
import type { EChartsOption } from 'echarts';

const pages = ref<PageItem[]>([]);
const error = ref('');

onMounted(async () => {
  try {
    pages.value = await api.pages();
  } catch (e) {
    error.value = (e as Error).message;
  }
});

const chartOption = computed<EChartsOption>(() => {
  const top = pages.value.slice(0, 15);
  return {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: '#1e2740', borderColor: '#26314d', textStyle: { color: '#d7e0f0' } },
    legend: { textStyle: { color: '#8a97b5' } },
    grid: { left: 40, right: 40, top: 40, bottom: 80 },
    xAxis: {
      type: 'category',
      data: top.map((p) => p.pageUrl.replace(/^https?:\/\//, '').slice(0, 28)),
      axisLine: { lineStyle: { color: '#26314d' } },
      axisLabel: { color: '#8a97b5', rotate: 30 },
    },
    yAxis: { type: 'value', splitLine: { lineStyle: { color: '#1e2740' } }, axisLabel: { color: '#8a97b5' } },
    series: [
      { name: '访问量', type: 'bar', data: top.map((p) => p.count), itemStyle: { color: '#3b82f6', borderRadius: [4, 4, 0, 0] }, barWidth: 20 },
      { name: '错误数', type: 'bar', data: top.map((p) => p.errors), itemStyle: { color: '#ef4444', borderRadius: [4, 4, 0, 0] }, barWidth: 20 },
    ],
  };
});
</script>

<template>
  <div>
    <div class="page-header">
      <div>
        <h2>页面分析</h2>
        <div class="sub">页面访问量、错误量分布</div>
      </div>
    </div>

    <div v-if="error" class="card"><div class="text-danger">{{ error }}</div></div>

    <template v-else>
      <div class="card">
        <div class="card-title">页面访问 TOP 15</div>
        <EChart :option="chartOption" height="360px" />
      </div>

      <div class="card mt-16">
        <div class="card-title">页面明细（{{ pages.length }}）</div>
        <table class="table">
          <thead>
            <tr><th>页面</th><th>访问量</th><th>错误数</th><th>错误率</th></tr>
          </thead>
          <tbody>
            <tr v-for="p in pages" :key="p.pageUrl">
              <td class="text-ellipsis" style="max-width: 480px" :title="p.pageUrl">{{ p.pageUrl }}</td>
              <td>{{ p.count }}</td>
              <td>
                <span :class="p.errors > 0 ? 'text-danger' : 'text-dim'">{{ p.errors }}</span>
              </td>
              <td>
                <span class="badge" :class="p.count ? (p.errors / p.count > 0.05 ? 'danger' : 'success') : 'dim'">
                  {{ p.count ? Math.round((p.errors / p.count) * 1000) / 10 + '%' : '--' }}
                </span>
              </td>
            </tr>
            <tr v-if="pages.length === 0">
              <td colspan="4"><div class="empty">暂无页面数据</div></td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
