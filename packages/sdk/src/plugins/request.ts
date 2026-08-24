/**
 * 网络请求监控插件：
 * - 拦截 XMLHttpRequest（open / send）
 * - 拦截 fetch（含错误与超时判断）
 * - 支持 ignoreUrls 配置过滤（忽略自身上报地址）
 */
import type { Plugin, PluginContext, RequestRecord } from '../types';
import { ReportType, RequestMethod, BehaviorType } from '../types';

export class RequestPlugin implements Plugin {
  name = 'request';

  private ctx?: PluginContext;
  private originalXhrOpen?: XMLHttpRequest['open'];
  private originalXhrSend?: XMLHttpRequest['send'];
  private originalFetch?: typeof window.fetch;

  setup(ctx: PluginContext): void {
    this.ctx = ctx;
    this.patchXhr();
    this.patchFetch();
  }

  /** 是否需要忽略该请求 */
  private isIgnored(url: string): boolean {
    const rules = this.ctx?.getOptions().ignoreUrls;
    if (!rules || rules.length === 0) return false;
    return rules.some((rule) => {
      if (rule instanceof RegExp) return rule.test(url);
      return url.includes(rule);
    });
  }

  /** 拦截 XMLHttpRequest */
  private patchXhr(): void {
    const plugin = this;
    this.originalXhrOpen = XMLHttpRequest.prototype.open;
    this.originalXhrSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (this: XMLHttpRequest & { __monitorData?: { method: string; url: string; startTime: number } }, method: string, url: string | URL, ...args: unknown[]) {
      const urlStr = String(url);
      this.__monitorData = { method, url: urlStr, startTime: performance.now() };
      return (plugin.originalXhrOpen!.apply as (t: XMLHttpRequest, a: unknown[]) => unknown)(this, [method, url, ...args]);
    };

    XMLHttpRequest.prototype.send = function (this: XMLHttpRequest & { __monitorData?: { method: string; url: string; startTime: number } }, ...args: unknown[]) {
      const data = this.__monitorData;
      if (data) {
        this.addEventListener('loadend', () => {
          if (plugin.isIgnored(data.url)) return;
          const duration = Math.round(performance.now() - data.startTime);
          const record: RequestRecord = {
            method: (data.method || 'GET').toUpperCase(),
            url: data.url,
            duration,
            status: this.status,
            success: this.status >= 200 && this.status < 400,
            responseSize: this.response ? this.response.length : undefined,
            errorMessage: this.status === 0 ? '网络错误/跨域拦截' : undefined,
          };
          plugin.report(record);
        });
      }
      return plugin.originalXhrSend!.apply(this, args as Parameters<XMLHttpRequest['send']>);
    };
  }

  /** 拦截 fetch */
  private patchFetch(): void {
    const plugin = this;
    this.originalFetch = window.fetch;
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const startTime = performance.now();
      const method = ((init?.method || (input instanceof Request ? input.method : 'GET')) as string).toUpperCase();
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      return plugin.originalFetch!.call(this, input, init).then(
        (response) => {
          plugin.trackFetchResult({ method, url, duration: performance.now() - startTime, status: response.status, size: response.headers.get('content-length') });
          return response;
        },
        (err: Error) => {
          plugin.trackFetchResult({
            method,
            url,
            duration: performance.now() - startTime,
            status: 0,
            success: false,
            errorMessage: err?.message || 'fetch 请求失败',
          });
          throw err;
        }
      );
    };
  }

  private trackFetchResult(partial: {
    method: string;
    url: string;
    duration: number;
    status: number;
    size?: string | null;
    success?: boolean;
    errorMessage?: string;
  }): void {
    if (this.isIgnored(partial.url)) return;
    const record: RequestRecord = {
      method: partial.method as RequestMethod,
      url: partial.url,
      duration: Math.round(partial.duration),
      status: partial.status,
      success: partial.success ?? (partial.status >= 200 && partial.status < 400),
      responseSize: partial.size ? Number(partial.size) : undefined,
      errorMessage: partial.errorMessage,
    };
    this.report(record);
  }

  /** 上报请求记录 */
  private report(record: RequestRecord): void {
    this.ctx?.addBreadcrumb({
      type: BehaviorType.REQUEST,
      message: `${record.method} ${record.url}`,
      pageUrl: typeof location !== 'undefined' ? location.href : '',
      time: Date.now(),
      data: { status: record.status, duration: record.duration, success: record.success },
    });
    this.ctx?.report({
      type: ReportType.REQUEST,
      request: record,
      success: record.success,
    });
  }

  destroy(): void {
    if (this.originalXhrOpen) XMLHttpRequest.prototype.open = this.originalXhrOpen;
    if (this.originalXhrSend) XMLHttpRequest.prototype.send = this.originalXhrSend;
    if (this.originalFetch) window.fetch = this.originalFetch;
  }
}
