/**
 * 前端监控 SDK 入口
 *
 * 用法：
 * ```ts
 * import Monitor from '@monitor/sdk';
 *
 * Monitor.init({
 *   appId: 'web-main',
 *   reportUrl: 'http://localhost:3001/report',
 *   vue: app,          // 可选：接入 Vue 错误监听
 *   debug: true,
 * });
 * ```
 */
import { Monitor } from './core/monitor';
import type { MonitorOptions } from './types';

// 单例
let instance: Monitor | null = null;

export class MonitorSDK {
  /** 初始化监控（重复调用返回已有实例） */
  static init(options: MonitorOptions): Monitor {
    if (instance) {
      return instance;
    }
    instance = new Monitor(options);
    return instance;
  }

  /** 获取单例实例 */
  static getInstance(): Monitor | null {
    return instance;
  }

  /** 销毁单例 */
  static destroy(): void {
    instance?.destroy();
    instance = null;
  }
}

export { Monitor };
export { ReportType, BehaviorType, RequestMethod } from './types';
export type {
  MonitorOptions,
  ReportData,
  Plugin,
  PluginContext,
  BreadcrumbData,
  DeviceInfo,
  ErrorDetail,
  PerformanceMetric,
  RequestRecord,
  UserInfo,
} from './types';

/** 兼容性默认导出：`import Monitor from '@monitor/sdk'` 或 UMD 全局 `MonitorSDK` */
export default MonitorSDK;
