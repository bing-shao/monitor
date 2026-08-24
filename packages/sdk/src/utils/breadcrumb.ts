/** 用户行为栈：记录操作轨迹，错误时随错误一起上报 */
import type { BreadcrumbData } from '../types';
import { debug } from './logger';
import type { MonitorOptions } from '../types';

export class Breadcrumb {
  private stack: BreadcrumbData[] = [];
  private limit: number;

  constructor(limit = 30) {
    this.limit = limit;
  }

  /** 记录一条行为 */
  push(data: BreadcrumbData): void {
    if (this.stack.length >= this.limit) {
      this.stack.shift();
    }
    this.stack.push({
      ...data,
      time: data.time || Date.now(),
      pageUrl: data.pageUrl || (typeof location !== 'undefined' ? location.href : ''),
    });
  }

  /** 获取行为栈副本 */
  get(): BreadcrumbData[] {
    return this.stack.slice();
  }

  /** 清空行为栈 */
  clear(): void {
    this.stack = [];
  }
}

/** 便捷构造一条行为记录 */
export function makeBreadcrumb(
  options: MonitorOptions,
  data: { type: BreadcrumbData['type']; message: string; data?: Record<string, unknown> }
): BreadcrumbData {
  debug(options, 'breadcrumb:', data);
  return {
    type: data.type,
    message: data.message,
    data: data.data,
    pageUrl: typeof location !== 'undefined' ? location.href : '',
    time: Date.now(),
  };
}
