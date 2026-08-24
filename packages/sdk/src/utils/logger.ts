/** 内部日志工具 */
import type { MonitorOptions } from '../types';

const PREFIX = '[monitor]';

export function debug(logger: Pick<MonitorOptions, 'debug'> | undefined, ...args: unknown[]): void {
  if (logger?.debug && typeof console !== 'undefined') {
    console.debug(PREFIX, ...args);
  }
}

export function info(...args: unknown[]): void {
  if (typeof console !== 'undefined') {
    console.info(PREFIX, ...args);
  }
}

export function warn(...args: unknown[]): void {
  if (typeof console !== 'undefined') {
    console.warn(PREFIX, ...args);
  }
}

export function error(...args: unknown[]): void {
  if (typeof console !== 'undefined') {
    console.error(PREFIX, ...args);
  }
}
