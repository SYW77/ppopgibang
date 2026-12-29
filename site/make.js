// 만들기 화면(/). 제목과 아래 글은 처음 받는 HTML 에 있고, 여기서는 고르는 것만 그린다.
const giftsOf = (kind) => GIFTS.filter((g) => g.kind === kind);
const newRoom = (kind) => ({ kind, to: KINDS[kind].to, from: '', budget: Infinity, items: giftsOf(kind).slice(0, MAX_DOLLS).map((g) => g.id) });
const drafts = { p: newRoom('p'), f: newRoom('f') };

function showMake() {
  rounds = [];
  enter('make');

  const out = el('div', { class: 'out' });
  const name = (key, label, empty, props) => el('label', {}, label, el('input', { value: room[key], maxlength: 8, autocomplete: 'off', ...props, oninput: (e) => {
    room[key] = cleanName(e.target.value) || empty;
    $('who').textContent = receiver();
    out.replaceChildren();
  } }));
  const kinds = Object.entries(KINDS).map(([kind, k]) => {
    const b = button('', k.label, () => {
      if (kind === room.kind) return;
      drafts[kind].from = room.from;
      room = drafts[kind];
      if (sound.song) sound.tune(kind);
      showMake();
      document.querySelector('.seg [aria-pressed=true]').focus({ preventScroll: true });
    });
    b.setAttribute('aria-pressed', kind === room.kind);
    return b;
  });

  const picked = el('span', { class: 'picked' });
  const dolls = giftsOf(room.kind).map(({ id, thing }) => {
    const check = el('button', { type: 'button', class: 'check', 'aria-label': `${thing} 넣기`, onclick: () => toggle(id) });
    const note = el('span', { class: 'alert' });
    const li = row(id, costText(PRICES[id]), itemButton(id), note);
    li.prepend(check);
    return { id, li, check, note };
  });
  const budgets = [...KINDS[room.kind].budgets, Infinity].map((won) => ({ won, b: button('', won < Infinity ? `${won / 10000}만 원까지` : '상관없음', () => setBudget(won)) }));

  const paint = () => {
    for (const { id, check, note } of dolls) {
      check.setAttribute('aria-pressed', room.items.includes(id));
      note.textContent = lowest(PRICES[id]) > room.budget ? '예산 초과' : '';
    }
    for (const { won, b } of budgets) b.setAttribute('aria-pressed', won === room.budget);
    picked.replaceChildren(...room.items.map(doll));
  };
  const change = (items) => {
    room.items = items;
    paint();
    out.replaceChildren();
    fill(true);
  };
  const toggle = (id) => {
    const has = room.items.includes(id);
    const full = room.items.length === (has ? MIN_DOLLS : MAX_DOLLS);
    if (full) dolls.find((d) => d.id === id).note.textContent = has ? `${MIN_DOLLS}개는 있어야 해요` : `${MAX_DOLLS}개까지 들어가요`;
    else change(has ? room.items.filter((i) => i !== id) : [...room.items, id]);
  };
  const setBudget = (won) => {
    room.budget = won;
    const price = (g) => lowest(PRICES[g.id]) ?? Infinity;
    const all = giftsOf(room.kind), inside = all.filter((g) => price(g) <= won);
    // 예산 안의 인형이 모자라면 싼 것부터 채운다
    const next = inside.length < MIN_DOLLS ? all.sort((a, b) => price(a) - price(b)).slice(0, MIN_DOLLS) : inside.slice(0, MAX_DOLLS);
    change(next.map((g) => g.id));
  };

  const source = el('p', { class: 'small' });
  source.innerHTML = `${linkTo('https://www.genrank.com/ko-kr', 'GenRank')}가 모은 AI 답에 가장 많이 나온 이름과, AI가 말한 가격이에요(${weekName(GIFTS[0].week)}). 품질이나 판매 순위가 아니에요. 받는 사람에게는 가격이 보이지 않아요.`;

  $('who').textContent = receiver();
  $('kinds').replaceChildren(el('div', { class: 'seg', role: 'group', 'aria-label': '누구에게 보내나요' }, ...kinds));
  $('maker').replaceChildren(
    el('form', { onsubmit: (e) => { e.preventDefault(); shareRoom(out, room.items, ' 보낸 뽑기방이에요. 세 판 하고 가세요.', ' 보낸 뽑기방이야. 세 판만 하고 가.'); } },
      el('div', { class: 'seg budget', role: 'group', 'aria-label': '선물 예산' }, ...budgets.map(({ b }) => b)),
      el('details', { class: 'pick' }, el('summary', {}, picked, '인형 바꾸기'),
        el('ul', { class: 'panel list' }, ...dolls.map(({ li }) => li)), source),
      name('to', '받는 사람', KINDS[room.kind].to),
      name('from', '보내는 사람', '', { placeholder: '내 이름', required: '' }),
      el('button', { class: 'go' }, '뽑기방 보내기')),
    out);
  paint();
  drawCoins();
  fill(true);
}

// 선물 페이지에서 "이 인형 넣어 뽑기방 보내기"로 오면 그 인형을 첫 번째로 넣는다
function route() {
  const gift = GIFTS[location.hash.match(/^#gift=(\d+)$/)?.[1]];
  room = drafts[gift ? gift.kind : room.kind];
  if (gift) room.items = [gift.id, ...room.items.filter((i) => i !== gift.id)].slice(0, MAX_DOLLS);
  showMake();
}
addEventListener('hashchange', route);
route();
