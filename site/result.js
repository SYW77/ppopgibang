// 보낸 사람이 여는 결과 화면(/result/#a=)과, 결과를 가리고 먼저 맞혀 보는 화면(/guess/#q=)
/* ---------- 세 판 다시 보기 ---------- */

let stage, player;

// 기계를 한 번만 만들어 두고 다시 쓴다
function showReplay() {
  const tape = rounds.map((r) => ({ ...r, gifts: r.order.map((id) => GIFTS[id]) }));
  if (!stage) {
    const sign = el('div', { id: 'sign', 'aria-live': 'polite' }), canvas = el('canvas', { id: 'pit', width: 800, height: 784, role: 'img', 'aria-label': '집게가 움직인 길을 다시 보여 주는 기계' });
    const start = el('button', { type: 'button', class: 'start', 'aria-label': '세 판 다시 보기' });
    start.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>';
    stage = el('div', { class: 'cabinet stage' }, sign, canvas, start);
    const SAY = { wait: '눌러서 보기', descend: '내려가요', slip: '놓쳤어요', win: '뽑았어요', end: '세 판 끝' };
    player = new Machine(canvas, {
      onAim: (g, stuck) => { sign.textContent = stuck ? '멈칫' : g ? g.thing : `${player.turn + 1}판`; },
      onPhase: (p) => { if (SAY[p]) sign.textContent = SAY[p]; start.hidden = p !== 'wait' && p !== 'end'; },
      onRound: () => {},
    });
    start.onclick = () => player.replay(player.tape);
  }
  player.replay(tape, true);
  Promise.all(['room', ...room.items.map((i) => GIFTS[i].art)].map(loadArt)).catch(() => stage.replaceWith(el('p', {}, '인형 그림을 불러오지 못해 다시 볼 수 없어요.')));
  return stage;
}

/* ---------- 먼저 맞혀 보기 ---------- */

// 보낸 사람이 이름을 안 적었으면, 혼자 볼 때는 "나"이고 여럿이 돌려 볼 때는 "보낸 사람"이다.
const guesser = (g) => g.name || (room.from ? nick(room.from) : room.guesses.length > 1 ? '보낸 사람' : '나');

function showQuiz() {
  enter('quiz');
  const name = el('input', { maxlength: '8', autocomplete: 'off', placeholder: '안 적어도 돼요' }), dolls = el('div');
  dolls.innerHTML = dollsHtml(room.items, GIFTS);
  dolls.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const mine = { name: cleanName(name.value) || '손님', id: Number(b.value) };
    room.guesses = [...room.guesses, mine].slice(-MAX_GUESSES);
    history.replaceState(null, '', resultLink());
    showResult(mine);
  };
  $('talk').replaceChildren(title(josa(receiver(), '은'), '뭘 제일', '노렸을까요?'), lead('인형뽑기 세 판을 하고 갔어요. 하나 찍으면 결과가 열려요.'), el('label', {}, '내 이름', name), dolls);
  $('desk').replaceChildren();
}

/* ---------- 결과 ---------- */

// mine: 방금 맞혀 보고 온 사람이 찍은 것
function showResult(mine) {
  enter('result');
  const { rank, sure, head, why } = verdict(rounds, GIFTS, receiver());
  const aims = (sure ? rank.slice(0, 1) : rank).map((e) => e.id);
  const ai = aiPick(room.kind, room.items, GIFTS, DATA.says);
  const cells = [['AI', ai], ...room.guesses.map((g) => [guesser(g), g.id]), [receiver(), aims[0]]];
  const taped = rounds.every((r) => r.path), pause = taped && longestPause(rounds);
  const again = [...new Set([...rank.map((e) => e.id), ...room.items])].slice(0, MIN_DOLLS);
  const out = el('div', { class: 'out' });
  const next = { ...room, items: again, guesses: room.guesses.filter((g) => again.includes(g.id)), tag: '' };
  const resend = button(sure ? 'quiet' : 'go', `인형 ${MIN_DOLLS}개만 넣어 다시 보내기`, () => shareRoom(out, next, true));
  const panel = el('div', { class: 'panel product' });
  panel.innerHTML = productHtml(GIFTS[rank[0].id], PRICES[rank[0].id]);
  // 하나로 정하지 못했으면 누가 맞혔는지 가리지 않는다
  const top = el('div', { class: sure ? '' : 'hero' }, ...(sure ? [] : aims.map(doll)));
  if (sure) top.innerHTML = versusHtml(cells, GIFTS);
  const source = el('p', { class: 'small' });
  source.innerHTML = aiWhy(GIFTS[ai], DATA.says);
  $('talk').replaceChildren(...[
    top, title(...head), lead(sure ? `${versusText(cells)} ${why}` : why + (next.guesses.length ? ' 누가 맞혔는지는 그때 가려요.' : '')), sure && source, sure && panel, resend, out].filter(Boolean));
  rooms.done(room.tag, aims, location.pathname + location.hash, costText(PRICES[aims[0]]));

  // AI 가 "받는 분이 어떤 분인가요?" 하고 되물을 때 붙여 넣을 답. 이름은 넣지 않는다.
  const who = room.kind === 'f' ? '친구' : /^(엄마|아빠|어머니|아버지|장모님|장인어른|시어머니|시아버지)$/.test(room.to) ? room.to : '부모님';
  const answer = `${who} 선물을 추천해 줘. 인형뽑기에 선물 ${room.items.length}가지를 넣고 세 판을 시켰더니 ${rank.map((e) => `${josa(GIFTS[e.id].thing, '을')} ${TIMES[e.n]} 번`).join(', ')} 노렸어.${pause ? ` ${GIFTS[pause.id].thing} 위에서는 ${pauseSeconds(pause)} 망설였어.` : ''}`;
  const copy = button('plain', '이 답 복사', async () => { copy.textContent = await copyText(answer) ? '복사했어요' : '위 글을 길게 눌러 복사하세요'; });
  const date = el('div');
  date.innerHTML = dateHtml();
  remind(date, [`지난번에 노린 인형: ${aims.map((id) => GIFTS[id].thing).join(', ')}`, `지난 결과: ${location.href}`]);
  const box = el('div', { class: 'out' });
  const others = [
    el('h2', {}, room.kind === 'f' ? '다른 친구도 맞힐까요?' : '다른 가족도 맞힐까요?'),
    el('p', {}, '결과를 가린 채로 보내요. 하나 찍으면 열리고, 찍은 사람마다 맨 위에 한 칸씩 늘어요.'),
    button('plain', '맞혀 보라고 보내기', () => share(box, { title: '뽑기방 맞히기', text: `${josa(receiver(), '이')} 인형뽑기 세 판을 하고 갔어요. 뭘 제일 노렸을지 맞혀 보세요.`, url: resultLink('q'), preview: '보낼 화면 미리 보기' })),
    mine && button('quiet', '내가 찍은 것 알려 주기', () => share(box, { title: '뽑기방 결과', text: `${josa(mine.name, '이')} 찍은 건 ${josa(GIFTS[mine.id].thing, '이에요')}.`, url: resultLink(), preview: '보낼 화면 미리 보기' })),
    box];
  $('desk').replaceChildren(...[
    el('h2', {}, taped ? '세 판 다시 보기' : '세 판의 기록'),
    ...(taped ? [el('p', {}, pause ? pauseText(pause, GIFTS[pause.id].thing) : '다른 인형 위에서는 멈칫하지 않았어요.'), showReplay()] : []),
    record(itemButton, (id) => costText(PRICES[id])),
    ...(sure ? others : []),
    el('h2', {}, '해마다 일주일 전에 알림 받기'),
    el('p', {}, '선물할 날을 고르면 달력에 넣어 드려요. 이 결과와 새 뽑기방 주소도 같이 적혀요.'),
    date,
    el('h2', {}, 'AI가 되물으면 이렇게 답하세요'),
    el('p', { class: 'panel answer' }, answer),
    copy].filter(Boolean));
  scrollTo(0, 0);
}

function showLost() {
  enter('lost');
  $('talk').replaceChildren(...(location.hash
    ? [title('결과를 열지', '못했어요'), lead('주소가 잘린 것 같아요. 결과를 보낸 사람에게 주소를 다시 받아 주세요.')]
    : [title('뽑기방 결과'), lead('누가 보내 준 주소로 들어오면 결과가 열려요.')]),
  el('a', { class: 'go', href: '/' }, '뽑기방 만들기'));
  $('desk').replaceChildren();
}

function route() {
  if (readAddress('a')) showResult(); else if (readAddress('q')) showQuiz(); else showLost();
  ready();
}
addEventListener('hashchange', route);
route();
