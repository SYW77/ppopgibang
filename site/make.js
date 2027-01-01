// 만들기 화면(/). 제목과 고르는 칸은 처음 받는 HTML 에 있고(text.js 의 makerHtml), 여기서는 움직임을 단다.
const giftsOf = (kind) => GIFTS.filter((g) => g.kind === kind);
const newRoom = (kind) => ({ kind, to: KINDS[kind].to, from: '', budget: Infinity, items: giftsOf(kind).slice(0, MAX_DOLLS).map((g) => g.id) });
const drafts = { p: newRoom('p'), f: newRoom('f') };

function showMake() {
  rounds = [];
  enter('make');
  $('kinds').innerHTML = kindsHtml(room.kind);
  $('maker').innerHTML = makerHtml(room.kind, GIFTS, PRICES);
  const maker = $('maker'), out = maker.querySelector('.out'), form = maker.querySelector('form');
  const dolls = [...maker.querySelectorAll('.list li')].map((li) => ({ id: Number(li.dataset.id), check: li.querySelector('.check'), item: li.querySelector('.item'), note: li.querySelector('.alert') }));
  const budgets = [...maker.querySelectorAll('.budget button')];

  for (const b of $('kinds').querySelectorAll('button')) b.onclick = () => {
    if (b.value === room.kind) return;
    drafts[b.value].from = room.from;
    room = drafts[b.value];
    if (sound.song) sound.tune(room.kind);
    showMake();
    $('kinds').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  };

  const paint = () => {
    for (const { id, check, note } of dolls) {
      check.setAttribute('aria-pressed', room.items.includes(id));
      note.textContent = lowest(PRICES[id]) > room.budget ? '예산 초과' : '';
    }
    for (const b of budgets) b.setAttribute('aria-pressed', Number(b.value) === room.budget);
    maker.querySelector('.picked').replaceChildren(...room.items.map(doll));
  };
  const change = (items) => {
    room.items = items;
    rounds = [];
    paint();
    drawCoins();
    out.replaceChildren();
    fill(true);
  };
  const toggle = (id, note) => {
    const has = room.items.includes(id);
    const full = room.items.length === (has ? MIN_DOLLS : MAX_DOLLS);
    if (full) note.textContent = has ? `${MIN_DOLLS}개는 있어야 해요` : `${MAX_DOLLS}개까지 들어가요`;
    else change(has ? room.items.filter((i) => i !== id) : [...room.items, id]);
  };
  const setBudget = (won) => {
    room.budget = won;
    const price = (g) => lowest(PRICES[g.id]) ?? Infinity;
    const all = giftsOf(room.kind), inside = all.filter((g) => price(g) <= won);
    // 예산 안의 인형이 모자라면 싼 것부터 채운다
    const few = inside.length < MIN_DOLLS;
    $('short').textContent = few ? `예산 안의 인형이 ${inside.length}개뿐이라 그다음으로 싼 것도 넣었어요.` : '';
    change((few ? all.sort((a, b) => price(a) - price(b)).slice(0, MIN_DOLLS) : inside.slice(0, MAX_DOLLS)).map((g) => g.id));
  };
  for (const { id, check, item, note } of dolls) {
    check.onclick = () => toggle(id, note);
    item.onclick = () => showItem(id);
  }
  for (const b of budgets) b.onclick = () => setBudget(Number(b.value));

  const named = () => { $('who').textContent = receiver(); remind($('remind')); };
  for (const key of ['to', 'from']) {
    const input = form.elements[key];
    input.value = room[key];
    input.oninput = () => {
      room[key] = cleanName(input.value) || (key === 'to' ? KINDS[room.kind].to : '');
      named();
      out.replaceChildren();
      drawCoins();
    };
  }
  form.onsubmit = (e) => { e.preventDefault(); shareRoom(out, room.items); };

  named();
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
