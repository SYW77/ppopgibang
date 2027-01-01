// 만들기 화면(/). 제목과 고르는 칸은 처음 받는 HTML 에 있고(text.js 의 makerHtml), 여기서는 움직임을 단다.
const newRoom = (kind) => ({ kind, to: KINDS[kind].to, from: '', budget: Infinity, guesses: [], tag: '', items: giftsOf(kind, GIFTS).slice(0, MAX_DOLLS).map((g) => g.id) });
const drafts = { p: newRoom('p'), f: newRoom('f') };

function showMake() {
  rounds = [];
  enter('make');
  $('kinds').innerHTML = kindsHtml(room.kind);
  $('maker').innerHTML = makerHtml(room.kind, GIFTS, PRICES, DATA.says);
  const maker = $('maker'), out = maker.querySelector('.out'), form = maker.querySelector('form'), bet = maker.querySelector('.bet');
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
  };
  // 방이 바뀌면 아까 보낸 방이 아니다
  const renew = () => { room.tag = ''; out.replaceChildren(); drawCoins(); };
  const markBet = () => { for (const b of bet.querySelectorAll('button')) b.setAttribute('aria-pressed', Number(b.value) === room.guesses[0]?.id); };
  const drawBet = () => { bet.innerHTML = betHtml(receiver(), room.kind, room.items, GIFTS, DATA.says); markBet(); };
  bet.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    room.guesses = b.getAttribute('aria-pressed') === 'true' ? [] : [{ name: '', id: Number(b.value) }];
    markBet();
    renew();
  };
  const change = (items) => {
    room.items = items;
    room.guesses = room.guesses.filter((g) => items.includes(g.id));
    rounds = [];
    paint();
    drawBet();
    renew();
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
    const all = giftsOf(room.kind, GIFTS), inside = all.filter((g) => price(g) <= won);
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

  const named = () => { $('who').textContent = receiver(); drawBet(); remind($('remind')); };
  for (const key of ['to', 'from']) {
    const input = form.elements[key];
    input.value = room[key];
    input.oninput = () => {
      room[key] = cleanName(input.value) || (key === 'to' ? KINDS[room.kind].to : '');
      named();
      renew();
    };
  }
  form.onsubmit = (e) => { e.preventDefault(); shareRoom(out, room); };

  named();
  paint();
  drawCoins();
  fill(true);
}

// 전에 보낸 방. 이 기기에 적어 둔 것만 보인다.
let drawn = '';
function showRooms() {
  const box = $('rooms'), list = rooms.list();
  drawn = JSON.stringify(list);
  box.hidden = !list.length;
  box.replaceChildren(el('h2', {}, '보낸 뽑기방'), el('ul', { class: 'panel list' }, ...list.map((r) => {
    const id = r.aims?.[0] ?? r.items[0], now = costText(PRICES[id]), day = new Date(r.at);
    const again = button('item', '주소 다시 보내기', () => shareRoom(out, r)), out = el('div', { class: 'out' });
    const got = button('item', '받은 결과 넣기', () => { const field = pasteField(); out.replaceChildren(field); field.querySelector('input').focus(); });
    return el('li', {}, doll(id), el('div', {},
      el('div', {}, el('b', {}, r.kind === 'f' ? nick(r.to) : r.to), el('span', { class: 'right' }, `${dayText(day)}에 보냄`)),
      el('div', { class: 'small' }, r.aims ? el('a', { class: 'item', href: r.result }, `${josa(r.aims.map((i) => GIFTS[i].thing).join(', '), '을')} 노렸어요`) : el('span', {}, '결과 기다리는 중'),
        ...(r.aims ? [] : [got, again]), button('item', '지우기', () => { rooms.drop(r.tag); showRooms(); })),
      r.cost && r.cost !== now ? el('div', { class: 'small' }, `AI가 말한 가격: 그때 ${r.cost}, 지금 ${now}`) : null, out));
  })));
}

// 카카오톡에서 연 결과는 카카오톡의 브라우저에만 남는다. 받은 주소를 여기에 붙여 넣으면 이 기기의 방에도 적힌다.
function pasteField() {
  const note = el('p', { class: 'small', role: 'status' });
  return el('label', {}, '받은 결과 주소', el('input', { placeholder: '여기에 붙여 넣으세요', autocomplete: 'off', oninput: (e) => {
    const code = e.target.value.match(/#a=[\w-]+/);
    if (code) location.href = `/result/${code[0]}`;
    else note.textContent = e.target.value && '결과 주소가 아니에요. 카톡으로 받은 글을 그대로 붙여 넣으세요.';
  } }), note);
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
showRooms();
// 결과를 다른 탭에서 보고 돌아오면 다시 그린다
addEventListener('visibilitychange', () => { if (!document.hidden && !$('rooms').hidden && JSON.stringify(rooms.list()) !== drawn) showRooms(); });
