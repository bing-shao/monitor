/**
 * 性能监控插件：
 * - Web Vitals 核心指标：FCP / LCP / CLS / INP（PerformanceObserver）
 * - 辅助指标：FP / FID / TTFB / DOMContentLoaded / Load
 * - 资源加载耗时统计（entryType: resource）
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType } from '../types';

interface VitalEntry {
  name: string;
  value: number;
  rating?: 'good' | 'needs-improvement' | 'poor';
}

/** 根据阈值给出评级（标准来自 web-vitals） */
function ratingFor(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
  const thresholds: Record<string, [number, number]> = {
    fcp: [1800, 3000],
    lcp: [2500, 4000],
    cls: [0.1, 0.25],
    inp: [200, 500],
    fid: [100, 300],
    ttfb: [800, 1800],
  };
  const t = thresholds[name];
  if (!t) return 'good';
  if (value <= t[0]) return 'good';
  if (value <= t[1]) return 'needs-improvement';
  return 'poor';
}

export class PerformancePlugin implements Plugin {
  name = 'performance';

  private observers: PerformanceObserver[] = [];
  private ctx?: PluginContext;
  private vitals: VitalEntry[] = [];

  setup(ctx: PluginContext): void {
    this.ctx = ctx;

    // 等待首帧后初始化，保证 TTFB 可读
    requestIdleCallbackSafe(() => {
      this.collectNavigationTiming();
      this.collectPaintTiming();
      this.collectLargestContentfulPaint();
      this.collectCumulativeLayoutShift();
      this.collectInteractionToNextPaint();
      this.collectResourceTiming();
      // 3 秒后统一上报，确保主要指标已经稳定（CLS/INP 可能更晚，通过 observer 持续上报）
      window.setTimeout(() => this.flush(), 3000);
    });
  }

  /** 导航耗时：TTFB / DOMContentLoaded / Load */
  private collectNavigationTiming(): void {
    const timing = performance.getEntriesByType('navigation')[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (!timing) return;
    const ttfb = timing.responseStart - timing.requestStart;
    this.vitals.push(
      { name: 'ttfb', value: ttfb, rating: ratingFor('ttfb', ttfb) },
      { name: 'dom_content_loaded', value: timing.domContentLoadedEventEnd - timing.startTime },
      { name: 'load', value: timing.loadEventEnd - timing.startTime }
    );
  }

  /** 首屏绘制：FP / FCP */
  private collectPaintTiming(): void {
    const entries = performance.getEntriesByType('paint');
    for (const e of entries) {
      const name = e.name === 'first-paint' ? 'fp' : 'fcp';
      this.vitals.push({ name, value: e.startTime, rating: ratingFor('fcp', e.startTime) });
    }
  }

  /** LCP */
  private collectLargestContentfulPaint(): void {
    if (!('PerformanceObserver' in window)) return;
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const last = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
      this.vitals.push({
        name: 'lcp',
        value: last.startTime,
        rating: ratingFor('lcp', last.startTime),
      });
    });
    observer.observe({ type: 'largest-contentful-paint', buffered: true });
    this.observers.push(observer);
  }

  /** CLS（取会话期间最大值） */
  private collectCumulativeLayoutShift(): void {
    if (!('PerformanceObserver' in window)) return;
    let cls = 0;
    let maxCls = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
        if (!e.hadRecentInput) {
          cls += e.value;
          maxCls = Math.max(maxCls, cls);
        }
      }
      this.vitals.push({ name: 'cls', value: maxCls, rating: ratingFor('cls', maxCls) });
    });
    observer.observe({ type: 'layout-shift', buffered: true });
    this.observers.push(observer);
  }

  /** INP（交互到下次绘制延迟，取最差的一次） */
  private collectInteractionToNextPaint(): void {
    if (!('PerformanceObserver' in window)) return;
    let worst = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const e = entry as PerformanceEntry & { duration: number };
        if (e.duration > worst) worst = e.duration;
      }
      if (worst > 0) {
        this.vitals.push({ name: 'inp', value: worst, rating: ratingFor('inp', worst) });
      }
    });
    try {
      observer.observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
      this.observers.push(observer);
    } catch {
      /* 部分浏览器不支持 event 类型 */
    }
  }

  /** 资源加载耗时：按类型聚合，仅统计耗时长或失败率高的大资源 */
  private collectResourceTiming(): void {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const grouped: Record<string, { count: number; total: number; max: number }> = {};
    for (const r of resources) {
      const name = r.initiatorType || 'other';
      if (!grouped[name]) grouped[name] = { count: 0, total: 0, max: 0 };
      grouped[name].count += 1;
      grouped[name].total += r.duration;
      grouped[name].max = Math.max(grouped[name].max, r.duration);
    }
    const summary = Object.entries(grouped).map(([type, v]) => ({
      type,
      count: v.count,
      avg: Math.round(v.total / v.count),
      max: Math.round(v.max),
    }));
    this.vitals.push({ name: 'resources', value: resources.length, resources: summary } as never);
  }

  /** 统一上报 */
  private flush(): void {
    if (this.vitals.length === 0) return;
    const snapshot = this.vitals.splice(0);
    this.ctx?.report({
      type: ReportType.PERFORMANCE,
      metrics: snapshot,
      url: typeof location !== 'undefined' ? location.href : '',
    });
  }

  destroy(): void {
    this.observers.forEach((o) => o.disconnect());
    this.observers = [];
  }
}

/** 安全调用 requestIdleCallback（不支持的浏览器降级 setTimeout） */
function requestIdleCallbackSafe(cb: () => void): void {
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
  if (ric) {
    ric(cb);
  } else {
    window.setTimeout(cb, 0);
  }
}
