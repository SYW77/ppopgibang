// 기계와 단추, 소리를 잇는다. 만들기와 받기 화면이 같이 쓴다. 판이 끝나면 afterRound 를 부른다.
let afterRound = () => {};

const SIGN = {
  descend: ['내려가요', '내려간다'], close: ['잡았을까요?', '잡았나?'], lift: ['올라가요', '올라간다'],
  carry: ['조심조심', '조심조심'], slip: ['아이고, 놓쳤어요', '아이고, 놓쳤다'], win: ['뽑았어요', '뽑았다'],
  shuffle: ['자리를 섞을게요', '자리 섞는다'],
};
const BUZZ = { close: 20, slip: 60, win: [40, 40, 80] }; // 안드로이드 휴대폰은 잡고 놓칠 때 손에도 느껴진다
const setSign = (...words) => { if (window.isReady) $('sign').textContent = say(...words); };
const showAim = (g) => (g ? setSign(g.thing, g.thing) : setSign('집게를 움직여 보세요', '집게를 움직여 봐'));

const machine = new Machine($('pit'), {
  onAim: showAim,
  onPhase: (p) => {
    if (SIGN[p]) setSign(...SIGN[p]);
    sound.phase(p);
    if (sound.fx && BUZZ[p]) navigator.vibrate?.(BUZZ[p]);
    for (const id of ['left', 'right', 'drop']) $(id).disabled = p !== 'aim' || !machine.enabled;
  },
  onRound: (r) => { rounds.push(r); drawCoins(); afterRound(); },
});

// 인형을 넣는다. 그림이 오기 전에는 전광판이 "인형을 넣고 있어요"이고, 끝내 못 받으면 알린다.
function fill(refill) {
  machine.load(room.items.map((i) => GIFTS[i]), refill);
  Promise.all(['room', ...room.items.map((i) => GIFTS[i].art)].map(loadArt)).then(() => {
    const first = !window.isReady;
    ready();
    if (first) showAim(machine.aimed);
  }, () => { window.isBroken = true; trouble('인형 그림을 불러오지 못했어요.'); });
}

function drawCoins() {
  if (view === 'make') {
    $('coins').replaceChildren(rounds.length >= ROUNDS ? link(resultLink(), '내 세 판 결과 보기')
      : rounds.length ? `${josa(GIFTS[rounds.at(-1).aim].thing, '을')} 노렸네요. ${ROUNDS - rounds.length}판 더!` : '세 판 해 보면 결과가 나와요');
    return;
  }
  const left = ROUNDS - rounds.length;
  $('coins').replaceChildren(
    ...Array.from({ length: ROUNDS }, (_, i) => el('i', { class: i < left ? 'coin' : 'coin used' })),
    left ? say(`${left}판 남았어요`, `${left}판 남았어`) : say('다 했어요', '다 했어'));
}

function steer(dir) {
  machine.steer(dir);
  if (dir) sound.tune(room.kind);
  if (machine.phase === 'aim') sound.motor(dir ? 1 : 0);
}
function drop() {
  if (machine.phase !== 'aim') return;
  sound.motor(0);
  sound.tune(room.kind);
  if (!machine.drop()) setSign('오른쪽으로 조금 더 가요', '오른쪽으로 조금 더');
}
for (const [id, dir] of [['left', -1], ['right', 1]]) {
  const b = $(id);
  b.addEventListener('pointerdown', (e) => { if (!b.disabled) { steer(dir); b.setPointerCapture(e.pointerId); } });
  b.addEventListener('lostpointercapture', () => steer(0));
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
$('drop').addEventListener('click', drop);
addEventListener('blur', () => steer(0));
addEventListener('keyup', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) steer(0); });
addEventListener('keydown', (e) => {
  if (!machine.enabled || e.target.closest('input, dialog')) return;
  const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!dir && (e.key !== ' ' || e.target.closest('button, a, summary'))) return;
  e.preventDefault();
  if (e.repeat) return;
  if (dir) steer(dir); else drop();
});

for (const what of ['music', 'fx']) {
  const b = $(what);
  b.hidden = !sound.able;
  b.setAttribute('aria-pressed', sound[what]);
  b.addEventListener('click', () => b.setAttribute('aria-pressed', sound.toggle(what)));
}
