/**
 * 前端监控 SDK 类型定义
 */

/** 上报数据类型 */
export enum ReportType {
  /** JS 运行时错误 */
  JS_ERROR = 'js_error',
  /** Promise 未捕获错误 */
  PROMISE_ERROR = 'promise_error',
  /** 资源加载错误 */
  RESOURCE_ERROR = 'resource_error',
  /** Vue 组件错误 */
  VUE_ERROR = 'vue_error',
  /** React 组件错误 */
  REACT_ERROR = 'react_error',
  /** 页面性能指标 */
  PERFORMANCE = 'performance',
  /** 用户行为 */
  BEHAVIOR = 'behavior',
  /** 网络请求 */
  REQUEST = 'request',
  /** 页面访问 PV */
  PAGE_VIEW = 'page_view',
  /** 白屏检测 */
  WHITE_SCREEN = 'white_screen',
}

/** 行为类型 */
export enum BehaviorType {
  CLICK = 'click',
  INPUT = 'input',
  NAVIGATE = 'navigate',
  REQUEST = 'request',
  CUSTOM = 'custom',
}

/** 网络请求类型 */
export enum RequestMethod {
  GET = 'GET',
  POST = 'POST',
  PUT = 'PUT',
  DELETE = 'DELETE',
  PATCH = 'PATCH',
  HEAD = 'HEAD',
  OPTIONS = 'OPTIONS',
}

/** 用户行为记录 */
export interface BreadcrumbData {
  type: BehaviorType;
  /** 行为内容描述 */
  message: string;
  /** 页面 URL */
  pageUrl: string;
  /** 行为发生时间 */
  time: number;
  /** 扩展数据 */
  data?: Record<string, unknown>;
}

/** 设备信息 */
export interface DeviceInfo {
  /** 浏览器类型：Chrome / Safari / Firefox / Edge / IE / 微信内置 */
  browser: string;
  /** 浏览器版本 */
  browserVersion: string;
  /** 操作系统：iOS / Android / Windows / macOS / Linux */
  os: string;
  /** 操作系统版本 */
  osVersion: string;
  /** 设备类型：mobile / tablet / pc */
  deviceType: 'mobile' | 'tablet' | 'pc';
  /** 屏幕分辨率 */
  screen: string;
  /** 视口尺寸 */
  viewport: string;
  /** 语言 */
  language: string;
  /** 网络类型（移动端） */
  networkType?: string;
}

/** 错误信息详情 */
export interface ErrorDetail {
  /** 错误类型 */
  type: ReportType;
  /** 错误消息 */
  message: string;
  /** 错误堆栈 */
  stack?: string;
  /** 出错文件名 */
  filename?: string;
  /** 出错行号 */
  lineNo?: number;
  /** 出错列号 */
  colNo?: number;
  /** 未捕获 Promise 的原因（rejection 值序列化） */
  rejection?: string;
  /** 资源错误：标签类型 */
  tagName?: string;
  /** 资源错误：资源地址 */
  sourceUrl?: string;
  /** Vue 错误：组件名 */
  componentName?: string;
  /** React 错误：组件堆栈 */
  componentStack?: string;
  /** 用户行为栈 */
  breadcrumbs?: BreadcrumbData[];
}

/** 性能指标数据 */
export interface PerformanceMetric {
  /** 指标名：fp / fcp / lcp / cls / inp / ttfb / fmp / ... */
  name: string;
  /** 指标值（单位 ms，cls/inp 等见指标说明） */
  value: number;
}

/** 网络请求记录 */
export interface RequestRecord {
  /** 请求方式 */
  method: RequestMethod | string;
  /** 请求地址 */
  url: string;
  /** 请求耗时 ms */
  duration: number;
  /** HTTP 状态码 */
  status: number;
  /** 响应体大小（字节） */
  responseSize?: number;
  /** 请求是否成功 */
  success: boolean;
  /** 错误信息 */
  errorMessage?: string;
}

/** 用户信息 */
export interface UserInfo {
  id: string;
  name?: string;
  email?: string;
  [key: string]: unknown;
}

/** 上报的原始数据 */
export interface ReportData {
  /** 数据类型 */
  type: ReportType;
  /** 应用标识 */
  appId: string;
  /** 用户 id */
  userId?: string;
  /** 事件发生时间戳 */
  time: number;
  /** 页面地址 */
  pageUrl: string;
  /** 页面标题 */
  pageTitle?: string;
  /** 设备信息 */
  device: DeviceInfo;
  /** 上报序号（自动生成，用于去重 / 重试计数） */
  seq?: number;
  /** 发布版本 */
  release?: string;
  /** 环境 */
  environment?: string;
  /** 错误 / 请求 / 行为 等详情 */
  [key: string]: unknown;
}

/** 插件上下文：暴露给插件的核心能力 */
export interface PluginContext {
  /** 上报数据 */
  report: (data: Partial<ReportData> & { type: ReportType }) => void;
  /** 添加用户行为 */
  addBreadcrumb: (data: BreadcrumbData) => void;
  /** 获取当前行为栈 */
  getBreadcrumbs: () => BreadcrumbData[];
  /** 获取配置 */
  getOptions: () => Required<Pick<MonitorOptions, 'appId' | 'reportUrl'>> & MonitorOptions;
}

/** 监控插件 */
export interface Plugin {
  name: string;
  /** 插件初始化 */
  setup: (ctx: PluginContext) => void;
  /** 插件销毁（可选） */
  destroy?: () => void;
}

/** 监控配置 */
export interface MonitorOptions {
  /** 应用标识（必填） */
  appId: string;
  /** 上报服务地址（必填，接收端 POST /report） */
  reportUrl: string;
  /** 用户 id */
  userId?: string;
  /** 是否启用（默认 true） */
  enabled?: boolean;
  /** 自定义插件 */
  plugins?: Plugin[];
  /** 用户行为栈最大条数（默认 30） */
  breadcrumbLimit?: number;
  /** 队列达到多少条立即上报（默认 10） */
  batchSize?: number;
  /** 定时上报间隔 ms（默认 5000） */
  flushInterval?: number;
  /** 采样率 0-1（默认 1） */
  sampleRate?: number;
  /** 需要忽略的错误消息（支持正则/字符串） */
  ignoreErrors?: Array<string | RegExp>;
  /** 需要忽略的请求 url（支持正则/字符串） */
  ignoreUrls?: Array<string | RegExp>;
  /** 上报方式：beacon / xhr（默认 beacon，失败自动降级 xhr） */
  transport?: 'beacon' | 'xhr';
  /** 发布版本 */
  release?: string;
  /** 运行环境 */
  environment?: string;
  /** 前端框架类型：vue / react（可选，自动接入对应框架的错误监听） */
  framework?: 'vue' | 'react';
  /** Vue 应用实例（可选，framework 为 vue 时自动接入 Vue 错误监听；兼容旧用法直接传 vue） */
  vue?: unknown;
  /** 是否监控性能指标（默认 true） */
  performance?: boolean;
  /** 是否监控白屏（默认 true） */
  whiteScreen?: boolean;
  /** 是否监控用户行为（默认 true） */
  behavior?: boolean;
  /** 是否监控网络请求（默认 true） */
  request?: boolean;
  /** 是否监控错误（默认 true） */
  error?: boolean;
  /** 调试模式：控制台输出日志（默认 false） */
  debug?: boolean;
}
