/**
 * 情绪桥插件 · 书源约定
 *
 * 2026-12-07 加。起因：「去看书」这句好写，书从哪来没人管，
 * 别人装了插件收到这条会发现没书可读，最容易被放弃的一步。
 *
 * 书源是可选的。不注册就用内置的示例书（几段公版文本），能跑起来看效果。
 * 注册了就完全接管自己的书架。
 */

/** 书源需要实现的两个方法 */
export const BOOK_SOURCE_FIELDS = {
  /** 列书单：返回 [{ id, title, author, chars, progress }] */
  list: 'async () => Array<{id,title,author,chars,progress}>',
  /** 取一段：给 id 和起始位置，返回 { text, next } */
  fetch: 'async (id, from = 0, want = 1200) => { text, next }',
  /** 可选：存进度 */
  saveProgress: 'async (id, next) => void',
};

/** 内置示例书：几段公版文本，够跑通流程，也够看清「读到哪了」怎么用 */
export const BUILTIN_BOOKS = [
  {
    id: 'demo-sea',
    title: '海上的灯',
    author: '公版示例',
    text: [
      '天还没亮的时候，海面是一整块铅灰色的布。渔船的灯在上面点着，一点一点，像有人在布上撒了盐。',
      '老陈把手插在袖子里，看那几点光。他知道哪一点是老李的船，因为那点光晃得最厉害，说明船在浪里打得凶。',
      '风从东北来，带着腥味。他闻了一下，说今天不适合出远门，走到第三道浪就该回。',
      '天亮得比预想的快。先是海平线上出现一条白线，然后那条线变宽，最后光一下子铺满整个水面。',
      '他把绳子收起来，一圈一圈盘好，盘得整整齐齐。太阳已经出来了，海面亮得睁不开眼。',
    ].join('\n\n'),
  },
  {
    id: 'demo-night',
    title: '夜里的窗',
    author: '公版示例',
    text: [
      '楼下的路灯坏了一盏，从那以后，这条街的晚上就有一块黑。',
      '她习惯站在窗边看那块黑。有时候有人走过，会突然出现，又突然消失，像从水里冒出来一样。',
      '那天晚上她看见一个孩子在黑的那一块站了很久。她一直等到那孩子走了才去睡。',
      '第二天路灯修好了。她站在窗边看了一会儿，觉得街上太亮了，反而看不清谁在走路。',
      '后来她不再站在窗边。晚上她坐在桌前，台灯只照亮桌面那一小块。',
    ].join('\n\n'),
  },
];

/** 把内置书包装成书源接口的样子 */
export function createBuiltinBookSource(books = BUILTIN_BOOKS, progressMap = new Map()) {
  return {
    async list() {
      return books.map((b) => ({
        id: b.id,
        title: b.title,
        author: b.author,
        chars: b.text.length,
        progress: progressMap.get(b.id) || 0,
      }));
    },
    async fetch(id, from = 0, want = 1200) {
      const book = books.find((b) => b.id === id);
      if (!book) return { text: '', next: from };
      const start = Math.max(0, Math.min(from, book.text.length));
      const end = Math.min(book.text.length, start + want);
      return { text: book.text.slice(start, end), next: end, title: book.title, done: end >= book.text.length };
    },
    async saveProgress(id, next) {
      progressMap.set(id, next);
    },
  };
}