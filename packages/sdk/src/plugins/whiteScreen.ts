/**
 * 白屏检测插件：
 * 在页面 load 之后，抽取页面 5 个关键采样点，
 * 若这些区域均为空（无文本、无图片、无子元素）则判定为白屏并上报。
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType } from '../types';

const SAMPLE_RATIOS = [0.1, 0.25, 0.5, 0.75, 0.9]; // 横向采样点
const EMPTY_POINTS = 5; // 全部为空才判定白屏
const DELAY_MS = 3000; // 加载完成 3s 后检测（等首屏渲染）

export class WhiteScreenPlugin implements Plugin {
  name = 'whiteScreen';

  private timer?: number;
  private ctx?: PluginContext;

  setup(ctx: PluginContext): void {
    this.ctx = ctx;
    if (typeof document === 'undefined') return;
    window.addEventListener('load', () => {
      this.timer = window.setTimeout(() => this.check(), DELAY_MS);
    });
    // 页面可能已加载完毕（如 SPA 异步注入），兜底再检测一次
    if (document.readyState === 'complete') {
      this.timer = window.setTimeout(() => this.check(), DELAY_MS);
    }
  }

  private check(): void {
    const body = document.body;
    if (!body) return;
    const width = window.innerWidth;
    const emptyCount = SAMPLE_RATIOS.reduce((acc, ratio) => {
      const x = Math.round(width * ratio);
      return acc + (this.isPointEmpty(x) ? 1 : 0);
    }, 0);

    if (emptyCount >= EMPTY_POINTS) {
      this.ctx?.report({
        type: ReportType.WHITE_SCREEN,
        message: '检测到页面白屏',
        emptyPoints: emptyCount,
        totalPoints: SAMPLE_RATIOS.length,
        viewport: `${window.innerWidth}x${window.innerHeight}`,
      });
    }
  }

  /** 判断某个 x 坐标处的元素是否为空白 */
  private isPointEmpty(x: number): boolean {
    const y = Math.round(window.innerHeight / 2);
    const el = document.elementFromPoint(x, y);
    if (!el) return true;
    // body / html 自身不算内容
    if (el === document.body || el === document.documentElement) return true;

    const text = (el.textContent || '').trim();
    if (text) return false;
    if (el.querySelectorAll('img, video, canvas, svg, iframe').length > 0) return false;
    // 有背景图或渐变也算有内容（粗略判断）
    const style = window.getComputedStyle(el);
    if (style.backgroundImage && style.backgroundImage !== 'none') return false;
    if (el.getBoundingClientRect().width < 10 && el.getBoundingClientRect().height < 10) return true;
    return true;
  }

  destroy(): void {
    if (this.timer) window.clearTimeout(this.timer);
  }
}
