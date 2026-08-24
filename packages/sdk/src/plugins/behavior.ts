/**
 * 用户行为监控插件：
 * - 点击行为（记录元素路径与文案）
 * - 输入行为（记录输入框 name / 类型）
 * - 路由变化（history.pushState / replaceState / hashchange）
 * - 页面访问 PV
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType, BehaviorType } from '../types';
import { makeBreadcrumb } from '../utils/breadcrumb';

export class BehaviorPlugin implements Plugin {
  name = 'behavior';

  private ctx?: PluginContext;
  private onClick?: (e: MouseEvent) => void;
  private onInput?: (e: Event) => void;
  private onHashChange?: () => void;
  private originalPushState?: typeof history.pushState;
  private originalReplaceState?: typeof history.replaceState;
  private lastUrl = '';

  setup(ctx: PluginContext): void {
    this.ctx = ctx;
    this.lastUrl = typeof location !== 'undefined' ? location.href : '';

    // 页面访问
    ctx.report({
      type: ReportType.PAGE_VIEW,
      referrer: typeof document !== 'undefined' ? document.referrer : '',
    });

    // 点击
    this.onClick = (e: MouseEvent): void => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.tagName) return;
      const path = getElementPath(target);
      const text = (target.textContent || target.getAttribute('aria-label') || '').trim().slice(0, 50);
      ctx.addBreadcrumb(
        makeBreadcrumb(ctx.getOptions(), {
          type: BehaviorType.CLICK,
          message: `点击 <${path}>${text ? ` 「${text}」` : ''}`,
          data: { tagName: target.tagName.toLowerCase() },
        })
      );
    };
    document.addEventListener('click', this.onClick, true);

    // 输入
    this.onInput = (e: Event): void => {
      const target = e.target as HTMLInputElement | null;
      if (!target || !target.tagName) return;
      const tag = target.tagName.toLowerCase();
      if (tag !== 'input' && tag !== 'textarea' && !target.isContentEditable) return;
      const type = (target as HTMLInputElement).type || tag;
      const name = target.getAttribute('name') || target.getAttribute('placeholder') || tag;
      ctx.addBreadcrumb(
        makeBreadcrumb(ctx.getOptions(), {
          type: BehaviorType.INPUT,
          message: `输入 ${name} (${type})`,
          data: { value: (target.value || '').slice(0, 30) },
        })
      );
    };
    document.addEventListener('input', this.onInput, true);

    // 路由变化：监听 hashchange + 重写 history API
    this.onHashChange = (): void => this.trackNavigate();
    window.addEventListener('hashchange', this.onHashChange);

    this.originalPushState = history.pushState;
    this.originalReplaceState = history.replaceState;
    history.pushState = new Proxy(history.pushState, {
      apply: (fn, thisArg, args) => {
        const result = Reflect.apply(fn, thisArg, args);
        this.trackNavigate();
        return result;
      },
    });
    history.replaceState = new Proxy(history.replaceState, {
      apply: (fn, thisArg, args) => {
        const result = Reflect.apply(fn, thisArg, args);
        this.trackNavigate();
        return result;
      },
    });

    // popstate（浏览器前进/后退）
    window.addEventListener('popstate', () => this.trackNavigate());
  }

  /** 记录一次路由变化 */
  private trackNavigate(): void {
    const now = typeof location !== 'undefined' ? location.href : '';
    if (now === this.lastUrl) return;
    const from = this.lastUrl;
    this.lastUrl = now;
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.addBreadcrumb(
      makeBreadcrumb(ctx.getOptions(), {
        type: BehaviorType.NAVIGATE,
        message: `路由跳转：${shorten(from)} → ${shorten(now)}`,
      })
    );
    ctx.report({
      type: ReportType.PAGE_VIEW,
      from,
      referrer: from,
    });
  }

  destroy(): void {
    if (this.onClick) document.removeEventListener('click', this.onClick, true);
    if (this.onInput) document.removeEventListener('input', this.onInput, true);
    if (this.onHashChange) window.removeEventListener('hashchange', this.onHashChange);
    if (this.originalPushState) history.pushState = this.originalPushState;
    if (this.originalReplaceState) history.replaceState = this.originalReplaceState;
  }
}

/** 生成元素路径：body > div.container > button.btn */
function getElementPath(el: HTMLElement): string {
  const parts: string[] = [];
  let node: HTMLElement | null = el;
  while (node && node !== document.body && parts.length < 5) {
    let selector = node.tagName.toLowerCase();
    if (node.id) {
      selector += `#${node.id}`;
      parts.unshift(selector);
      break;
    }
    const cls = Array.from(node.classList).slice(0, 2).join('.');
    if (cls) selector += `.${cls}`;
    parts.unshift(selector);
    node = node.parentElement;
  }
  return parts.join(' > ');
}

/** 截断过长的 URL */
function shorten(url: string, max = 60): string {
  return url.length > max ? url.slice(0, max) + '…' : url;
}
