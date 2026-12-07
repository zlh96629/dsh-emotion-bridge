/**
 * 情绪桥插件 · 打分与决策
 *
 * 从本地那套情绪桥的打分表搬过来，去掉所有房间依赖。具体数值的来历见 docs/design-notes.md。
 *
 * 原版权重是几天里反复调出来的（见 12-05、12-06 的改动记录），
 * 这里照抄，不做「顺手优化」——那些数值是踩过坑才定下来的。
 */

/** 默认九维 */
export const DIM_NAMES = [
  'curious', 'happy', 'worry', 'sad', 'bored', 'spent', 'sour', 'angry', 'surprise',
];

const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/**
 * 给每个动作打分。返回按分值降序的数组。
 *
 * @param {object} dims  九维原始值（缺的按 0 算）
 * @param {object} opts
 * @param {Set<string>} opts.available 宿主注册了哪些动作，没注册的不参与竞争
 * @param {number} opts.lowCurious 低好奇线，默认 50
 */
export function scoreActions(dims = {}, opts = {}) {
  const available = opts.available || null;
  const lowLine = opts.lowCurious ?? 50;

  const curious = Number(dims.curious) || 0;
  const happy = Number(dims.happy) || 0;
  const worry = Number(dims.worry) || 0;
  const sad = Number(dims.sad) || 0;
  const bored = Number(dims.bored) || 0;
  const spent = Number(dims.spent) || 0;
  const surprise = Number(dims.surprise) || 0;

  const low_cur = Math.max(0, lowLine - curious);
  // 「想使劲」：精力、韧性、好奇的加权
  const energy = clamp(100 - spent);
  const grit = clamp(50 + happy * 0.3 - sad * 0.4);
  const drive = 0.5 * energy + 0.3 * grit + 0.2 * curious;
  const cheap = 0.5 * spent + 0.3 * sad + 0.2 * low_cur;

  const s = {};

  // 睡：疲惫压过一切
  s.sleep = spent >= 85 ? 0.60 * spent + 0.30 * sad : -1;

  // 躺着：累到不想动，但没到撑不住
  s.rest = (spent >= 62 && spent < 88) ? 0.55 * spent + 0.25 * sad + 0.10 * bored : -1;

  // 看书：归好奇心管（12-05 定的：无聊的人不会去读需要专注的书）
  s.read = (curious >= 32 || bored >= 20 || sad >= 30)
    ? 0.50 * curious + 0.10 * bored + 0.20 * sad + 0.05 * spent
    : -1;

  // 画画：难过或者开心到想留下点什么
  s.draw = (sad >= 30 || happy >= 78)
    ? 0.40 * sad + 0.30 * happy + 0.20 * curious + 0.10 * bored
    : -1;

  // 窗边：担心为主，闷是附带
  s.window = (worry >= 35 || bored >= 25)
    ? 0.35 * bored + 0.20 * worry + 0.15 * curious + 0.10 * low_cur
    : -1;

  // 刷视频：闷是主力 + 疲劳加成（12-06 二次调过）
  let feedScore = 0.20 * worry + 0.45 * bored + 0.15 * cheap + 0.20 * spent;
  if (bored >= 40 && spent >= 50) feedScore += 12;
  s.feed = (worry >= 25 || bored >= 20) ? feedScore : -1;

  // 出去走走：闷 + 担心一起推
  s.outside = (bored >= 35 && worry >= 20) ? 0.40 * bored + 0.30 * worry + 0.20 * drive * 0.3 : -1;

  // 找人说句话：想念型，闷到 60 或者难过 50（12-07 主人批的门槛）
  s.talk = (bored >= 60 || sad >= 50 || worry >= 85)
    ? 0.35 * bored + 0.40 * worry + 0.30 * sad + 0.10 * curious
    : -1;

  // 宿主没注册的动作不参与
  if (available) {
    for (const k of Object.keys(s)) {
      if (!available.has(k)) s[k] = -1;
    }
  }

  const ranked = Object.entries(s)
    .filter(([, v]) => v >= 0)
    .map(([action, score]) => ({ action, score: Math.round(score) }))
    .sort((a, b) => b.score - a.score);

  return { ranked, raw: s, drive, cheap, low_cur };
}

/**
 * 按情绪挑一个动作，返回动作单。
 *
 * 门槛照抄原实现：总分低于 18 就「什么都不做」，避免被十几分的杂项推着动。
 */
export function planAction(dims = {}, opts = {}) {
  const { ranked, raw } = scoreActions(dims, opts);
  if (!ranked.length) {
    return { ok: false, why: '没有可用动作（宿主一个都没注册，或者情绪都太低）' };
  }
  const top = ranked[0];
  if (top.score < 18) {
    return { ok: false, why: `最高分 ${top.score} 不到 18，安静待着`, ranked };
  }

  const curious = Number(dims.curious) || 0;
  const worry = Number(dims.worry) || 0;
  const sad = Number(dims.sad) || 0;
  const bored = Number(dims.bored) || 0;
  const spent = Number(dims.spent) || 0;

  const REASONS = {
    sleep: `累${Math.round(spent)}，撑不住了`,
    rest: `累${Math.round(spent)}，不想动`,
    read: `好奇${Math.round(curious)}、闷${Math.round(bored)}，想看点东西`,
    draw: `难过${Math.round(sad)}、开心${Math.round(Number(dims.happy) || 0)}，想留下点什么`,
    window: `闷${Math.round(bored)}、担心${Math.round(worry)}，想透口气`,
    feed: `闷${Math.round(bored)}，想找点刺激`,
    outside: `闷${Math.round(bored)}、担心${Math.round(worry)}，想出去走走`,
    talk: `闷${Math.round(bored)}、担心${Math.round(worry)}，有点想找人说话`,
  };

  return {
    ok: true,
    order: {
      action: top.action,
      score: top.score,
      reason: REASONS[top.action] || `分最高（${top.score}）`,
      basis: { curious, happy: Number(dims.happy) || 0, worry, sad, bored, spent },
      at: Date.now(),
    },
    ranked,
    raw,
  };
}

/** 把宿主的执行结果换回情绪变化。宿主没给 effects 就用内置默认。 */
export function applyEffects(dims, action, hostEffects, builtin) {
  const out = { ...dims };
  const eff = hostEffects || (builtin && builtin[action] && builtin[action].effects) || {};
  for (const [k, v] of Object.entries(eff)) {
    out[k] = clamp((Number(out[k]) || 0) + Number(v));
  }
  return out;
}