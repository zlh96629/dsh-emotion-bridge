/**
 * 情绪桥 · Host 插件入口
 *
 * 2026-12-07 踩坑记录（三次）：
 *   1. inject = { required: [], optional: ['emotion'] } → 一直 pending，服务名不存在
 *   2. ctx.command?.(...) / ctx.provide(...) → cannot get property "command" without inject
 *   3. ctx.set('x', v) / ctx.x = v → cannot set property "x" without provide
 *
 * 结论：cordis 的 ctx 是受控对象，任何「在 ctx 上挂东西」都要先声明 provide；
 * 而 provide 的声明写法在这版里没摸清。所以这个插件的 apply 只做一件事：
 * 建好 bridge 放在模块作用域里，通过包的具名导出给宿主用。
 *
 * 宿主怎么用：
 *   import { getBridge } from 'dsh-emotion-bridge';
 *   const bridge = getBridge();
 *   bridge.registerAction('read', async () => ({ ok: true }));
 */

import { createBridge } from './lib/bridge.mjs';
import { createBuiltinBookSource } from './lib/books.mjs';

export const name = 'emotion-bridge';

/** 版本号，跟 package.json 保持一致。别人可以用它做兼容判断。 */
export const VERSION = '0.1.2';
export const inject = [];

/** 模块作用域里的单例。apply 时建出来，host 用 getBridge() 取。 */
let bridgeInstance = null;

export function getBridge() {
  return bridgeInstance;
}

export function apply(ctx, config = {}) {
  bridgeInstance = createBridge({
    getDims: async () => {
      try {
        const em = ctx.get ? ctx.get('emotion') : null;
        const st = em && em.state && (await em.state());
        return (st && st.dims) || {};
      } catch {
        return {};
      }
    },
    setDims: async (dims) => {
      try {
        const em = ctx.get ? ctx.get('emotion') : null;
        if (em && em.apply) await em.apply(dims);
      } catch {
        /* 写不回去不影响判断 */
      }
    },
    log: (msg) => {
      try {
        console.log(msg);
      } catch {
        /* 忽略 */
      }
    },
    tickMs: config.tickMs || 10 * 60 * 1000,
    lowCurious: config.lowCurious ?? 50,
    allowIdle: config.allowIdle !== false,
    bookSource: config.useBuiltinBooks === false ? null : createBuiltinBookSource(),
  });

  console.log('[emotion-bridge] 已就绪。宿主用 getBridge() 拿实例，注册动作后调 tick()。');
}

export { createBridge, createBuiltinBookSource };