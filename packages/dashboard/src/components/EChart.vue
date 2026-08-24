<script setup lang="ts">
/**
 * 轻量 ECharts 封装：传入 option 自动渲染与更新，自适应容器尺寸
 */
import * as echarts from 'echarts';
import { onMounted, onBeforeUnmount, ref, watch, type PropType } from 'vue';

const props = defineProps({
  option: {
    type: Object as PropType<echarts.EChartsOption>,
    required: true,
  },
  height: { type: String, default: '300px' },
});

const el = ref<HTMLDivElement>();
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

onMounted(() => {
  if (!el.value) return;
  chart = echarts.init(el.value);
  chart.setOption(props.option);
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(el.value);
});

watch(
  () => props.option,
  (opt) => chart?.setOption(opt, true),
  { deep: true }
);

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
});
</script>

<template>
  <div ref="el" :style="{ height, width: '100%' }"></div>
</template>
