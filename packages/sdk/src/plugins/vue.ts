/**
 * Vue 错误集成插件：
 * 兼容 Vue 3（app.config.errorHandler）与 Vue 2（Vue.config.errorHandler），
 * 捕获组件渲染 / 生命周期 / 事件处理中的错误。
 */
import type { Plugin, PluginContext } from '../types';
import { ReportType, BehaviorType } from '../types';

interface VueLike {
  config: { errorHandler?: (...args: unknown[]) => void; [key: string]: unknown };
  [key: string]: unknown;
}

export class VuePlugin implements Plugin {
  name = 'vue';

  private vue: VueLike;
  private ctx?: PluginContext;
  private previousHandler?: unknown;

  constructor(vue: unknown) {
    this.vue = vue as VueLike;
  }

  setup(ctx: PluginContext): void {
    this.ctx = ctx;
    if (!this.vue || !this.vue.config) {
      // 延迟到 nextTick 再尝试（Vue3 app 可能在初始化后才传入）
      setTimeout(() => this.attach(), 0);
      return;
    }
    this.attach();
  }

  private attach(): void {
    if (!this.vue?.config) return;
    this.previousHandler = this.vue.config.errorHandler;

    const ctx = this.ctx;
    this.vue.config.errorHandler = (...args: unknown[]) => {
      const [err, instance, info] = args as [unknown, unknown | undefined, string | undefined];
      // 错误消息提取
      let message = 'Vue 组件错误';
      let stack: string | undefined;
      if (err instanceof Error) {
        message = err.message;
        stack = err.stack;
      } else if (err) {
        try {
          message = JSON.stringify(err);
        } catch {
          message = String(err);
        }
      }

      const componentName = extractComponentName(instance);
      ctx?.addBreadcrumb({
        type: BehaviorType.CUSTOM,
        message: `Vue 错误：${message.slice(0, 80)}`,
        pageUrl: typeof location !== 'undefined' ? location.href : '',
        time: Date.now(),
        data: { info, componentName },
      });
      ctx?.report({
        type: ReportType.VUE_ERROR,
        message,
        stack,
        componentName,
        info,
      });

      // 若用户此前已注册 errorHandler，则继续调用（避免覆盖业务逻辑）
      if (typeof this.previousHandler === 'function') {
        (this.previousHandler as (...a: unknown[]) => void).call(this.vue, ...args);
      }
    };
  }

  destroy(): void {
    if (this.vue?.config) {
      this.vue.config.errorHandler = this.previousHandler as never;
    }
  }
}

/** 提取 Vue 组件名 */
function extractComponentName(instance: unknown): string | undefined {
  if (!instance || typeof instance !== 'object') return undefined;
  const comp = instance as { $options?: { name?: string; _componentTag?: string }; $root?: unknown };
  const name = comp.$options?.name || comp.$options?._componentTag;
  if (name) return name;
  const type = (instance as { $options?: { __file?: string } }).$options?.__file;
  if (type) return type.split('/').pop();
  return undefined;
}
