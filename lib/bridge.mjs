/**
 * 情绪桥插件 · 宿主注册中心
 *
 * 别人装了这个插件，要做两件事：
 *   1. registerAction('read', async (ctx) => {...})   注册自己能做的活
 *   2. tick()                                          定时调一轮（插件不自己起定时器）
 *
 * 没注册的活插件自动跳过；一个都没注册，就只出文字不动作。
 */

import { BUILTIN_ACTIONS } from './contract.mjs';
import { planAction, applyEffects } from './score.mjs';

const DEFAULT_TICK_MS = 10 * 60 * 1000;

export function createBridge(options = {}) {
  const {
    /** 取当前九维：() => ({...}) 或 () => Promise<{...}> */
    getDims,
    /** 写回九维：(dims) => void 或 async */
    setDims = null,
    /** 日志：插件只调这个，不自己写文件 */
    log = () => {},
    /** tick 间隔，宿主自己起定时器时参考用 */
    tickMs = DEFAULT_TICK_MS,
    /** 内置动作清单，可覆盖 */
    builtin = BUILTIN_ACTIONS,
    /** 是否允许「什么都不做」，默认允许 */
    allowIdle = true,
    /** 低好奇线 */
    lowCurious = 50,
    /** 最近动作单保留多少条，供宿主判断重复 */
    historySize = 20,
  } = options;

  const handlers = new Map();
  const history = [];
  // 2026-12-07 加：书源。可选，不注册就用内置示例书
  let bookSource = options.bookSource || null;

  /** 注册一个动作。同名注册会覆盖。 */
  function registerAction(action, handler) {
    if (typeof action !== 'string' || !action) throw new Error('action 必须是非空字符串');
    if (typeof handler !== 'function') throw new Error('handler 必须是函数');
    handlers.set(action, handler);
    log(`[bridge] 注册动作 ${action}，当前共 ${handlers.size} 个`);
    return () => handlers.delete(action);
  }

  /** 注册书源（可选）。实现了 list / fetch 两个方法就行。 */
  function registerBookSource(source) {
    if (!source || typeof source.list !== 'function' || typeof source.fetch !== 'function') {
      throw new Error('书源要有 list 和 fetch 两个方法');
    }
    bookSource = source;
    log('[bridge] 书源已注册');
    return () => { bookSource = null; };
  }

  /** 拿当前书源。返回 null 表示没有书源。 */
  function getBookSource() {
    return bookSource;
  }

  /** 已注册的动作集合 */
  function availableActions() {
    return new Set(handlers.keys());
  }

  /**
   * 跑一轮：取情绪 → 打分 → 挑动作 → 交给宿主 → 收回结果 → 改情绪。
   * @returns {Promise<object>} 这一轮的结果，宿主可以记日志
   */
  async function tick(extra = {}) {
    const dims = (await getDims()) || {};
    const available = availableActions();

    if (!available.size && !allowIdle) {
      return { ok: false, why: '没有任何已注册动作，且不允许空转' };
    }

    const plan = planAction(dims, { available, lowCurious });
    if (!plan.ok && !allowIdle) {
      return { ok: false, why: plan.why };
    }
    if (!plan.ok) {
      // 允许空转：只出文字，不动手
      const entry = {
        at: Date.now(), action: 'idle', score: 0, reason: plan.why, textOnly: true,
      };
      history.push(entry);
      if (history.length > historySize) history.shift();
      log(`[bridge] 空转：${plan.why}`);
      return { ok: true, order: entry, idle: true };
    }

    const order = plan.order;
    order.label = (builtin[order.action] && builtin[order.action].label) || order.action;
    order.suggestSeconds = (builtin[order.action] && builtin[order.action].suggestSeconds) || 60;

    const handler = handlers.get(order.action);
    let result = { ok: false, detail: '没有处理器' };
    if (handler) {
      try {
        result = (await handler({ order, dims, now: Date.now(), history: [...history] })) || {};
      } catch (error) {
        result = { ok: false, detail: '处理器抛错：' + String(error && error.message || error).slice(0, 120) };
      }
    }

    // 改情绪：宿主给了 effects 就用它的，否则用内置
    let nextDims = dims;
    if (result && result.ok) {
      nextDims = applyEffects(dims, order.action, result.effects, builtin);
      if (setDims) {
        try {
          await setDims(nextDims);
        } catch (error) {
          log('[bridge] 写回情绪失败：' + String(error && error.message || error).slice(0, 120));
        }
      }
    }

    const entry = {
      at: order.at,
      action: order.action,
      label: order.label,
      score: order.score,
      reason: order.reason,
      basis: order.basis,
      ok: !!(result && result.ok),
      detail: (result && result.detail) || '',
      effects: nextDims === dims ? null : diff(dims, nextDims),
      ...extra,
    };
    history.push(entry);
    if (history.length > historySize) history.shift();

    log(`[bridge] ${order.label}（${order.score} 分）→ ${entry.ok ? '成' : '败'} ${entry.detail}`);
    return { ok: true, order, result, dims: nextDims, entry };
  }

  function diff(before, after) {
    const out = {};
    for (const k of Object.keys(after)) {
      const d = (Number(after[k]) || 0) - (Number(before[k]) || 0);
      if (d) out[k] = d;
    }
    return out;
  }

  return {
    registerAction,
    registerBookSource,
    getBookSource,
    availableActions,
    tick,
    history: () => [...history],
    tickMs,
    builtin,
  };
}