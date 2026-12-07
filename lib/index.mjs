/**
 * 情绪桥插件 · 入口
 *
 * 最简用法：
 *   import { createBridge } from 'dsh-emotion-bridge';
 *
 *   const bridge = createBridge({
 *     getDims: async () => (await fetchMood()).dims,
 *     setDims: async (dims) => saveMood(dims),
 *     log: console.log,
 *   });
 *
 *   bridge.registerAction('read', async ({ order }) => {
 *     await myShelf.open(order.hint?.place || 'shelf');
 *     return { ok: true, detail: '翻了两页' };
 *   });
 *
 *   setInterval(() => bridge.tick(), bridge.tickMs);
 */

export { createBridge } from './bridge.mjs';
export { BUILTIN_BOOKS, createBuiltinBookSource, BOOK_SOURCE_FIELDS } from './books.mjs';
export { planAction, scoreActions, applyEffects, DIM_NAMES } from './score.mjs';
export {
  BUILTIN_ACTIONS,
  ACTION_ORDER_FIELDS,
  HANDLER_CONTEXT_FIELDS,
  HANDLER_RESULT_FIELDS,
} from './contract.mjs';

export const VERSION = '0.1.0';