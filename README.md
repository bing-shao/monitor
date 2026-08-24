# Frontend Monitor 前端监控系统

一个完整的、开箱即用的前端监控解决方案：

- **`packages/sdk`** — 监控核心 SDK（**Vue3 + TypeScript + Rollup** 打包），提供错误 / 性能 / 行为 / 请求 / 白屏 / Vue 集成监控与批量上报
- **`packages/dashboard`** — 管理端（Vue3 + TypeScript + Vite），可视化查看监控数据
- **`packages/server`** — 零依赖数据接收服务（Node 原生 http + 内存存储），供本地演示
- **`packages/demo`** — SDK 接入示例页面，一键触发各类监控场景

## 架构

```
┌──────────────┐   上报(batch/beacon)   ┌─────────────────┐   REST API   ┌─────────────────┐
│   业务前端    │ ────────────────────▶ │   server:3001   │ ───────────▶ │  dashboard:5173 │
│ (接入 SDK)    │                       │  /report 接收    │              │  Vue3 管理端      │
└──────────────┘                       └─────────────────┘              └─────────────────┘
```

## SDK 功能

| 模块 | 说明 |
| --- | --- |
| 错误监控 | JS 运行时错误、Promise 未捕获、资源加载失败、Vue 组件错误 |
| 性能监控 | TTFB / FP / FCP / LCP / CLS / INP / 加载耗时，资源耗时聚合 |
| 行为监控 | 点击、输入、路由变化、页面 PV |
| 请求监控 | XHR / fetch 拦截，耗时、状态码、失败率 |
| 白屏检测 | 多采样点 DOM 检测 |
| 数据上报 | 批量队列 + `sendBeacon` 优先 + XHR 降级 + 失败本地缓存重试 |
| 附加能力 | 用户行为栈（错误时携带）、采样率、忽略规则、插件化、设备/UA 解析 |

## 快速开始

```bash
# 1. 安装依赖（根目录，npm workspaces 会安装全部子包）
npm install

# 2. 构建 SDK（demo 引用其产物）
npm run build:sdk

# 3. 启动数据接收服务（终端 1）
npm run dev:server

# 4. 启动管理端（终端 2）
npm run dev:dashboard

# 5. 启动 demo 示例页（终端 3）
npm run dev:demo
```

访问：

| 服务 | 地址 |
| --- | --- |
| 管理端 | http://localhost:5173 |
| Demo 页面 | http://localhost:5174 |
| 数据接收服务 | http://localhost:3001/report |

打开 Demo 页面点击按钮触发错误，再到管理端查看实时数据。

## SDK 接入方式

### 方式一：npm 包

```bash
npm install @monitor/sdk
```

### 方式二：CDN / UMD

```html
<script src="./dist/index.umd.min.js"></script>
<script>
  MonitorSDK.init({ appId: 'web-main', reportUrl: '/report' });
</script>
```

### 初始化（Vue3 应用）

```ts
import { createApp } from 'vue';
import Monitor from '@monitor/sdk';

const app = createApp(App);

Monitor.init({
  appId: 'web-main',                  // 必填：应用标识
  reportUrl: '/report',               // 必填：上报地址
  userId: getUser().id,               // 用户标识
  vue: app,                           // 可选：自动接入 Vue 错误监听
  release: '1.4.2',
  environment: 'production',
  debug: false,
  // 可选配置
  sampleRate: 1,                      // 采样率 0-1
  batchSize: 10,                      // 队列满多少条立即上报
  flushInterval: 5000,                // 定时上报间隔
  ignoreErrors: [/^Script error/],    // 忽略指定错误
  ignoreUrls: [/localhost:3001/],     // 忽略指定请求
});

app.mount('#app');
```

### 常用 API

```ts
const monitor = Monitor.init({ appId: 'x', reportUrl: '/report' });

monitor.setUser({ id: 'u_1001', name: '张三' });   // 设置用户
monitor.captureError('手动错误');                   // 手动上报错误
monitor.track('purchase', { amount: 99 });          // 自定义事件
monitor.addBreadcrumb({ type: 'custom', message: 'xxx' }); // 手动加行为
monitor.setEnabled(false);                           // 暂停上报
monitor.destroy();                                   // 销毁
```

### 自定义插件

```ts
import Monitor, { type Plugin } from '@monitor/sdk';

const myPlugin: Plugin = {
  name: 'my-plugin',
  setup(ctx) {
    // ctx.report / ctx.addBreadcrumb / ctx.getOptions()
    window.addEventListener('my-event', () => {
      ctx.report({ type: 'behavior', event: 'my-event' });
    });
  },
};

Monitor.init({ appId: 'x', reportUrl: '/report', plugins: [myPlugin] });
```

## SDK 打包产物

```bash
npm run build:sdk
```

| 文件 | 格式 | 用途 |
| --- | --- | --- |
| `dist/index.esm.js` | ESM | 现代打包器（webpack / vite） |
| `dist/index.cjs.js` | CJS | Node / 旧打包器 |
| `dist/index.umd.js` | UMD | 浏览器 script 直接引入（全局 `MonitorSDK`） |
| `dist/index.umd.min.js` | UMD 压缩 | 生产 CDN |
| `dist/types/index.d.ts` | 类型声明 | TypeScript |

## 目录结构

```
monitor/
├── packages/
│   ├── sdk/                    # 监控 SDK（Rollup + TS）
│   │   ├── src/
│   │   │   ├── index.ts        # 入口：Monitor.init() 单例
│   │   │   ├── core/           # monitor / transport / queue
│   │   │   ├── plugins/        # error / performance / behavior / request / whiteScreen / vue
│   │   │   ├── utils/          # browser / breadcrumb / logger
│   │   │   └── types/          # 类型定义
│   │   └── rollup.config.mjs
│   ├── server/                 # 数据接收服务（Node 原生 http）
│   │   └── src/                # index / store / seed / types
│   ├── dashboard/              # Vue3 管理端
│   │   └── src/
│   │       ├── views/          # overview / errors / performance / users / network / pages
│   │       ├── components/     # EChart 封装
│   │       └── api/            # 请求层
│   └── demo/                   # SDK 接入示例
└── tsconfig.base.json
```

## 生产化建议

- **存储**：`server` 当前为内存存储（重启丢失），生产可替换为 ClickHouse / ElasticSearch / MongoDB
- **鉴权**：管理端 API 需增加登录鉴权
- **上报域名**：生产环境建议独立上报域名（如 `monitor.example.com`），并在 SDK `ignoreUrls` 中忽略自身
- **SourceMap**：错误堆栈可配合 sourcemap 做还原定位
- **扩展**：SDK 采用插件化架构，可编写自定义插件接入业务自定义事件
