/**
 * 内存数据仓库：接收上报数据并提供聚合查询。
 * demo 用途，生产环境可替换为 ClickHouse / ElasticSearch / MongoDB 等。
 */
import type { ReportData } from '../types';

interface ErrorRecord extends ReportData {
  _id: string;
  resolved: boolean;
}

type QueryFilter = {
  type?: string;
  appId?: string;
  keyword?: string;
  start?: number;
  end?: number;
};

export class Store {
  private data: ReportData[] = [];
  private errorFlags = new Map<string, boolean>(); // time+type+seq -> resolved

  /** 批量写入 */
  write(list: ReportData[]): number {
    for (const item of list) {
      this.data.push({ ...item, _receivedAt: Date.now() });
    }
    this.data.sort((a, b) => (b.time || 0) - (a.time || 0));
    return list.length;
  }

  /** 按条件查询 */
  query(filter: QueryFilter, limit = 100): ReportData[] {
    return this.data.filter((d) => {
      if (filter.type && d.type !== filter.type) return false;
      if (filter.appId && d.appId !== filter.appId) return false;
      if (filter.start && d.time < filter.start) return false;
      if (filter.end && d.time > filter.end) return false;
      if (filter.keyword) {
        const kw = filter.keyword.toLowerCase();
        const searchable = [d.message, d.filename, d.pageUrl, (d.request as { url?: string } | undefined)?.url, (d as { componentName?: string }).componentName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(kw)) return false;
      }
      return true;
    }).slice(0, limit);
  }

  /** 分页查询错误 */
  queryErrors(page = 1, pageSize = 20, filter: QueryFilter = {}) {
    const all = this.data.filter((d) => d.type?.includes('error') || d.type === 'white_screen');
    const filtered = all.filter((d) => {
      if (filter.appId && d.appId !== filter.appId) return false;
      if (filter.keyword) {
        const kw = filter.keyword.toLowerCase();
        const searchable = [d.message, d.filename, d.pageUrl, (d as { componentName?: string }).componentName]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(kw)) return false;
      }
      return true;
    });
    const total = filtered.length;
    const start = (page - 1) * pageSize;
    const list = filtered.slice(start, start + pageSize).map((d) => ({
      ...d,
      _id: this.getErrorId(d),
      resolved: this.errorFlags.get(this.getErrorId(d)) ?? false,
    }));
    return { list, total, page, pageSize };
  }

  /** 标记错误已处理 */
  resolveError(id: string): boolean {
    this.errorFlags.set(id, true);
    return true;
  }

  private getErrorId(d: ReportData): string {
    return `${(d as { seq?: number }).seq ?? 0}-${d.time}-${d.type}`;
  }

  /** 按错误 id 查询详情 */
  getErrorById(id: string): ReportData | undefined {
    const [seqStr, timeStr, ...typeParts] = id.split('-');
    const seq = Number(seqStr);
    const time = Number(timeStr);
    const type = typeParts.join('-');
    if (!Number.isFinite(seq) || !Number.isFinite(time)) return undefined;
    return this.data.find((d) => d.time === time && d.type === type && (d as { seq?: number }).seq === seq);
  }

  /** 获取全部数据（调试用） */
  getData(): ReportData[] {
    return this.data;
  }

  /** 总览统计 */
  overview(rangeMs = 24 * 60 * 60 * 1000) {
    const now = Date.now();
    const inRange = (t?: number) => t && now - t < rangeMs;
    const total = this.data.length;
    const errors = this.data.filter((d) => (d.type as string)?.includes('error') || d.type === 'white_screen');
    const unresolved = errors.filter((d) => !this.errorFlags.get(this.getErrorId(d)));
    const pvs = this.data.filter((d) => d.type === 'page_view');
    const requests = this.data.filter((d) => d.type === 'request');
    const requestFailed = requests.filter((d) => !d.success);
    const perf = this.data.filter((d) => d.type === 'performance');

    // 近 24h 错误趋势（按小时聚合）
    const trend = new Map<string, number>();
    errors.filter((d) => inRange(d.time)).forEach((d) => {
      const h = new Date(d.time!).toISOString().slice(11, 13);
      trend.set(h, (trend.get(h) || 0) + 1);
    });

    // 性能指标均值
    const perfAvg: Record<string, number> = {};
    const perfCount: Record<string, number> = {};
    perf.forEach((d) => {
      const metrics = d.metrics as Array<{ name: string; value: number }> | undefined;
      metrics?.forEach((m) => {
        if (typeof m.value !== 'number') return;
        perfAvg[m.name] = (perfAvg[m.name] || 0) + m.value;
        perfCount[m.name] = (perfCount[m.name] || 0) + 1;
      });
    });
    Object.keys(perfAvg).forEach((k) => {
      perfAvg[k] = Math.round(perfAvg[k] / perfCount[k]);
    });

    // 浏览器占比
    const browserDist: Record<string, number> = {};
    this.data.forEach((d) => {
      const b = d.device?.browser || 'Unknown';
      browserDist[b] = (browserDist[b] || 0) + 1;
    });

    return {
      total,
      totalErrors: errors.length,
      unresolvedErrors: unresolved.length,
      pageViews: pvs.length,
      requestCount: requests.length,
      requestFailedCount: requestFailed.length,
      trend: Array.from(trend.entries()).sort().map(([hour, count]) => ({ hour, count })),
      perfAvg,
      browserDist,
      // 按类型统计
      typeDist: this.data.reduce<Record<string, number>>((acc, d) => {
        acc[d.type] = (acc[d.type] || 0) + 1;
        return acc;
      }, {}),
    };
  }

  /** 最近用户行为 */
  behaviors(userId?: string, limit = 50) {
    const list = this.data.filter((d) => d.type === 'behavior').filter((d) => !userId || d.userId === userId).slice(0, limit);
    return list;
  }

  /** 用户列表（出现过的 userId 及行为数） */
  users() {
    const map = new Map<string, { id: string; count: number; lastTime: number; browser: string; os: string }>();
    this.data.forEach((d) => {
      if (!d.userId) return;
      const cur = map.get(d.userId) || {
        id: d.userId,
        count: 0,
        lastTime: 0,
        browser: d.device?.browser || '',
        os: d.device?.os || '',
      };
      cur.count += 1;
      cur.lastTime = Math.max(cur.lastTime, d.time || 0);
      map.set(d.userId, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.lastTime - a.lastTime);
  }

  /** 页面访问统计 */
  pages() {
    const map = new Map<string, { pageUrl: string; count: number; errors: number }>();
    this.data.forEach((d) => {
      if (!d.pageUrl) return;
      const cur = map.get(d.pageUrl) || { pageUrl: d.pageUrl, count: 0, errors: 0 };
      cur.count += 1;
      if ((d.type as string)?.includes('error')) cur.errors += 1;
      map.set(d.pageUrl, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count).slice(0, 50);
  }

  /** 请求性能（失败率、平均耗时） */
  requests() {
    const list = this.data.filter((d) => d.type === 'request');
    const total = list.length;
    const failed = list.filter((d) => !d.success);
    const avgDuration = total ? Math.round(list.reduce((acc, d) => acc + ((d.request as { duration?: number })?.duration || 0), 0) / total) : 0;
    return {
      total,
      failed: failed.length,
      failedRate: total ? Math.round((failed.length / total) * 10000) / 100 : 0,
      avgDuration,
      list: list.slice(0, 100),
    };
  }
}
