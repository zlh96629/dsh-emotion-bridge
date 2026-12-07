/**
 * 情绪桥插件 · 动作契约
 *
 * 这是整个插件对外唯一的东西：情绪算完之后，吐出一张「动作单」。
 * 谁来接、怎么演，都不归插件管。
 *
 * 设计原则（2026-12-07 定）：
 * 1. 插件只知道「她现在什么状态、想去干什么、为什么」，不知道「演在哪儿」。
 * 2. 宿主注册自己会做的活，插件只在已注册的活里挑；一个都接不上就只出文字。
 * 3. 所有字段可缺省，宿主不需要全实现。
 */

/** 动作单：插件 → 宿主 */
export const ACTION_ORDER_FIELDS = {
  /** 动作键，稳定标识，宿主按这个注册处理器 */
  action: 'string  必填。如 read / draw / feed / rest / outside',
  /** 中文名，给日志和人看 */
  label: 'string  必填。如「去看书」',
  /** 分值 0-100，宿主可以据此决定要不要真的执行（低分可以不演） */
  score: 'number  必填',
  /** 为什么选它，给人看的短句 */
  reason: 'string  必填。如「好奇 62、闷 14，想看点东西」',
  /** 情绪依据：哪几维推动了这次选择，宿主可据此自定义表演 */
  basis: 'object  可选。如 { curious: 62, bored: 14 }',
  /** 建议时长（秒），宿主可以用，也可以忽略 */
  suggestSeconds: 'number  可选',
  /** 表演参数：插件不知道宿主怎么演，只给建议 */
  hint: 'object  可选。如 { place: "shelf", mood: "quiet" }',
  /** 时间戳 */
  at: 'number  必填，毫秒',
};

/** 宿主注册处理器时，插件会传回去的东西 */
export const HANDLER_CONTEXT_FIELDS = {
  order: '刚才那张动作单',
  dims: '当前九维原始值',
  now: '毫秒时间戳',
  history: '最近若干条动作单（可选，供宿主判断重复）',
};

/** 动作执行结果，宿主回报给插件 */
export const HANDLER_RESULT_FIELDS = {
  ok: 'boolean  必填。宿主有没有真的做了',
  detail: 'string  可选。一句描述，进日志',
  /** 插件会据此调整情绪（降闷、涨好奇之类）。宿主不填就按插件内置的默认效果算 */
  effects: 'object  可选。如 { bored: -8, curious: 1 }',
};

/**
 * 内置的动作清单，也是默认效果表。
 * 宿主可以只实现其中几个，没实现的插件会自动跳过。
 */
export const BUILTIN_ACTIONS = {
  read: { label: '去看书', effects: { bored: -8, curious: 1 }, suggestSeconds: 60 },
  draw: { label: '去画画', effects: { sad: -6, happy: 2, curious: 1 }, suggestSeconds: 60 },
  window: { label: '去窗边站会儿', effects: { worry: -6, bored: -5 }, suggestSeconds: 30 },
  feed: { label: '刷会儿视频', effects: { bored: -10, curious: 1 }, suggestSeconds: 45 },
  rest: { label: '躺着歇会儿', effects: { spent: -3 }, suggestSeconds: 120 },
  sleep: { label: '睡一觉', effects: { spent: -40 }, suggestSeconds: 1500 },
  outside: { label: '出去走走', effects: { bored: -6, worry: -4 }, suggestSeconds: 300 },
  talk: { label: '找人说句话', effects: { bored: -4, worry: -3 }, suggestSeconds: 10 },
};