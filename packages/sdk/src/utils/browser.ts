/** 浏览器 / 设备信息解析 */
import type { DeviceInfo } from '../types';

interface ParsedUA {
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  deviceType: 'mobile' | 'tablet' | 'pc';
}

/** 正则顺序很重要：先匹配更具体的（微信、Edg、OPR 等） */
const BROWSER_RULES: Array<[RegExp, string, (m: RegExpMatchArray) => string]> = [
  [/MicroMessenger/i, '微信内置浏览器', () => ''],
  [/Edg\/([\d.]+)/, 'Edge', (m) => m[1]],
  [/OPR\/([\d.]+)/, 'Opera', (m) => m[1]],
  [/Chrome\/([\d.]+)/, 'Chrome', (m) => m[1]],
  [/Safari\/([\d.]+)/, 'Safari', (m) => m[1]],
  [/Firefox\/([\d.]+)/, 'Firefox', (m) => m[1]],
  [/MSIE\s([\d.]+)/, 'IE', (m) => m[1]],
  [/rv:([\d.]+)\)\s*Gecko/, 'IE', (m) => m[1]],
  [/Trident\/.*rv:([\d.]+)/, 'IE', (m) => m[1]],
];

const OS_RULES: Array<[RegExp, string, (m: RegExpMatchArray) => string]> = [
  [/iPhone OS ([\d_]+)/, 'iOS', (m) => m[1].replace(/_/g, '.')],
  [/iPad; CPU OS ([\d_]+)/, 'iOS', (m) => m[1].replace(/_/g, '.')],
  [/Android ([\d.]+)/, 'Android', (m) => m[1]],
  [/Windows NT ([\d.]+)/, 'Windows', (m) => ({ '5.0': '2000', '5.1': 'XP', '6.0': 'Vista', '6.1': '7', '6.2': '8', '6.3': '8.1', '10.0': '10' } as Record<string, string>)[m[1]] || m[1]],
  [/Mac OS X ([\d_]+)/, 'macOS', (m) => m[1].replace(/_/g, '.')],
  [/Linux/, 'Linux', () => ''],
  [/X11/, 'Linux', () => ''],
];

function parseUA(ua: string): ParsedUA {
  let browser = 'Unknown';
  let browserVersion = '';
  let os = 'Unknown';
  let osVersion = '';
  let deviceType: 'mobile' | 'tablet' | 'pc' = 'pc';

  for (const [re, name, getVersion] of BROWSER_RULES) {
    const m = ua.match(re);
    if (m) {
      browser = name;
      browserVersion = getVersion(m);
      break;
    }
  }
  for (const [re, name, getVersion] of OS_RULES) {
    const m = ua.match(re);
    if (m) {
      os = name;
      osVersion = getVersion(m);
      break;
    }
  }
  if (/iPad|Tablet|PlayBook/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/Mobile|iPhone|Android/i.test(ua)) {
    deviceType = 'mobile';
  }
  return { browser, browserVersion, os, osVersion, deviceType };
}

/** 获取网络类型（依赖 navigator.connection，可能缺失） */
function getNetworkType(): string | undefined {
  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string };
  };
  return nav.connection?.effectiveType;
}

/** 获取设备信息 */
export function getDeviceInfo(): DeviceInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const { browser, browserVersion, os, osVersion, deviceType } = parseUA(ua);
  return {
    browser,
    browserVersion,
    os,
    osVersion,
    deviceType,
    screen: typeof window !== 'undefined' ? `${window.screen.width}x${window.screen.height}` : '',
    viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : '',
    language: typeof navigator !== 'undefined' ? navigator.language : '',
    networkType: getNetworkType(),
  };
}

/** 生成唯一 id（简单实现，够用即可） */
export function generateId(prefix = 'm'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 序列化任意值，避免循环引用导致的报错 */
export function safeStringify(value: unknown): string {
  try {
    if (value instanceof Error) {
      return value.message;
    }
    const seen = new WeakSet<object>();
    return JSON.stringify(value, (_key, val) => {
      if (typeof val === 'object' && val !== null) {
        if (seen.has(val)) {
          return '[Circular]';
        }
        seen.add(val);
      }
      if (typeof val === 'bigint') {
        return val.toString();
      }
      return val;
    });
  } catch {
    return String(value);
  }
}
