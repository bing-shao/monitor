/** 管理端 API 封装（代理到 server，见 vite.config.ts） */
const BASE = '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`请求失败: ${res.status} ${path}`);
  }
  const json = (await res.json()) as { code: number; data?: T; message?: string };
  if (json.code !== 0) {
    throw new Error(json.message || '接口错误');
  }
  return json.data as T;
}

export const api = {
  overview: () => request<OverviewData>('/api/overview'),
  errors: (params: { page?: number; pageSize?: number; keyword?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.keyword) q.set('keyword', params.keyword);
    return request<ErrorListData>(`/api/errors?${q.toString()}`);
  },
  errorDetail: (id: string) => request<ErrorItem>(`/api/errors/${encodeURIComponent(id)}`),
  resolveError: (id: string) =>
    request<{ ok: boolean }>(`/api/errors/${encodeURIComponent(id)}/resolve`, { method: 'POST' }),
  performance: () => request<PerformanceData>('/api/performance'),
  users: () => request<UserItem[]>('/api/users'),
  userBehaviors: (userId: string) => request<BehaviorItem[]>(`/api/users/${encodeURIComponent(userId)}/behaviors`),
  pages: () => request<PageItem[]>('/api/pages'),
  requests: () => request<RequestSummary>('/api/requests'),
};

// ---- 类型定义（与 server 返回结构一致） ----
export interface OverviewData {
  total: number;
  totalErrors: number;
  unresolvedErrors: number;
  pageViews: number;
  requestCount: number;
  requestFailedCount: number;
  trend: Array<{ hour: string; count: number }>;
  perfAvg: Record<string, number>;
  browserDist: Record<string, number>;
  typeDist: Record<string, number>;
}

export interface BreadcrumbItem {
  type: string;
  message: string;
  pageUrl: string;
  time: number;
  data?: Record<string, unknown>;
}

export interface ErrorItem {
  _id: string;
  type: string;
  appId: string;
  userId?: string;
  time: number;
  pageUrl: string;
  message?: string;
  stack?: string;
  filename?: string;
  lineNo?: number;
  colNo?: number;
  tagName?: string;
  sourceUrl?: string;
  componentName?: string;
  device?: {
    browser: string;
    browserVersion?: string;
    os: string;
    osVersion?: string;
    deviceType: string;
    screen?: string;
    viewport?: string;
    language?: string;
    networkType?: string;
  };
  breadcrumbs?: BreadcrumbItem[];
  resolved?: boolean;
  [key: string]: unknown;
}

export interface ErrorListData {
  list: ErrorItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PerformanceData {
  stat: Record<string, { count: number; avg: number; max: number; p50: number }>;
  samples: Array<{ time: number; userId?: string; pageUrl: string; metrics?: Array<{ name: string; value: number }> }>;
}

export interface UserItem {
  id: string;
  count: number;
  lastTime: number;
  browser: string;
  os: string;
}

export interface BehaviorItem {
  type: string;
  userId?: string;
  time: number;
  pageUrl: string;
  message?: string;
  event?: string;
  data?: Record<string, unknown>;
  request?: { method: string; url: string; duration: number; status: number; success?: boolean };
}

export interface PageItem {
  pageUrl: string;
  count: number;
  errors: number;
}

export interface RequestSummary {
  total: number;
  failed: number;
  failedRate: number;
  avgDuration: number;
  list: Array<{
    time: number;
    userId?: string;
    success: boolean;
    request: { method: string; url: string; duration: number; status: number; errorMessage?: string };
  }>;
}
