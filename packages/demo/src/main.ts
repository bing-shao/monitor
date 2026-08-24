/**
 * SDK 接入示例：
 * 展示完整初始化方式，并演示各种监控场景的触发。
 */
import { createApp, defineComponent, h } from 'vue';
import Monitor from '@monitor/sdk';

// 1. 初始化监控 SDK
const monitor = Monitor.init({
  appId: 'demo-app',
  reportUrl: 'http://localhost:3001/report',
  userId: `demo-user-${Math.floor(Math.random() * 100)}`,
  debug: true,          // 打开控制台日志，便于观察上报过程
  environment: 'dev',
  release: '0.1.0',
  // ignoreUrls: [/localhost:3001/],  // 如需忽略自身上报请求
});

const logEl = document.getElementById('log') as HTMLDivElement;
function log(msg: string): void {
  logEl.textContent = `[${new Date().toLocaleTimeString()}] ${msg}\n` + logEl.textContent;
}

function bind(id: string, fn: () => void): void {
  document.getElementById(id)?.addEventListener('click', fn);
}

// 2. 各类监控场景演示
bind('btn-js-error', () => {
  log('已触发 JS 运行时错误');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).notDefinedVariable.method();
});

bind('btn-promise', () => {
  log('已触发 Promise 拒绝');
  Promise.reject(new Error('订单数据加载失败 (demo)'));
});

bind('btn-resource', () => {
  log('已触发资源加载失败');
  const img = new Image();
  img.src = 'https://cdn.example.com/not-exist-image.png';
  document.body.appendChild(img);
});

bind('btn-request-fail', () => {
  log('已触发 404 请求');
  fetch('/api/demo-not-found').then((r) => {
    log(`请求返回状态码 ${r.status}`);
  });
});

bind('btn-track', () => {
  log('已上报自定义事件');
  monitor.track('demo_event', { source: 'demo-page', button: 'btn-track' });
});

bind('btn-report', () => {
  log('已手动上报一条错误');
  monitor.captureError('手动上报的错误 (demo)', { operator: 'tester' });
});

bind('btn-white', () => {
  log('已清空页面内容（用于白屏检测）');
  document.body.innerHTML = '<div style="height:100vh"></div>';
});

// 3. Vue 错误演示（监听全局错误）
bind('btn-vue-error', () => {
  log('已触发 Vue 组件错误');
  mountBrokenVue();
});

function mountBrokenVue(): void {
  const Broken = defineComponent({
    name: 'BrokenComponent',
    setup() {
      // 渲染时访问未定义属性触发错误
      const value = (undefined as unknown as { a: { b: number } }).a.b;
      return () => h('div', String(value));
    },
  });
  const el = document.createElement('div');
  document.body.appendChild(el);
  const app = createApp(Broken);
  app.config.errorHandler = (err) => {
    log(`Vue errorHandler 捕获: ${(err as Error).message}`);
  };
  app.mount(el);
}

// 4. 定时生成模拟浏览数据（让管理端图表更生动）
setInterval(() => {
  fetch('/api/products')
    .then((r) => r.json())
    .catch(() => undefined);
}, 5000);

log('SDK 初始化完成，请打开管理端 http://localhost:5173 查看数据');

// 5. 供控制台调试：window.__monitor = monitor
// @ts-expect-error 调试用
window.__monitor = monitor;
