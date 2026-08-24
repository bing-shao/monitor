/**
 * 监控数据接收与查询服务（零依赖，Node 原生 http）
 *
 * API：
 * - POST /report            接收 SDK 批量上报
 * - GET  /api/overview      总览统计
 * - GET  /api/errors        错误列表（分页）
 * - POST /api/errors/:id/resolve  标记错误已处理
 * - GET  /api/errors/:id    错误详情
 * - GET  /api/performance   性能数据
 * - GET  /api/users         用户列表
 * - GET  /api/users/:id/behaviors  用户行为
 * - GET  /api/pages         页面访问统计
 * - GET  /api/requests      请求监控
 * - GET  /api/health        健康检查
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { Store } from './store';
import { seed } from './seed';
import type { ReportData } from './types';

const PORT = Number(process.env.PORT || 3001);
const store = new Store();

// 启动时生成演示数据（可通过 SEED=0 关闭）
if (process.env.SEED !== '0') {
  seed(store);
}

/** CORS 头 */
function setCors(res: ServerResponse): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Monitor-Agent');
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  setCors(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

/** 读取请求体 */
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10 * 1024 * 1024) {
        reject(new Error('body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function getQuery(url: string): URLSearchParams {
  const u = new URL(url, `http://localhost:${PORT}`);
  return u.searchParams;
}

const server = createServer(async (req, res) => {
  const url = req.url || '/';
  const method = req.method || 'GET';
  const path = url.split('?')[0];

  // 健康检查
  if (path === '/api/health') {
    sendJson(res, 200, { ok: true, time: Date.now(), total: store.getData().length });
    return;
  }

  // 接收上报
  if (path === '/report' && method === 'POST') {
    try {
      const body = await readBody(req);
      const list = JSON.parse(body) as ReportData[];
      const count = Array.isArray(list) ? list.length : 0;
      if (Array.isArray(list)) {
        store.write(list);
      }
      sendJson(res, 200, { code: 0, count });
    } catch (e) {
      sendJson(res, 400, { code: 1, message: '数据格式错误', error: (e as Error).message });
    }
    return;
  }

  // 其余均为查询 API
  if (path.startsWith('/api/')) {
    // CORS 预检
    if (method === 'OPTIONS') {
      setCors(res);
      res.writeHead(204);
      res.end();
      return;
    }
    try {
      handleApi(path, req, res);
    } catch (e) {
      sendJson(res, 500, { code: 1, message: (e as Error).message });
    }
    return;
  }

  sendJson(res, 404, { code: 1, message: 'not found' });
});

function handleApi(path: string, req: IncomingMessage, res: ServerResponse): void {
  const q = getQuery(req.url || '');
  const num = (key: string, def: number) => {
    const v = Number(q.get(key));
    return Number.isFinite(v) ? v : def;
  };

  // 错误详情
  const errorDetailMatch = path.match(/^\/api\/errors\/([^/]+)$/);
  if (errorDetailMatch && !path.endsWith('/resolve')) {
    const found = store.getErrorById(errorDetailMatch[1]);
    if (found) {
      sendJson(res, 200, { code: 0, data: found });
    } else {
      sendJson(res, 404, { code: 1, message: 'error not found' });
    }
    return;
  }

  // 标记已处理
  const resolveMatch = path.match(/^\/api\/errors\/([^/]+)\/resolve$/);
  if (resolveMatch) {
    store.resolveError(resolveMatch[1]);
    sendJson(res, 200, { code: 0, ok: true });
    return;
  }

  switch (path) {
    case '/api/overview': {
      sendJson(res, 200, { code: 0, data: store.overview() });
      return;
    }
    case '/api/errors': {
      const page = num('page', 1);
      const pageSize = num('pageSize', 20);
      const result = store.queryErrors(page, pageSize, {
        appId: q.get('appId') || undefined,
        keyword: q.get('keyword') || undefined,
      });
      sendJson(res, 200, { code: 0, data: result });
      return;
    }
    case '/api/performance': {
      const metrics = store
        .query({ type: 'performance' }, 500)
        .map((d) => ({ time: d.time, userId: d.userId, pageUrl: d.pageUrl, metrics: d.metrics }));
      // 按指标聚合统计
      const stat: Record<string, { count: number; avg: number; max: number; p50: number }> = {};
      const values: Record<string, number[]> = {};
      metrics.forEach((m) => {
        m.metrics?.forEach((x) => {
          (values[x.name] ||= []).push(x.value);
        });
      });
      Object.entries(values).forEach(([name, arr]) => {
        arr.sort((a, b) => a - b);
        const mid = arr[Math.floor(arr.length / 2)];
        stat[name] = {
          count: arr.length,
          avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
          max: Math.round(arr[arr.length - 1]),
          p50: Math.round(mid),
        };
      });
      sendJson(res, 200, { code: 0, data: { samples: metrics.slice(0, 100), stat } });
      return;
    }
    case '/api/users': {
      sendJson(res, 200, { code: 0, data: store.users() });
      return;
    }
    case '/api/pages': {
      sendJson(res, 200, { code: 0, data: store.pages() });
      return;
    }
    case '/api/requests': {
      sendJson(res, 200, { code: 0, data: store.requests() });
      return;
    }
    default: {
      // 用户行为：/api/users/:id/behaviors
      const behaviorMatch = path.match(/^\/api\/users\/([^/]+)\/behaviors$/);
      if (behaviorMatch) {
        const list = store
          .getData()
          .filter((d) => d.userId === behaviorMatch[1])
          .slice(0, 100);
        sendJson(res, 200, { code: 0, data: list });
        return;
      }
      sendJson(res, 404, { code: 1, message: `api not found: ${path}` });
    }
  }
}

server.listen(PORT, () => {
  console.log(`[monitor-server] listening on http://localhost:${PORT}`);
  console.log(`  上报地址: POST http://localhost:${PORT}/report`);
});
