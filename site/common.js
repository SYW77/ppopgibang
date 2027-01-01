// 만들기(make.js), 받기(play.js), 결과(result.js)가 같이 쓴다.
// 서버 없이, 방과 결과를 주소의 # 뒤에 담아 주고받는다. # 뒤는 서버로 전송되지 않는다.
const GIFTS = DATA.gifts;
const PRICES = DATA.prices;
const ROUNDS = 3;
const MIN_DOLLS = 3;
const MAX_GUESSES = 5;
const $ = (id) => document.getElementById(id);

let view = document.body.dataset.view;
// guesses: 미리 찍은 사람과 인형. 이름이 비어 있으면 보낸 사람이다. tag: 보낸 방을 다시 알아보는 표(rooms.js)
let room = { kind: 'p', to: '엄마', from: '', items: [], guesses: [], tag: '' };
let rounds = [];

function enter(name) {
  view = name;
  document.body.dataset.view = name;
  document.body.dataset.kind = room.kind;
  document.querySelector('meta[name=theme-color]').content = KINDS[room.kind].theme;
}

// 화면이 다 준비됐다. trouble() 은 각 페이지의 머리말에 있다.
function ready() {
  window.isReady = true;
  if (!window.isBroken) $('trouble').hidden = true;
}

/* ---------- 화면 조각 ---------- */

function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean));
  return n;
}
const button = (cls, text, onclick) => el('button', { type: 'button', class: cls, onclick }, text);
const link = (href, text, cls = '') => el('a', { class: cls, href, target: '_blank', rel: 'noopener' }, text);
const doll = (id) => el('img', { class: 'doll', src: `/art/${GIFTS[id].art}.webp`, alt: '', draggable: 'false' });
// 제목은 묶음마다 통째로 줄이 바뀐다
const title = (...parts) => el('h1', {}, ...parts.flatMap((p) => [el('span', {}, p), ' ']));
const lead = (text) => el('p', { class: 'lead' }, text);

// 인형 한 줄: 그림, 이름, 오른쪽 글, 아래 글
const row = (id, right, ...below) => el('li', {}, doll(id),
  el('div', {}, el('div', {}, el('b', {}, GIFTS[id].thing), el('span', { class: 'right' }, right)), el('div', { class: 'small' }, ...below)));
const itemButton = (id) => button('item', PRICES[id].item, () => showItem(id));
// 세 판의 기록
const record = (...below) => el('ol', { class: 'panel list' }, ...rounds.map((r, i) =>
  row(r.aim, r.won ? say('뽑았어요', '뽑았어') : say('놓쳤어요', '놓쳤어'), ...below.map((f) => f(r.aim, i)))));

function showItem(id) {
  $('detail').innerHTML = productHtml(GIFTS[id], PRICES[id]);
  $('detail').prepend(doll(id));
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
$('dialog')?.addEventListener('click', (e) => { if (e.target === $('dialog')) $('dialog').close(); });

/* ---------- 이름과 말투 ---------- */

const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 8);
// 친구 이름은 "지은이는", "지은아"처럼 부른다. 세 글자 이름이나 "김쌤"은 그대로 둔다.
const isNick = (n) => /^[가-힣]{2}$/.test(n) && !/[님형쌤]$/.test(n);
const nick = (n) => (isNick(n) && batchim(n) ? n + '이' : n);
const sender = () => (room.from ? nick(room.from) : '보낸 사람');
const receiver = () => (room.kind === 'f' ? nick(room.to) : room.to);
// 친구가 보는 화면에서만 반말을 쓴다. 만들기와 결과 화면은 보낸 사람이 읽으므로 늘 존댓말이다.
const say = (polite, plain) => (room.kind === 'f' && (view === 'play' || view === 'ask') ? plain : polite);

/* ---------- 주소 ---------- */

function pack(o) {
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpack(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
}
const address = (page, mode, r, more) => `${location.origin}/${page}/#${mode}=${pack({ k: r.kind, t: r.to, f: r.from, n: r.tag || undefined, g: r.guesses.length ? r.guesses.map((g) => [g.name, g.id]) : undefined, d: r.items, ...more })}`;
const roomLink = (r) => address('play', 'r', r);
// mode a 는 결과(/result/), q 는 결과를 가리고 먼저 맞혀 보게 하는 주소(/guess/)
const resultLink = (mode = 'a') => address(mode === 'q' ? 'guess' : 'result', mode, room, { r: rounds.slice(-ROUNDS).map((r) => [r.aim, r.won, ...(r.path ? [r.order.map((id) => room.items.indexOf(id)).join(''), r.packed || packPath(r.path)] : [])]) });

// 주소에서 방(mode r)이나 결과(mode a, q)를 읽어 room 과 rounds 에 넣는다. 없거나 잘렸으면 false.
function readAddress(mode) {
  try {
    const o = unpack(location.hash.match(`^#${mode}=(.+)$`)[1]);
    const items = [...new Set(o.d)].filter((i) => GIFTS[i]?.kind === o.k).slice(0, MAX_DOLLS);
    const log = mode === 'r' ? [] : o.r.map(([aim, won, order, path]) => ({ aim, won: won ? 1 : 0, packed: path, ...unpackPath(aim, order, path, items) }));
    if (items.length < MIN_DOLLS || (mode !== 'r' && log.length !== ROUNDS) || log.some((r) => !items.includes(r.aim))) return false;
    const guesses = (o.g || []).filter(([, id]) => items.includes(id)).slice(0, MAX_GUESSES).map(([name, id]) => ({ name: cleanName(name), id }));
    room = { kind: o.k, to: cleanName(o.t) || KINDS[o.k].to, from: cleanName(o.f), items, guesses, tag: /^[a-z\d]{1,12}$/.test(o.n) ? o.n : '' };
    rounds = log;
    return true;
  } catch { return false; }
}

/* ---------- 보내기 ---------- */

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* 앱 안 브라우저는 막혀 있기도 하다 */ }
  const t = el('textarea', { readonly: '', class: 'away' }, text);
  document.body.append(t);
  t.select();
  const ok = document.execCommand('copy');
  t.remove();
  return ok;
}

// 휴대폰은 공유 창(카카오톡이 들어 있다)을 열고, 공유 창이 없으면 바로 복사한다.
// 카카오 개발자 API 는 운영정책 제3조가 게임 웹을 막아서 쓰지 않는다.
async function share(box, { title, text, url, preview }) {
  const note = el('p', { role: 'status' });
  const copy = async () => {
    if (await copyText(`${text}\n${url}`)) note.textContent = '복사했어요. 카톡 대화방에 붙여 넣으세요.';
    else note.replaceChildren('이 주소를 길게 눌러 복사하세요.', el('input', { readonly: '', value: url, 'aria-label': '보낼 주소' }));
  };
  box.replaceChildren(note, button('quiet', '주소 복사', copy), link(url, preview, 'quiet'));
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    const opened = await navigator.share({ title, text, url }).then(() => true, (e) => e.name === 'AbortError');
    if (opened) { note.textContent = '아직 못 보냈으면 주소를 복사해서 보내세요.'; return; }
  }
  await copy();
}
// 받는 사람에게 가는 글과 제목에는 선물 이야기를 넣지 않는다. 보낸 방은 이 기기에 적어 둔다.
function shareRoom(box, r, again) {
  r.tag ||= Math.random().toString(36).slice(2, 10);
  rooms.put(r);
  const text = [room.from && josa(sender(), '이'), again ? '한 번 더 보낸' : room.from && '보낸', room.kind === 'f' ? '뽑기방이야. 세 판만 하고 가.' : '뽑기방이에요. 세 판 하고 가세요.'];
  return share(box, { title: '뽑기방', text: text.filter(Boolean).join(' '), url: roomLink(r), preview: '받는 화면 미리 보기' });
}
