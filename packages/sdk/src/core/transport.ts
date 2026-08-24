/**
 * 数据上报层：
 * 1. 优先 sendBeacon（页面卸载也能可靠送达）
 * 2. 降级 XMLHttpRequest（POST）
 * 3. 失败数据本地缓存，下次重试
 */
import type { ReportData } from '../types';
import { debug, warn } from '../utils/logger';

const STORAGE_KEY = '__monitor_pending__';

type SuccessCb = (data: ReportData) => void;
type FailCb = (data: ReportData) => void;

export class Transport {
  private reportUrl: string;
  private transport: 'beacon' | 'xhr';
  private retryLimit = 3;
  private onSuccess?: SuccessCb;
  private onFail?: FailCb;

  constructor(reportUrl: string, transport: 'beacon' | 'xhr' = 'beacon') {
    this.reportUrl = reportUrl;
    this.transport = transport;
  }

  setHooks(onSuccess?: SuccessCb, onFail?: FailCb): void {
    this.onSuccess = onSuccess;
    this.onFail = onFail;
  }

  /** 发送一批数据 */
  send(batch: ReportData[], debugEnabled = false): void {
    if (batch.length === 0) return;
    const payload = JSON.stringify(batch);
    debug({ debug: debugEnabled }, `transport send ${batch.length} 条`, payload);

    if (this.transport === 'beacon' && this.sendByBeacon(payload)) {
      batch.forEach((d) => this.onSuccess?.(d));
      return;
    }
    this.sendByXhr(payload, batch);
  }

  private sendByBeacon(payload: string): boolean {
    try {
      if (typeof navigator === 'undefined' || !navigator.sendBeacon) return false;
      return navigator.sendBeacon(this.reportUrl, new Blob([payload], { type: 'application/json' }));
    } catch (e) {
      warn('sendBeacon 失败，降级 xhr', e);
      return false;
    }
  }

  private sendByXhr(payload: string, batch: ReportData[]): void {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', this.reportUrl, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('X-Monitor-Agent', 'frontend-monitor-sdk');
      xhr.onreadystatechange = () => {
        if (xhr.readyState === 4) {
          if (xhr.status >= 200 && xhr.status < 300) {
            batch.forEach((d) => this.onSuccess?.(d));
          } else {
            this.retry(batch);
          }
        }
      };
      xhr.onerror = () => this.retry(batch);
      xhr.send(payload);
    } catch (e) {
      warn('xhr 上报异常', e);
      this.retry(batch);
    }
  }

  /** 重试：写入本地缓存，等待下次 flush 时重新上报 */
  private retry(batch: ReportData[]): void {
    batch.forEach((d) => {
      this.onFail?.(d);
    });
    this.persistPending(batch);
  }

  /** 读取未上报成功的数据 */
  getPending(): ReportData[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const list = JSON.parse(raw) as ReportData[];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  /** 持久化待重试数据 */
  private persistPending(batch: ReportData[]): void {
    try {
      const pending = this.getPending();
      const next = pending.concat(batch).slice(-100); // 最多保留 100 条，防止无限膨胀
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* localStorage 不可用（隐私模式等）时静默忽略 */
    }
  }

  /** 上报成功 / 重试入队后，从本地缓存清除对应数据 */
  removePending(batch: ReportData[]): void {
    try {
      const pending = this.getPending();
      const ids = new Set(batch.map((d) => d.time + (d.type as string)));
      const next = pending.filter((d) => !ids.has(d.time + (d.type as string)));
      if (next.length === 0) {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      /* ignore */
    }
  }

  /** 上报失败重试计数（在 Monitor 侧维护） */
  getRetryLimit(): number {
    return this.retryLimit;
  }
}
