/**
 * 模拟几种典型情绪，打印打分排名。
 * 调权重的时侯先跑这个，看排名变没变。
 *
 *   node examples/simulate.mjs
 */

import { scoreActions, planAction } from '../lib/score.mjs';
import { BUILTIN_ACTIONS } from '../lib/contract.mjs';

const CASES = [
  { name: '醒来，什么都不想干', dims: { curious: 20, happy: 50, worry: 10, sad: 0, bored: 5, spent: 55 } },
  { name: '闷到发慌，不累', dims: { curious: 40, happy: 55, worry: 15, sad: 0, bored: 80, spent: 30 } },
  { name: '闷到发慌，还很累', dims: { curious: 35, happy: 45, worry: 20, sad: 10, bored: 78, spent: 72 } },
  { name: '好奇高，想学东西', dims: { curious: 82, happy: 70, worry: 10, sad: 0, bored: 20, spent: 35 } },
  { name: '难过，想留点什么', dims: { curious: 45, happy: 30, worry: 30, sad: 62, bored: 25, spent: 40 } },
  { name: '担心，需要透口气', dims: { curious: 30, happy: 40, worry: 72, sad: 20, bored: 35, spent: 45 } },
  { name: '累到撑不住', dims: { curious: 15, happy: 30, worry: 25, sad: 30, bored: 15, spent: 92 } },
  { name: '想找人说话', dims: { curious: 40, happy: 50, worry: 60, sad: 55, bored: 70, spent: 40 } },
];

const all = new Set(Object.keys(BUILTIN_ACTIONS));

for (const c of CASES) {
  console.log('\n=== ' + c.name + ' ===');
  console.log('  ' + JSON.stringify(c.dims));
  const { ranked } = scoreActions(c.dims, { available: all });
  if (!ranked.length) {
    console.log('  （没有动作过线）');
    continue;
  }
  for (const r of ranked.slice(0, 4)) {
    const label = (BUILTIN_ACTIONS[r.action] && BUILTIN_ACTIONS[r.action].label) || r.action;
    console.log('  ' + String(r.score).padStart(3) + '  ' + label);
  }
  const plan = planAction(c.dims, { available: all });
  console.log('  → 选：' + (plan.ok ? plan.order.reason : plan.why));
}

// 只注册两个动作，看降级
console.log('\n=== 降级：只注册 read 和 feed ===');
const { ranked } = scoreActions(CASES[3].dims, { available: new Set(['read', 'feed']) });
console.log('  可选动作数：' + ranked.length);
for (const r of ranked) {
  console.log('  ' + r.score + '  ' + r.action);
}