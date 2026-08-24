/**
 * 前端监控核心类：
 * - 配置管理 / 采样率控制
 * - 插件注册与调度
 * - 数据上报入口
 * - 用户行为栈管理
 */
import type {
  MonitorOptions,
  ReportData,
  Plugin,
  PluginContext,
  BreadcrumbData,
  UserInfo,
} from '../types';
import { ReportType } from '../types';
import { Transport } from './transport';
import { Queue } from './queue';
import { Breadcrumb } from '../utils/breadcrumb';
import { getDeviceInfo, safeStringify } from '../utils/browser';
import { debug, info, warn, error as logError } from '../utils/logger';
import { ErrorPlugin } from '../plugins/error';
import { PerformancePlugin } from '../plugins/performance';
import { BehaviorPlugin } from '../plugins/behavior';
import { RequestPlugin } from '../plugins/request';
import { WhiteScreenPlugin } from '../plugins/whiteScreen';
import { VuePlugin } from '../plugins/vue';
import { ReactPlugin } from '../plugins/react';

const DEFAULT_OPTIONS: Partial<MonitorOptions> = {
  enabled: true,
  breadcrumbLimit: 30,
  batchSize: 10,
  flushInterval: 5000,
  sampleRate: 1,
  transport: 'beacon',
  performance: true,
  whiteScreen: true,
  behavior: true,
  request: true,
  error: true,
  debug: false,
};

export class Monitor {
  private options: MonitorOptions;
  private plugins: Plugin[] = [];
  private breadcrumb: Breadcrumb;
  private transport: Transport;
  private queue: Queue;
  private device: ReturnType<typeof getDeviceInfo>;
  private user: UserInfo | null = null;
  private reportSeq = 0;

  constructor(options: MonitorOptions) {
    if (!options.appId) {
      throw new Error('[monitor] appId 为必填项');
    }
    if (!options.reportUrl) {
      throw new Error('[monitor] reportUrl 为必填项');
    }
    this.options = { ...DEFAULT_OPTIONS, ...options } as MonitorOptions;
    this.device = getDeviceInfo();
    this.breadcrumb = new Breadcrumb(this.options.breadcrumbLimit);
    this.transport = new Transport(this.options.reportUrl, this.options.transport);
    this.queue = new Queue(this.transport, {
      batchSize: this.options.batchSize!,
      flushInterval: this.options.flushInterval!,
      debug: this.options.debug!,
    });

    // 页面隐藏时暂停上报，可见时恢复并清空
    document.addEventListener('visibilitychange', () => {
      this.queue.paused = document.visibilityState === 'hidden';
      if (document.visibilityState === 'visible') {
        this.queue.flush();
      }
    });

    // 页面关闭前尽力上报
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.queue.flush(), true);
      window.addEventListener('beforeunload', () => this.queue.flush(), true);
    }

    if (this.options.userId) {
      this.setUser(this.options.userId);
    }

    this.registerBuiltInPlugins();
    this.options.plugins?.forEach((p) => this.use(p));
  }

  /** 注册内置插件（通过配置开关控制） */
  private registerBuiltInPlugins(): void {
    if (this.options.error !== false) this.use(new ErrorPlugin());
    if (this.options.performance !== false) this.use(new PerformancePlugin());
    if (this.options.behavior !== false) this.use(new BehaviorPlugin());
    if (this.options.request !== false) this.use(new RequestPlugin());
    if (this.options.whiteScreen !== false) this.use(new WhiteScreenPlugin());
    // 框架错误监听：framework 显式声明，或兼容旧用法直接传 vue 实例
    if (this.options.framework === 'react') {
      this.use(new ReactPlugin());
    }
    if (this.options.vue || this.options.framework === 'vue') {
      this.use(new VuePlugin(this.options.vue));
    }
  }

  /** 注册插件 */
  use(plugin: Plugin): void {
    if (this.plugins.some((p) => p.name === plugin.name)) {
      warn(`插件 ${plugin.name} 已注册，忽略重复注册`);
      return;
    }
    this.plugins.push(plugin);
    const ctx = this.createContext();
    try {
      plugin.setup(ctx);
      info(`插件 ${plugin.name} 初始化完成`);
    } catch (e) {
      logError(`插件 ${plugin.name} 初始化失败`, e);
    }
  }

  /** 卸载插件 */
  unuse(name: string): void {
    const idx = this.plugins.findIndex((p) => p.name === name);
    if (idx === -1) return;
    const [plugin] = this.plugins.splice(idx, 1);
    plugin.destroy?.();
  }

  /** 创建插件上下文 */
  private createContext(): PluginContext {
    return {
      report: (data) => this.report(data),
      addBreadcrumb: (data) => this.addBreadcrumb(data),
      getBreadcrumbs: () => this.breadcrumb.get(),
      getOptions: () => this.options,
    };
  }

  /** 是否被采样（0-1 概率） */
  private sampled(): boolean {
    const rate = this.options.sampleRate ?? 1;
    return rate >= 1 || Math.random() < rate;
  }

  /**
   * 上报数据（统一入口，所有插件与业务方都通过它上报）
   */
  report(data: Partial<ReportData> & { type: ReportType }): void {
    if (!this.options.enabled) return;
    if (!this.sampled()) return;

    const base: ReportData = {
      ...data,
      type: data.type,
      appId: this.options.appId,
      userId: this.user?.id,
      time: Date.now(),
      pageUrl: typeof location !== 'undefined' ? location.href : '',
      pageTitle: typeof document !== 'undefined' ? document.title : '',
      device: this.device,
      release: this.options.release,
      environment: this.options.environment,
      // 错误类数据自动携带行为栈
      breadcrumbs: this.breadcrumb.get(),
      seq: ++this.reportSeq,
    };
    this.queue.push(base);
    debug(this.options, 'report:', base);
  }

  /** 添加一条用户行为 */
  addBreadcrumb(data: BreadcrumbData): void {
    this.breadcrumb.push(data);
  }

  /** 获取行为栈 */
  getBreadcrumbs(): BreadcrumbData[] {
    return this.breadcrumb.get();
  }

  /** 设置 / 切换用户 */
  setUser(user: UserInfo | string): void {
    this.user = typeof user === 'string' ? { id: user } : user;
  }

  /** 获取当前用户 */
  getUser(): UserInfo | null {
    return this.user;
  }

  /** 手动上报一条错误 */
  captureError(error: Error | string, extra?: Record<string, unknown>): void {
    const message = typeof error === 'string' ? error : error.message;
    const stack = typeof error === 'string' ? undefined : error.stack;
    this.report({
      type: ReportType.JS_ERROR,
      message,
      stack,
      extra,
    });
  }

  /** 手动上报一条自定义事件 */
  track(event: string, data?: Record<string, unknown>): void {
    this.report({
      type: ReportType.BEHAVIOR,
      event,
      data,
    });
  }

  /** 切换是否上报 */
  setEnabled(enabled: boolean): void {
    this.options.enabled = enabled;
  }

  /** 清理：停止定时器、卸载插件、清理监听 */
  destroy(): void {
    this.queue.stop();
    this.queue.flush();
    this.plugins.forEach((p) => p.destroy?.());
    this.plugins = [];
    info('monitor destroyed');
  }

  /** 序列化辅助（导出供外部使用） */
  static safeStringify = safeStringify;
}

export default Monitor;
