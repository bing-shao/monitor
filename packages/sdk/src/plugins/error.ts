/**
 * 错误监控插件：
 * - JS 运行时错误（window.onerror）
 * - Promise 未捕获错误（unhandledrejection）
 * - 资源加载错误（捕获阶段监听 error 事件，排除 window 错误）
 * - 支持 ignoreErrors 配置过滤
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType } from '../types';

export class ErrorPlugin implements Plugin {
  name = 'error';

  private onError?: (event: ErrorEvent) => void;
  private onRejection?: (event: PromiseRejectionEvent) => void;
  private onResourceError?: (event: Event) => void;
  private ctx?: PluginContext;

  setup(ctx: PluginContext): void {
    this.ctx = ctx;

    // 1. JS 运行时错误
    this.onError = (event: ErrorEvent): void => {
      const { message, filename, lineno, colno, error } = event;
      if (this.isIgnored(message)) return;
      ctx.report({
        type: ReportType.JS_ERROR,
        message,
        filename,
        lineNo: lineno,
        colNo: colno,
        stack: error?.stack,
        error: {
          name: error?.name,
          message,
        },
      });
    };
    window.addEventListener('error', this.onError);

    // 2. Promise 错误
    this.onRejection = (event: PromiseRejectionEvent): void => {
      const reason = event.reason;
      let message = 'Unhandled Promise Rejection';
      let stack: string | undefined;
      if (reason instanceof Error) {
        message = reason.message;
        stack = reason.stack;
      } else if (reason !== null && reason !== undefined) {
        try {
          message = JSON.stringify(reason);
        } catch {
          message = String(reason);
        }
      }
      if (this.isIgnored(message)) return;
      ctx.report({
        type: ReportType.PROMISE_ERROR,
        message,
        stack,
        rejection: message,
      });
    };
    window.addEventListener('unhandledrejection', this.onRejection);

    // 3. 资源加载错误（捕获阶段：img / script / link / audio / video）
    this.onResourceError = (event: Event): void => {
      const target = event.target as (HTMLElement & { src?: string; href?: string }) | null;
      // window 上的 error 事件（JS 错误）走 onError，这里只处理资源元素
      if (!target || !(target instanceof HTMLElement)) return;
      const tagName = target.tagName.toLowerCase();
      if (!['img', 'script', 'link', 'audio', 'video', 'iframe'].includes(tagName)) return;
      const sourceUrl = target.src || target.href || '';
      ctx.report({
        type: ReportType.RESOURCE_ERROR,
        message: `${tagName} 资源加载失败`,
        tagName,
        sourceUrl,
      });
    };
    window.addEventListener('error', this.onResourceError, true);
  }

  /** 命中忽略规则则返回 true */
  private isIgnored(message: string): boolean {
    const rules = this.ctx?.getOptions().ignoreErrors;
    if (!rules || rules.length === 0) return false;
    return rules.some((rule) => {
      if (rule instanceof RegExp) return rule.test(message);
      return message.includes(rule);
    });
  }

  destroy(): void {
    if (this.onError) window.removeEventListener('error', this.onError);
    if (this.onRejection) window.removeEventListener('unhandledrejection', this.onRejection);
    if (this.onResourceError) window.removeEventListener('error', this.onResourceError, true);
  }
}
