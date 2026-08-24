/**
 * React 错误集成插件：
 * React 没有类似 Vue 的全局 errorHandler，组件错误必须通过 ErrorBoundary 捕获。
 * SDK 不硬依赖 react，使用方将项目中的 React 传入 createReactErrorBoundary()，
 * 组件内部会通过本插件注册的上报器自动上报。
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType, BehaviorType } from '../types';

/** React 实例的宽松类型（鸭子类型，避免硬依赖 @types/react） */
export interface ReactLike {
  Component: new (...args: unknown[]) => ReactComponentLike;
}

export interface ReactComponentLike {
  state: Record<string, unknown>;
  props: Record<string, unknown>;
  setState: (partial: Record<string, unknown>) => void;
}

/** 由 ReactPlugin 注册的上报器，供 ErrorBoundary 复用 */
let activeCtx: PluginContext | null = null;

export class ReactPlugin implements Plugin {
  name = 'react';

  setup(ctx: PluginContext): void {
    activeCtx = ctx;
  }

  destroy(): void {
    activeCtx = null;
  }
}

export interface ErrorBoundaryOptions {
  /** 出错时的兜底 UI，默认 null（不渲染） */
  fallback?: unknown;
  /** 自定义上报钩子（返回 false 可阻止默认上报） */
  onError?: (error: Error, info: { componentStack?: string }) => boolean | void;
}

/**
 * 创建 React ErrorBoundary 组件：
 *
 * @example
 * const monitor = Monitor.init({ appId: 'x', reportUrl: '/report', framework: 'react' });
 * const ErrorBoundary = createReactErrorBoundary(React, { fallback: <h1>出错了</h1> });
 *
 * <ErrorBoundary><App /></ErrorBoundary>
 */
export function createReactErrorBoundary(
  React: ReactLike,
  options: ErrorBoundaryOptions = {},
): new (...args: unknown[]) => ReactComponentLike {
  const Base = React.Component as new (...args: unknown[]) => ReactComponentLike;

  return class MonitorErrorBoundary extends Base {
    state: Record<string, unknown> = { hasError: false, error: null };

    static getDerivedStateFromError(error: Error): Record<string, unknown> {
      return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: { componentStack?: string }): void {
      const custom = options.onError?.(error, info);
      if (custom === false) return;

      const message = error?.message || 'React 组件错误';
      const stack = error?.stack;
      const componentStack = info?.componentStack?.slice(0, 500);

      activeCtx?.addBreadcrumb({
        type: BehaviorType.CUSTOM,
        message: `React 错误：${message.slice(0, 80)}`,
        pageUrl: typeof location !== 'undefined' ? location.href : '',
        time: Date.now(),
        data: { componentStack },
      });
      activeCtx?.report({
        type: ReportType.REACT_ERROR,
        message,
        stack,
        componentStack,
      });
    }

    render(): unknown {
      if (this.state.hasError) {
        return options.fallback ?? null;
      }
      return (this.props as { children?: unknown }).children;
    }
  };
}
