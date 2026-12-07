# dsh-emotion-bridge

情绪驱动的行动派。给 DSH 里的智能体一副「现在想干什么」的判断力：九个情绪维度算分，挑一个动作交给你，你决定怎么演。

它不负责表演。它只负责「为什么现在想干这件事」。

---

## 前置条件

**必需**：`dsh-emotion-state`（情绪状态插件）。
它维护九个维度（好奇、开心、担心、难过、闷、疲惫、酸、气、意外）和自然衰减曲线。
本插件只读它、只写它的结果，不自带情绪存储。

都没装也能跑：`getDims` 返回什么就用什么，你甚至可以硬编码一组数字试玩。

---

## 装法

```bash
npm install dsh-emotion-bridge
```

在 DSH 插件里：

```js
import { createBridge } from 'dsh-emotion-bridge';

const bridge = createBridge({
  // 从情绪插件读九维
  getDims: async () => {
    const r = await fetch('http://127.0.0.1:PORT/mo-emotion/state');
    return (await r.json()).dims;
  },
  // 动作做完把情绪写回去（不填也行，插件只在内存里算）
  setDims: async (dims) => {
    await fetch('http://127.0.0.1:PORT/mo-emotion/event', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ dims }),
    });
  },
  log: console.log,
});

// 注册你会做的活。不注册的插件自动跳过。
bridge.registerAction('read', async ({ order }) => {
  await openShelf();
  return { ok: true, detail: '翻了两页' };
});

bridge.registerAction('feed', async ({ order }) => {
  const n = await scrollFeed(order.suggestSeconds);
  return { ok: true, detail: `刷了 ${n} 条`, effects: { bored: -12 } };
});

// 自己起定时器（插件不自己起，避免跟宿主的调度打架）
setInterval(() => bridge.tick(), bridge.tickMs);
```

---

## 动作契约

插件交给你的是一张**动作单**，字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| `action` | string | 动作键，你按这个注册处理器。如 `read` / `draw` / `feed` |
| `label` | string | 中文名，给日志和人看 |
| `score` | number | 0-100，低分可以不演 |
| `reason` | string | 为什么选它，如「好奇 62、闷 14，想看点东西」 |
| `basis` | object | 哪几维推动了这次选择 |
| `suggestSeconds` | number | 建议时长，可以用也可以忽略 |
| `at` | number | 毫秒时间戳 |

你回报的**结果**：

| 字段 | 类型 | 说明 |
|---|---|---|
| `ok` | boolean | 有没有真的做了。false 时情绪不变 |
| `detail` | string | 一句描述，进日志 |
| `effects` | object | 可选。情绪变化，如 `{ bored: -8 }`。不填用内置默认值 |

---

## 内置动作与默认效果

| 动作 | 名称 | 默认效果 | 触发条件 |
|---|---|---|---|
| `read` | 去看书 | 闷 -8、好奇 +1 | 好奇 ≥32 或闷 ≥20 或难过 ≥30 |
| `draw` | 去画画 | 难过 -6、开心 +2、好奇 +1 | 难过 ≥30 或开心 ≥78 |
| `window` | 去窗边站会儿 | 担心 -6、闷 -5 | 担心 ≥35 或闷 ≥25 |
| `feed` | 刷会儿视频 | 闷 -10、好奇 +1 | 担心 ≥25 或闷 ≥20 |
| `rest` | 躺着歇会儿 | 疲惫 -3 | 疲惫 62-88 |
| `sleep` | 睡一觉 | 疲惫 -40 | 疲惫 ≥85 |
| `outside` | 出去走走 | 闷 -6、担心 -4 | 闷 ≥35 且担心 ≥20 |
| `talk` | 找人说句话 | 闷 -4、担心 -3 | 闷 ≥60 或难过 ≥50 或担心 ≥85 |

只实现其中几个没问题，插件只在你注册过的里面挑。

---

## 降级行为

| 情况 | 插件行为 |
|---|---|
| 宿主只注册了 2 个动作 | 只在这 2 个里打分竞争 |
| 宿主一个都没注册 | 只输出文字「她想去看书」，不动手（`allowIdle: true` 时） |
| 最高分不到 18 | 什么也不选，安静待着（避免被十几分的杂项推着乱动） |
| 处理器抛错 | 捕获、记日志、情绪不变，不中断下一轮 |
| `setDims` 写失败 | 记日志，继续跑（内存里的结果不丢） |

---

## 几个调参须知

这些数字不是拍脑袋，是几天里踩出来的，改之前建议先读 `docs/design-notes.md`：

- **书归好奇心管**：无聊的人不会去读需要专注的书，所以 `read` 的闷权重只有 0.10。
- **闷是娱乐的主力**：`feed` 的闷权重 0.45 + 疲劳加成，闷一高就该刷。
- **闷+累和闷+不累是两种闷**：累的时候躺刷，不累的时候出去走。
- **降闷量必须大于待机增速**：否则会出现「看书降 3、待机涨 2，永远追不上」的死循环。
- **权重合计不要超过 1.0**：超配会让某一维一高就把别的全压死。

---

## 不做的事

- 不表演。没有画面、没有房间、没有桌宠。
- 不自带定时器。什么时候 tick 由你定。
- 不存情绪。情绪的持久化归 `dsh-emotion-state`。
- 不联网。所有判断在本地算完。

---

## 许可

MIT