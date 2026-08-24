/**
 * 上报队列：批量合并上报，减少请求次数。
 * - 队列满 batchSize 条立即上报
 * - 每 flushInterval 毫秒定时清空一次
 * - 上报失败的进入重试缓存，下次上报时合并发送
 */
import type { ReportData } from '../types';
import { Transport } from './transport';
import { debug } from '../utils/logger';

export class Queue {
  private queue: ReportData[] = [];
  private transport: Transport;
  private batchSize: number;
  private flushInterval: number;
  private timer: number | null = null;
  /** 重试计数（key 用 time+type+seq，避免从 localStorage 反序列化后对象引用失效） */
  private retryTimes: Map<string, number> = new Map();
  private debugEnabled: boolean;
  /** 手动暂停（页面隐藏时暂停上报） */
  paused = false;

  constructor(
    transport: Transport,
    opts: { batchSize: number; flushInterval: number; debug: boolean }
  ) {
    this.transport = transport;
    this.batchSize = opts.batchSize;
    this.flushInterval = opts.flushInterval;
    this.debugEnabled = opts.debug;
    transport.setHooks(
      (d) => this.onSuccess(d),
      (d) => this.onFail(d)
    );
  }

  /** 入队 */
  push(data: ReportData): void {
    this.queue.push(data);
    debug({ debug: this.debugEnabled }, `queue push，当前 ${this.queue.length} 条`);
    if (this.queue.length >= this.batchSize) {
      this.flush();
    }
  }

  /** 开始定时上报 */
  start(): void {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.flush(), this.flushInterval);
  }

  /** 停止定时器 */
  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  /** 立即清空队列上报 */
  flush(): void {
    if (this.paused) return;
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.batchSize);
    // 合并本地缓存中的待重试数据
    const pending = this.transport.getPending();
    const all = batch.concat(pending);
    this.transport.send(all, this.debugEnabled);
  }

  /** 数据唯一 key（time + type + seq），序列化往返后仍稳定 */
  private keyOf(data: ReportData): string {
    return `${data.time}-${data.type}-${data.seq ?? ''}`;
  }

  /** 上报成功回调 */
  private onSuccess(data: ReportData): void {
    this.transport.removePending([data]);
    this.retryTimes.delete(this.keyOf(data));
  }

  /** 上报失败回调：记录重试次数，超过上限丢弃 */
  private onFail(data: ReportData): void {
    const key = this.keyOf(data);
    const times = this.retryTimes.get(key) || 0;
    if (times >= this.transport.getRetryLimit()) {
      this.transport.removePending([data]);
      this.retryTimes.delete(key);
      debug({ debug: this.debugEnabled }, `丢弃上报失败数据`, data);
      return;
    }
    this.retryTimes.set(key, times + 1);
  }

  get size(): number {
    return this.queue.length;
  }
}
