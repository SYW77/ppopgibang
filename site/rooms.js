// 보낸 방을 이 기기에만 적어 둔다(localStorage). 다시 들어오면 보낸 방과 그때 노린 인형이 먼저 나온다.
// 받는 사람의 기기에는 아무것도 적지 않는다.
const KEEP = 5;
const rooms = {
  list() {
    try {
      return JSON.parse(localStorage.getItem('rooms')).filter((r) => KINDS[r.kind] && r.items.every((i) => GIFTS[i]?.kind === r.kind) && (!r.aims || r.aims.every((i) => r.items.includes(i))));
    } catch { return []; }
  },
  save(list) { try { localStorage.setItem('rooms', JSON.stringify(list.slice(0, KEEP))); } catch { /* 저장이 막힌 브라우저에서는 기억하지 않는다 */ } },
  put({ kind, to, from, items, guesses, tag }) {
    const list = rooms.list();
    if (!list.some((r) => r.tag === tag)) rooms.save([{ kind, to, from, items, guesses, tag, at: Date.now() }, ...list]);
  },
  // 결과가 왔다. 이 기기에서 보낸 방일 때만 적는다.
  done(tag, aims, result, cost) {
    const list = rooms.list(), r = list.find((x) => x.tag === tag);
    if (!tag || !r) return;
    Object.assign(r, { aims, result }, r.cost ? {} : { cost });
    rooms.save(list);
  },
  drop(tag) { rooms.save(rooms.list().filter((r) => r.tag !== tag)); },
};
