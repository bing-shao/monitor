/**
 * 演示数据生成器：启动时写入一批模拟监控数据，
 * 便于未接入 SDK 时管理端也能看到效果。
 */
import type { ReportData } from './types';
import { Store } from './store';

const BROWSERS = [
  { browser: 'Chrome', browserVersion: '126.0', os: 'macOS', osVersion: '14.5', deviceType: 'pc' },
  { browser: 'Chrome', browserVersion: '125.0', os: 'Windows', osVersion: '11', deviceType: 'pc' },
  { browser: 'Safari', browserVersion: '17.4', os: 'iOS', osVersion: '17.4', deviceType: 'mobile' },
  { browser: 'Edge', browserVersion: '125.0', os: 'Windows', osVersion: '10', deviceType: 'pc' },
  { browser: 'Firefox', browserVersion: '127.0', os: 'Linux', osVersion: '', deviceType: 'pc' },
  { browser: '微信内置浏览器', browserVersion: '8.0.49', os: 'Android', osVersion: '14', deviceType: 'mobile' },
];

const PAGES = [
  { url: 'https://demo.example.com/', title: '首页' },
  { url: 'https://demo.example.com/product/1001', title: '商品详情' },
  { url: 'https://demo.example.com/cart', title: '购物车' },
  { url: 'https://demo.example.com/order/confirm', title: '订单确认' },
  { url: 'https://demo.example.com/user/profile', title: '个人中心' },
  { url: 'https://demo.example.com/search?q=vue', title: '搜索结果' },
];

const MESSAGES = [
  { message: "Cannot read properties of undefined (reading 'name')", filename: 'https://demo.example.com/assets/chunk-3f2a1c.js' },
  { message: 'TypeError: this.items.filter is not a function', filename: 'https://demo.example.com/assets/chunk-8b0d2e.js' },
  { message: 'ReferenceError: handleClick is not defined', filename: 'https://demo.example.com/assets/main.js' },
  { message: 'Network request failed', filename: 'https://demo.example.com/api/order/create' },
  { message: "Cannot read properties of null (reading 'style')", filename: 'https://demo.example.com/assets/chunk-a91c4f.js' },
];

const API_URLS = ['/api/products', '/api/order/list', '/api/user/info', '/api/cart/detail', '/api/coupon/check'];

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeDevice(): ReportData['device'] {
  const b = rand(BROWSERS);
  return {
    browser: b.browser,
    browserVersion: b.browserVersion,
    os: b.os,
    osVersion: b.osVersion,
    deviceType: b.deviceType as 'mobile' | 'tablet' | 'pc',
    screen: b.deviceType === 'pc' ? '1920x1080' : '390x844',
    viewport: b.deviceType === 'pc' ? '1440x900' : '375x812',
    language: 'zh-CN',
    networkType: b.deviceType === 'mobile' ? '4g' : undefined,
  };
}

export function seed(store: Store): void {
  const now = Date.now();
  const list: ReportData[] = [];
  const users = ['u_1001', 'u_1002', 'u_1003', 'u_1004', 'u_1005'];

  // 最近 24 小时，每小时生成 20-50 条事件
  for (let hour = 23; hour >= 0; hour--) {
    const hourStart = now - hour * 60 * 60 * 1000;
    const count = randInt(20, 50);
    for (let i = 0; i < count; i++) {
      const time = hourStart + randInt(0, 59) * 60 * 1000 + randInt(0, 59) * 1000;
      const page = rand(PAGES);
      const userId = rand(users);
      const device = makeDevice();
      const base = {
        appId: 'web-main',
        userId,
        time,
        pageUrl: page.url,
        pageTitle: page.title,
        device,
        environment: 'production',
        release: '1.4.2',
        seq: i,
      };

      const roll = Math.random();
      if (roll < 0.45) {
        // 页面访问
        list.push({ ...base, type: 'page_view', referrer: Math.random() < 0.6 ? 'https://www.baidu.com' : 'https://demo.example.com/' });
      } else if (roll < 0.6) {
        // 错误
        const err = rand(MESSAGES);
        const isResource = Math.random() < 0.3;
        list.push({
          ...base,
          type: isResource ? 'resource_error' : 'js_error',
          message: isResource ? 'img 资源加载失败' : err.message,
          filename: isResource ? 'https://cdn.example.com/banner/x3.jpg' : err.filename,
          stack: `TypeError: ${err.message}\n    at renderList (${err.filename}:82:15)\n    at mountComponent (vue.runtime.esm.js:4567:12)\n    at callWithErrorHandling (vue.runtime.esm.js:1836:5)`,
          breadcrumbs: [
            { type: 'navigate', message: `路由跳转：https://www.baidu.com → ${page.url}`, pageUrl: page.url, time: time - 3000 },
            { type: 'click', message: `点击 <button.btn-buy> 「立即购买」`, pageUrl: page.url, time: time - 1500 },
            { type: 'request', message: `GET /api/order/list`, pageUrl: page.url, time: time - 800, data: { status: 500, success: false } },
          ],
        });
      } else if (roll < 0.8) {
        // 请求
        const success = Math.random() < 0.85;
        const apiUrl = rand(API_URLS);
        const status = success ? 200 : (Math.random() < 0.5 ? 500 : 404);
        list.push({
          ...base,
          type: 'request',
          success,
          request: {
            method: Math.random() < 0.6 ? 'GET' : 'POST',
            url: `https://api.example.com${apiUrl}`,
            duration: success ? randInt(20, 800) : randInt(500, 3000),
            status,
            errorMessage: success ? undefined : status === 500 ? 'Internal Server Error' : 'Not Found',
          },
        });
      } else if (roll < 0.93) {
        // 性能
        list.push({
          ...base,
          type: 'performance',
          metrics: [
            { name: 'ttfb', value: randInt(120, 900) },
            { name: 'fp', value: randInt(200, 1200) },
            { name: 'fcp', value: randInt(400, 1800) },
            { name: 'lcp', value: randInt(800, 3500) },
            { name: 'cls', value: Math.round(Math.random() * 40) / 100 },
            { name: 'inp', value: randInt(80, 600) },
            { name: 'load', value: randInt(1000, 5000) },
          ],
        });
      } else {
        // 白屏
        list.push({
          ...base,
          type: 'white_screen',
          message: '检测到页面白屏',
          emptyPoints: randInt(4, 5),
          totalPoints: 5,
        });
      }
    }
  }

  store.write(list);
  console.log(`[seed] 已生成 ${list.length} 条演示数据`);
}
